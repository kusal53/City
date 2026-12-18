<?php

function wards_index()
{
    $wards = array_map(function ($ward) {
        $ward['center_lat'] = (float) $ward['center_lat'];
        $ward['center_lng'] = (float) $ward['center_lng'];
        return $ward;
    }, fetch_all('SELECT id, name, city, center_lat, center_lng FROM wards ORDER BY id'));

    json_response(['wards' => $wards]);
}

function profile_update()
{
    $userId = require_auth();
    $current = fetch_one('SELECT avatar_url, role, ward_id FROM users WHERE id = ?', [$userId]);
    $body = request_body();

    $firstName = required(input('first_name'), 'Your first and last name cannot be empty.', 60);
    $lastName = required(input('last_name'), 'Your first and last name cannot be empty.', 60);
    $mobile = required(input('mobile'), 'Enter a valid mobile number.', 30);
    if (has_digit($firstName) || has_digit($lastName)) fail(NAME_HAS_DIGITS, 422);
    if (!valid_mobile($mobile)) fail(MOBILE_NOT_TEN_DIGITS, 422);

    $area = mb_substr((string) input('area'), 0, 100);
    $bio = mb_substr((string) input('bio'), 0, 200);

    $requestedWardId = (int) input('ward_id', $current['ward_id']);
    if ($current['role'] === 'authority' && $requestedWardId !== (int) $current['ward_id']) {
        fail('Your assigned ward can only be changed by an administrator.', 403);
    }

    $ward = fetch_one('SELECT id, city FROM wards WHERE id = ?', [$requestedWardId]);
    if (!$ward) fail('Choose the ward you live in.', 422);

    $avatarUrl = $current['avatar_url'];
    if (array_key_exists('avatar_url', $body)) {
        $next = store_image($body['avatar_url'], 'That photo could not be saved.');
        if ($next !== $avatarUrl) {
            delete_upload($avatarUrl);
            $avatarUrl = $next;
        }
    }

    query(
        'UPDATE users SET first_name = ?, last_name = ?, mobile = ?, area = ?, bio = ?, ward_id = ?, city = ?, avatar_url = ?
         WHERE id = ?',
        [$firstName, $lastName, $mobile, $area, $bio, $ward['id'], $ward['city'], $avatarUrl, $userId],
    );

    json_response(['user' => user_record($userId)]);
}

function profile_destroy()
{
    $userId = require_auth();

    $files = array_column(fetch_all('SELECT avatar_url AS url FROM users WHERE id = ? AND avatar_url IS NOT NULL', [$userId]), 'url');
    $files = array_merge($files, array_column(
        fetch_all('SELECT p.url FROM report_photos p JOIN reports r ON r.id = p.report_id WHERE r.user_id = ?', [$userId]),
        'url',
    ));

    query('DELETE FROM users WHERE id = ?', [$userId]);
    foreach ($files as $url) delete_upload($url);

    clear_session();
    json_response(['ok' => true]);
}
