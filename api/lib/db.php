<?php

require_once __DIR__ . '/config.php';

function db()
{
    static $pdo = null;

    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
            config('DB_HOST', '127.0.0.1'),
            config('DB_PORT', '3306'),
            config('DB_NAME', 'complainkendra'),
        );

        $pdo = new PDO($dsn, config('DB_USER', 'root'), config('DB_PASS', ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);

        $pdo->exec("SET time_zone = '+00:00'");
    }

    return $pdo;
}

function iso($datetime)
{
    return $datetime ? str_replace(' ', 'T', substr($datetime, 0, 19)) . 'Z' : null;
}

function now()
{
    return gmdate('Y-m-d H:i:s');
}

function query($sql, $params = [])
{
    $statement = db()->prepare($sql);
    $statement->execute($params);
    return $statement;
}

function fetch_all($sql, $params = [])
{
    return query($sql, $params)->fetchAll();
}

function fetch_one($sql, $params = [])
{
    $row = query($sql, $params)->fetch();
    return $row === false ? null : $row;
}

function fetch_value($sql, $params = [])
{
    $value = query($sql, $params)->fetchColumn();
    return $value === false ? null : $value;
}
