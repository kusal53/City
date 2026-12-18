<?php

function user_record($id)
{
    $user = fetch_one(
        'SELECT u.id, u.first_name, u.last_name, u.email, u.mobile, u.role, u.organisation, u.bio, u.area,
                u.city, u.ward_id, w.name AS ward, u.avatar_url, u.password_changed_at, u.created_at,
                u.two_factor_pin_hash
         FROM users u
         JOIN wards w ON w.id = u.ward_id
         WHERE u.id = ?',
        [$id],
    );

    if (!$user) return null;

    $user['two_factor_enabled'] = $user['two_factor_pin_hash'] !== null;
    unset($user['two_factor_pin_hash']);
    $user['password_changed_at'] = iso($user['password_changed_at']);
    $user['created_at'] = iso($user['created_at']);

    return $user;
}

function settings_record($userId)
{
    $settings = fetch_one(
        'SELECT push_notifications, email_updates, sms_alerts FROM user_settings WHERE user_id = ?',
        [$userId],
    );

    if (!$settings) {
        query('INSERT INTO user_settings (user_id) VALUES (?)', [$userId]);
        return settings_record($userId);
    }

    $settings['push_notifications'] = (bool) $settings['push_notifications'];
    $settings['email_updates'] = (bool) $settings['email_updates'];
    $settings['sms_alerts'] = (bool) $settings['sms_alerts'];

    return $settings;
}

function sign_in($userId, $remember)
{
    // The only place a session is created, so it is also the only place that has to
    // check the address was confirmed. Nothing behind require_auth() can be reached
    // without passing through here first.
    if (!fetch_value('SELECT email_verified_at FROM users WHERE id = ?', [$userId])) {
        fail('Confirm your email address before signing in.', 403);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    unset($_SESSION['pending_user_id'], $_SESSION['pending_email_user_id'], $_SESSION['pending_email']);

    if ($remember) {
        $_SESSION['remember'] = true;
        remember_session_cookie();
    }

    return ['user' => user_record($userId), 'settings' => settings_record($userId)];
}

function auth_me()
{
    $id = current_user_id();

    // A half-finished sign-up is reported too, so reloading the confirmation screen
    // lands back on it instead of on the sign-in form.
    $pendingEmail = isset($_SESSION['pending_email']) ? $_SESSION['pending_email'] : null;

    if ($id === 0) return json_response(['user' => null, 'settings' => null, 'pending_email' => $pendingEmail]);

    $user = user_record($id);
    if (!$user) {
        clear_session();
        return json_response(['user' => null, 'settings' => null, 'pending_email' => null]);
    }

    json_response(['user' => $user, 'settings' => settings_record($id), 'pending_email' => null]);
}

function auth_signup()
{
    $firstName = required(input('first_name'), 'Enter your first and last name.', 60);
    $lastName = required(input('last_name'), 'Enter your first and last name.', 60);
    $email = strtolower(required(input('email'), 'Enter a valid email address.', 160));
    $mobile = required(input('mobile'), 'Enter a valid mobile number.', 30);
    $password = input('password');
    $wardId = (int) input('ward_id', 0);

    if (has_digit($firstName) || has_digit($lastName)) fail(NAME_HAS_DIGITS, 422);
    if (!valid_email($email)) fail('Enter a valid email address.', 422);
    if (!known_email_provider($email)) fail(UNKNOWN_EMAIL_PROVIDER, 422);
    if (!valid_mobile($mobile)) fail(MOBILE_NOT_TEN_DIGITS, 422);
    if (!is_string($password) || strlen($password) < 8) fail('Your password must be at least 8 characters.', 422);

    $ward = fetch_one('SELECT id, city FROM wards WHERE id = ?', [$wardId]);
    if (!$ward) fail('Choose the ward you live in.', 422);

    $existing = fetch_one('SELECT id, email_verified_at FROM users WHERE email = ?', [$email]);
    if ($existing && $existing['email_verified_at'] !== null) {
        fail('An account with this email already exists.', 409);
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);

    // The account and the code that activates it are written together. If the mail
    // server will not take the message, the whole sign-up is undone rather than
    // leaving an account nobody can reach behind.
    db()->beginTransaction();

    try {
        $response = create_pending_account($existing, $firstName, $lastName, $email, $hash, $mobile, $ward);
        db()->commit();
    } catch (Throwable $error) {
        db()->rollBack();
        throw $error;
    }

    json_response($response, 201);
}

function create_pending_account($existing, $firstName, $lastName, $email, $hash, $mobile, $ward)
{
    if ($existing) {
        // The address was left behind by a sign-up that was never confirmed. Nobody
        // has proved they own it yet, so what was typed now simply replaces it.
        query(
            'UPDATE users SET first_name = ?, last_name = ?, password_hash = ?, mobile = ?, ward_id = ?, city = ?
             WHERE id = ?',
            [$firstName, $lastName, $hash, $mobile, $ward['id'], $ward['city'], $existing['id']],
        );

        $userId = (int) $existing['id'];
    } else {
        query(
            'INSERT INTO users (first_name, last_name, email, password_hash, mobile, ward_id, city)
             VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$firstName, $lastName, $email, $hash, $mobile, $ward['id'], $ward['city']],
        );

        $userId = (int) db()->lastInsertId();
        query('INSERT INTO user_settings (user_id) VALUES (?)', [$userId]);
    }

    // No session yet: the account stays inactive until the code that is on its way
    // to this address comes back.
    return start_verification($userId, $email);
}

