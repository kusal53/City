<?php

require_once __DIR__ . '/config.php';

class ApiError extends Exception
{
}

function fail($message, $status = 400)
{
    throw new ApiError($message, $status);
}

function json_response($data, $status = 200)
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

function start_api_session()
{
    if (session_status() === PHP_SESSION_ACTIVE) return;

    ini_set('session.gc_maxlifetime', 60 * 60 * 24 * 30);
    ini_set('session.use_strict_mode', 1);
    session_name('ck_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_production(),
    ]);
    session_start();

    // Keep a remembered session alive across browser restarts.
    if (!empty($_SESSION['remember'])) {
        remember_session_cookie();
    }
}

function remember_session_cookie()
{
    setcookie(session_name(), session_id(), [
        'expires' => time() + 60 * 60 * 24 * 30,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_production(),
    ]);
}

function clear_session()
{
    $_SESSION = [];
    setcookie(session_name(), '', [
        'expires' => time() - 3600,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => is_production(),
    ]);
    session_destroy();
}

function request_body()
{
    static $body = null;

    if ($body === null) {
        $raw = file_get_contents('php://input');
        $body = $raw === '' ? [] : json_decode($raw, true);
        if (!is_array($body)) fail('The request body could not be read.', 400);
    }

    return $body;
}

function input($key, $default = '')
{
    $body = request_body();
    if (!array_key_exists($key, $body) || $body[$key] === null) return $default;
    return is_string($body[$key]) ? trim($body[$key]) : $body[$key];
}

function input_list($key)
{
    $body = request_body();
    return isset($body[$key]) && is_array($body[$key]) ? array_values($body[$key]) : [];
}

function param($key, $default = '')
{
    return isset($_GET[$key]) ? trim((string) $_GET[$key]) : $default;
}

function required($value, $message, $max = null)
{
    if (!is_string($value) || trim($value) === '') fail($message, 422);
    $value = trim($value);
    if ($max !== null && mb_strlen($value) > $max) fail($message, 422);
    return $value;
}

function valid_email($email)
{
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
}


const EMAIL_PROVIDERS = [
    'gmail.com', 'googlemail.com',
    'outlook.com', 'outlook.in', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'msn.com',
    'yahoo.com', 'yahoo.co.in', 'yahoo.co.uk', 'ymail.com', 'rocketmail.com',
    'icloud.com', 'me.com', 'mac.com',
    'proton.me', 'protonmail.com', 'pm.me',
    'aol.com', 'gmx.com', 'gmx.net', 'mail.com', 'zoho.com', 'yandex.com',
    'tuta.com', 'tutanota.com', 'fastmail.com', 'hey.com',
];

const EMAIL_DOMAIN_SUFFIXES = ['.gov.np', '.edu.np', '.ac.np'];

const UNKNOWN_EMAIL_PROVIDER = 'Use an email address from a well-known provider, such as Gmail, Outlook, Yahoo or iCloud.';
const NAME_HAS_DIGITS = 'Your name cannot contain numbers.';
const MOBILE_NOT_TEN_DIGITS = 'Enter a mobile number with exactly 10 digits.';

function known_email_provider($email)
{
    $at = strrpos((string) $email, '@');
    if ($at === false) return false;

    $domain = strtolower(substr($email, $at + 1));
    if (in_array($domain, EMAIL_PROVIDERS, true)) return true;

    foreach (EMAIL_DOMAIN_SUFFIXES as $suffix) {
        if (str_ends_with($domain, $suffix)) return true;
    }

    return false;
}

function digits($value)
{
    return preg_replace('/\D/', '', (string) $value);
}

// A person's name is letters, not digits.
function has_digit($value)
{
    return preg_match('/\d/', (string) $value) === 1;
}

function valid_mobile($value)
{
    return strlen(digits($value)) === 10;
}

function one_of($value, $allowed, $message)
{
    if (!in_array($value, $allowed, true)) fail($message, 422);
    return $value;
}

function current_user_id()
{
    return isset($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : 0;
}

function require_auth()
{
    $id = current_user_id();
    if ($id === 0) fail('You are not signed in.', 401);
    return $id;
}
