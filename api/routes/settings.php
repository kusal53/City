<?php

function settings_show()
{
    $userId = require_auth();
    json_response(['settings' => settings_record($userId)]);
}

function settings_update()
{
    $userId = require_auth();
    $body = request_body();
    $columns = [];
    $values = [];

    foreach (['push_notifications', 'email_updates', 'sms_alerts'] as $toggle) {
        if (array_key_exists($toggle, $body)) {
            $value = $body[$toggle];
            if (!is_bool($value) && !in_array($value, [0, 1, '0', '1'], true)) {
                fail('Notification preferences must be true or false.', 422);
            }
            $columns[] = "$toggle = ?";
            $values[] = ($value === true || $value === 1 || $value === '1') ? 1 : 0;
        }
    }

    if (!$columns) fail('There is nothing to update.', 422);

    settings_record($userId);
    $values[] = $userId;
    query('UPDATE user_settings SET ' . implode(', ', $columns) . ' WHERE user_id = ?', $values);

    json_response(['settings' => settings_record($userId)]);
}
