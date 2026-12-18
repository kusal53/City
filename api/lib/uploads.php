<?php

require_once __DIR__ . '/http.php';

const UPLOAD_MAX_BYTES = 3145728;
const UPLOAD_TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

function uploads_dir()
{
    $dir = __DIR__ . '/../uploads';
    if (!is_dir($dir)) mkdir($dir, 0775, true);
    return $dir;
}

/**
 * Accepts a data URL produced by the browser, stores it as a file and returns its public path.
 * A value that is already a stored upload path is kept as it is.
 */
function store_image($value, $message = 'That image could not be saved.')
{
    if ($value === null || $value === '') return null;
    if (!is_string($value)) fail($message, 422);
    if (str_starts_with($value, '/api/uploads/')) {
        if (!preg_match('#^/api/uploads/[a-f0-9]{32}\.(jpg|png|webp)$#', $value)) fail($message, 422);
        return $value;
    }

    if (!preg_match('#^data:(image/[a-z+]+);base64,#i', $value, $match)) fail($message, 422);

    $mime = strtolower($match[1]);
    if (!isset(UPLOAD_TYPES[$mime])) fail('Only JPEG, PNG and WebP images can be attached.', 422);

    $binary = base64_decode(substr($value, strlen($match[0])), true);
    if ($binary === false) fail($message, 422);
    if (strlen($binary) > UPLOAD_MAX_BYTES) fail('That image is too large. Please use a smaller photo.', 422);

    $info = @getimagesizefromstring($binary);
    if ($info === false || $info[0] < 1 || $info[1] < 1) fail($message, 422);

    $name = bin2hex(random_bytes(16)) . '.' . UPLOAD_TYPES[$mime];
    if (file_put_contents(uploads_dir() . '/' . $name, $binary) === false) {
        fail($message, 500);
    }

    return '/api/uploads/' . $name;
}

function delete_upload($url)
{
    if (!is_string($url) || !str_starts_with($url, '/api/uploads/')) return;
    $path = uploads_dir() . '/' . basename($url);
    if (is_file($path)) @unlink($path);
}
