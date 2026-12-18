<?php

require_once __DIR__ . '/../api/lib/config.php';

$host = config('DB_HOST', '127.0.0.1');
$port = config('DB_PORT', '3306');
$database = config('DB_NAME', 'complainkendra');
$user = config('DB_USER', 'root');
$password = config('DB_PASS', '');

try {
    $pdo = new PDO(
        "mysql:host=$host;port=$port;dbname=$database;charset=utf8mb4",
        $user,
        $password,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION],
    );

    $migration = file_get_contents(__DIR__ . '/migrations/2026-09-30-report-status-history.sql');
    $migration = preg_replace('/^\s*USE\s+[^;]+;\s*/i', '', $migration);
    $pdo->exec($migration);
    echo "Report status history is ready. Existing report data was not changed.\n";
} catch (Throwable $error) {
    error_log('Could not apply report status history migration: ' . $error->getMessage());
    fwrite(STDERR, "Could not apply report status history. Check that MySQL is running and the API database credentials are valid.\n");
    exit(1);
}