function auth_login()
{
    $email = strtolower(input('email'));
    $password = input('password');
    $remember = (bool) input('remember', false);

    if ($email === '' || $password === '') fail('Enter your email and password.', 422);

    $user = fetch_one(
        'SELECT id, password_hash, two_factor_pin_hash, email_verified_at FROM users WHERE email = ?',
        [$email],
    );

    if (!$user || !password_verify($password, $user['password_hash'])) {
        fail('Email or password is incorrect.', 401);
    }

    // Someone who abandoned the confirmation step picks it up again from here. The
    // password was right, so this is the owner of the account either way.
    if ($user['email_verified_at'] === null) {
        return json_response(start_verification((int) $user['id'], $email));
    }

    if ($user['two_factor_pin_hash'] !== null) {
        session_regenerate_id(true);
        $_SESSION['pending_user_id'] = (int) $user['id'];
        return json_response(['two_factor_required' => true]);
    }

    json_response(sign_in((int) $user['id'], $remember));
}

function auth_verify_pin()
{
    $pending = isset($_SESSION['pending_user_id']) ? (int) $_SESSION['pending_user_id'] : 0;
    if ($pending === 0) fail('Sign in again to continue.', 401);

    $pin = digits(input('pin'));
    $hash = fetch_value('SELECT two_factor_pin_hash FROM users WHERE id = ?', [$pending]);

    if (!$hash || !password_verify($pin, $hash)) fail('That verification PIN is incorrect.', 401);

    json_response(sign_in($pending, (bool) input('remember', false)));
}

function auth_logout()
{
    clear_session();
    json_response(['ok' => true]);
}

function auth_forgot_password()
{
    $email = strtolower(input('email'));
    $mobile = digits(input('mobile'));
    $password = input('password');

    if ($email === '' || $mobile === '') fail('Enter the email and mobile number on your account.', 422);
    if (!is_string($password) || strlen($password) < 8) fail('Your new password must be at least 8 characters.', 422);

    $user = fetch_one('SELECT id, mobile FROM users WHERE email = ?', [$email]);
    if (!$user || digits($user['mobile']) !== $mobile) {
        fail('We could not match that email and mobile number.', 404);
    }

    query(
        'UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?',
        [password_hash($password, PASSWORD_DEFAULT), now(), $user['id']],
    );

    json_response(['ok' => true]);
}

