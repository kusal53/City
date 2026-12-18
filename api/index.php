<?php

require_once __DIR__ . '/lib/config.php';
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/http.php';
require_once __DIR__ . '/lib/uploads.php';
require_once __DIR__ . '/lib/mailer.php';
require_once __DIR__ . '/routes/auth.php';
require_once __DIR__ . '/routes/profile.php';
require_once __DIR__ . '/routes/reports.php';
require_once __DIR__ . '/routes/comments.php';
require_once __DIR__ . '/routes/notifications.php';
require_once __DIR__ . '/routes/settings.php';

date_default_timezone_set('UTC');

$routes = [
    'GET /auth/me' => 'auth_me',
    'POST /auth/signup' => 'auth_signup',
    'POST /auth/login' => 'auth_login',
    'POST /auth/verify-pin' => 'auth_verify_pin',
    'POST /auth/verify-email' => 'auth_verify_email',
    'POST /auth/resend-code' => 'auth_resend_code',
    'POST /auth/logout' => 'auth_logout',
    'POST /auth/forgot-password' => 'auth_forgot_password',
    'POST /auth/change-password' => 'auth_change_password',
    'POST /auth/two-factor' => 'auth_two_factor',

    'GET /wards' => 'wards_index',
    'PUT /profile' => 'profile_update',
    'DELETE /profile' => 'profile_destroy',

    'GET /reports' => 'reports_index',
    'GET /reports/stats' => 'reports_stats',
    'GET /reports/authority-stats' => 'reports_authority_stats',
    'POST /reports' => 'reports_store',
    'DELETE /reports/{id}' => 'reports_destroy',
    'GET /reports/{id}' => 'reports_show',
    'GET /reports/{id}/history' => 'reports_history',
    'POST /reports/{id}/upvote' => 'reports_upvote',
    'POST /reports/{id}/status' => 'reports_update_status',
    'GET /reports/{id}/comments' => 'comments_index',
    'POST /reports/{id}/comments' => 'comments_store',
    'POST /comments/{id}/upvote' => 'comments_upvote',

    'GET /notifications' => 'notifications_index',
    'GET /notifications/unread' => 'notifications_unread',
    'GET /notifications/updates' => 'notifications_updates',
    'POST /notifications/read' => 'notifications_read',
    'POST /notifications/{id}/read' => 'notifications_read_one',
    'DELETE /notifications/{id}' => 'notifications_destroy',
    'DELETE /notifications' => 'notifications_clear',

    'GET /settings' => 'settings_show',
    'PUT /settings' => 'settings_update',
];

$method = $_SERVER['REQUEST_METHOD'];
$path = rtrim(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');
$path = substr($path, strlen('/api'));
if ($path === '' || $path === false) $path = '/';

try {
    start_api_session();

    foreach ($routes as $route => $handler) {
        [$routeMethod, $routePath] = explode(' ', $route, 2);
        if ($routeMethod !== $method) continue;

        $pattern = '#^' . str_replace('\{id\}', '(\d+)', preg_quote($routePath, '#')) . '$#';
        if (preg_match($pattern, $path, $matches)) {
            $handler(...array_map('intval', array_slice($matches, 1)));
            exit;
        }
    }

    fail('That endpoint does not exist.', 404);
} catch (ApiError $error) {
    json_response(['message' => $error->getMessage()], $error->getCode() ?: 400);
} catch (Throwable $error) {
    error_log($error);
    $message = is_production() ? 'Something went wrong. Please try again.' : $error->getMessage();
    json_response(['message' => $message], 500);
}
