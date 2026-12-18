<?php

function config($key, $default = null)
{
    static $values = null;

    if ($values === null) {
        $values = [];
        $file = __DIR__ . '/../.env';
        if (is_file($file)) {
            foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
                $line = trim($line);
                if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) continue;
                [$name, $value] = explode('=', $line, 2);
                $values[trim($name)] = trim($value, " \t\"'");
            }
        }
    }

    return array_key_exists($key, $values) ? $values[$key] : $default;
}

function is_production()
{
    return config('APP_ENV', 'development') === 'production';
}