function auth_change_password()
{
    $userId = require_auth();
    $current = input('current_password');
    $next = input('new_password');

    if (!is_string($next) || strlen($next) < 8) fail('Your new password must be at least 8 characters.', 422);

    $hash = fetch_value('SELECT password_hash FROM users WHERE id = ?', [$userId]);
    if (!password_verify($current, $hash)) fail('Your current password is incorrect.', 403);

    query(
        'UPDATE users SET password_hash = ?, password_changed_at = ? WHERE id = ?',
        [password_hash($next, PASSWORD_DEFAULT), now(), $userId],
    );

    json_response(['user' => user_record($userId)]);
}

function auth_two_factor()
{
    $userId = require_auth();
    $body = request_body();
    if (!array_key_exists('pin', $body)) fail('Choose a 6-digit PIN.', 422);

    if ($body['pin'] === null) {
        query('UPDATE users SET two_factor_pin_hash = NULL WHERE id = ?', [$userId]);
        return json_response(['user' => user_record($userId)]);
    }

    $pin = digits($body['pin']);
    if (strlen($pin) !== 6) fail('Choose a 6-digit PIN.', 422);

    query('UPDATE users SET two_factor_pin_hash = ? WHERE id = ?', [password_hash($pin, PASSWORD_DEFAULT), $userId]);
    json_response(['user' => user_record($userId)]);
}

/* ---------------- email verification ---------------- */

const VERIFICATION_CODE_TTL = 600;    // a code is good for ten minutes
const VERIFICATION_MAX_ATTEMPTS = 5;  // wrong guesses allowed per code
const VERIFICATION_RESEND_WAIT = 60;  // seconds between codes
const VERIFICATION_MAX_SENDS = 5;     // codes per ten-minute window

function pending_verification_id()
{
    $id = isset($_SESSION['pending_email_user_id']) ? (int) $_SESSION['pending_email_user_id'] : 0;
    if ($id === 0) fail('Start again to confirm your email address.', 401);
    return $id;
}

function pending_verification($userId)
{
    return fetch_one(
        'SELECT code_hash, expires_at, attempts, sends, sent_at FROM email_verifications WHERE user_id = ?',
        [$userId],
    );
}

// Codes are counted per ten-minute window and the count starts again once the current
// code expires, so someone who keeps missing the email is never locked out for good.
function next_send_count($pending)
{
    if (!$pending || strtotime($pending['expires_at']) <= time()) return 1;
    return (int) $pending['sends'] + 1;
}

// Puts the browser into the pending step. The account id lives in the session and
// never in the request, so the code can only ever be spent on the account it was
// sent for, whatever the browser claims.
function start_verification($userId, $email)
{
    // A code sent moments ago is still on its way, so it is left to arrive rather than
    // being replaced. This is what stops a repeated sign-in filling somebody's inbox.
    $pending = pending_verification($userId);
    if (!$pending || strtotime($pending['sent_at']) + VERIFICATION_RESEND_WAIT <= time()) {
        send_verification_code($userId, $email, next_send_count($pending));
    }

    // Only once a code is actually on its way. A send that failed must not leave the
    // browser parked on a code screen waiting for an email that was never accepted.
    session_regenerate_id(true);
    unset($_SESSION['user_id'], $_SESSION['pending_user_id']);
    $_SESSION['pending_email_user_id'] = $userId;
    $_SESSION['pending_email'] = $email;

    return ['verification_required' => true, 'email' => $email];
}

function send_verification_code($userId, $email, $sends)
{
    $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

    // The email goes first. If the mail server refuses it nothing is written down, so
    // another code can be asked for straight away rather than waiting out a cooldown
    // for one that was never delivered.
    send_verification_email($email, $code);

    // Only the hash is stored, the same way passwords are, so the code cannot be read
    // back out of the database. Storing it also clears the attempt count.
    query(
        'INSERT INTO email_verifications (user_id, code_hash, expires_at, sent_at, sends)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE code_hash = VALUES(code_hash), expires_at = VALUES(expires_at),
                                 sent_at = VALUES(sent_at), sends = VALUES(sends), attempts = 0',
        [
            $userId,
            password_hash($code, PASSWORD_DEFAULT),
            gmdate('Y-m-d H:i:s', time() + VERIFICATION_CODE_TTL),
            now(),
            $sends,
        ],
    );
}

function send_verification_email($email, $code)
{
    $minutes = (int) (VERIFICATION_CODE_TTL / 60);

    $text = "Your ComplainKendra verification code is $code.\n\n"
        . "Enter it on the confirmation screen within $minutes minutes.\n\n"
        . 'If you did not create a ComplainKendra account, you can ignore this email.';

    $html = '<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;background:#f3f4f6;padding:32px">'
        . '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">'
        . '<h1 style="margin:0;color:#7e22ce;font-size:20px">ComplainKendra</h1>'
        . '<p style="color:#374151;font-size:15px">Use this code to confirm your email address and finish setting up your account.</p>'
        . '<p style="margin:24px 0;text-align:center;font-size:34px;font-weight:700;letter-spacing:10px;color:#111827">' . $code . '</p>'
        . '<p style="color:#6b7280;font-size:14px">The code expires in ' . $minutes . ' minutes and can only be used once.</p>'
        . '<p style="color:#6b7280;font-size:14px">If you did not create a ComplainKendra account, you can ignore this email.</p>'
        . '</div></div>';

    send_mail($email, "$code is your ComplainKendra code", $html, $text);
}

function auth_verify_email()
{
    $userId = pending_verification_id();
    $code = digits(input('code'));

    if (strlen($code) !== 6) fail('Enter the 6-digit code from your email.', 422);

    $pending = pending_verification($userId);
    if (!$pending) fail('That code is no longer valid. Send a new one.', 410);

    if (strtotime($pending['expires_at']) <= time()) fail('That code has expired. Send a new one.', 410);

    if ((int) $pending['attempts'] >= VERIFICATION_MAX_ATTEMPTS) {
        fail('Too many incorrect codes were entered. Send a new one.', 429);
    }

    if (!password_verify($code, $pending['code_hash'])) {
        query('UPDATE email_verifications SET attempts = attempts + 1 WHERE user_id = ?', [$userId]);

        $left = VERIFICATION_MAX_ATTEMPTS - (int) $pending['attempts'] - 1;
        if ($left < 1) fail('That code is not correct. Send a new one.', 401);

        fail('That code is not correct. ' . $left . ($left === 1 ? ' try left.' : ' tries left.'), 401);
    }

    query('UPDATE users SET email_verified_at = ? WHERE id = ?', [now(), $userId]);
    query('DELETE FROM email_verifications WHERE user_id = ?', [$userId]);
    unset($_SESSION['pending_email_user_id'], $_SESSION['pending_email']);

    // Confirming the address is what activates the account, so the new member is
    // signed in from here rather than being sent back to the sign-in screen.
    json_response(sign_in($userId, true));
}

function auth_resend_code()
{
    $userId = pending_verification_id();

    $email = fetch_value('SELECT email FROM users WHERE id = ?', [$userId]);
    if (!$email) fail('Start again to confirm your email address.', 401);

    $pending = pending_verification($userId);

    if ($pending) {
        $wait = strtotime($pending['sent_at']) + VERIFICATION_RESEND_WAIT - time();
        if ($wait > 0) fail("Wait $wait more seconds before asking for another code.", 429);

        if (next_send_count($pending) > VERIFICATION_MAX_SENDS) {
            fail('Too many codes have been sent. Try again in a few minutes.', 429);
        }
    }

    send_verification_code($userId, $email, next_send_count($pending));

    json_response(['ok' => true, 'email' => $email, 'retry_after' => VERIFICATION_RESEND_WAIT]);
}
