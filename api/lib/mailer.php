<?php

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/http.php';


function mailer_configured()
{
    return config('SMTP_HOST', '') !== '' && config('SMTP_FROM', '') !== '';
}

function mail_failed($detail)
{
    error_log('Mail failed: ' . $detail);

    fail(is_production() ? 'The email could not be sent. Please try again in a moment.' : "The email could not be sent. $detail", 502);
}

function smtp_read($socket, $label)
{
    $reply = '';

    while (($line = fgets($socket, 1024)) !== false) {
        $reply .= $line;
        if (strlen($line) < 4 || $line[3] !== '-') break;
    }

    if (trim($reply) === '') mail_failed("The mail server closed the connection after $label.");

    return $reply;
}

function smtp_send($socket, $command, $expected, $label = null)
{
    if ($command !== null) fwrite($socket, $command . "\r\n");

    $label = $label ?? $command;
    $reply = smtp_read($socket, $label);

    if (!in_array((int) substr($reply, 0, 3), (array) $expected, true)) {
        mail_failed("the server refused $label: " . trim($reply));
    }

    return $reply;
}

function send_mail($to, $subject, $html, $text)
{
    if (!mailer_configured()) {
        mail_failed('SMTP is not set up.');
    }

    $host = config('SMTP_HOST');
    $port = (int) config('SMTP_PORT', 587);
    $username = config('SMTP_USER', '');
    $password = config('SMTP_PASS', '');

    // Port 465 is encrypted from the first byte. Every other port starts in the clear
    // and is upgraded with STARTTLS below, so the login never crosses the wire plain.
    $socket = @stream_socket_client(($port === 465 ? 'ssl://' : 'tcp://') . "$host:$port", $number, $problem, 15);
    if (!$socket) mail_failed("could not connect to $host:$port. $problem");

    stream_set_timeout($socket, 15);
    $greeting = 'EHLO ' . mail_client_name();

    try {
        smtp_send($socket, null, 220, 'the greeting');
        smtp_send($socket, $greeting, 250);

        if ($port !== 465) {
            smtp_send($socket, 'STARTTLS', 220);
            if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                mail_failed('the connection to ' . $host . ' could not be secured with TLS.');
            }
            smtp_send($socket, $greeting, 250);
        }

        if ($username !== '') {
            smtp_send($socket, 'AUTH LOGIN', 334);
            smtp_send($socket, base64_encode($username), 334, 'the username');
            smtp_send($socket, base64_encode($password), 235, 'the password');
        }

        smtp_send($socket, 'MAIL FROM:<' . config('SMTP_FROM') . '>', 250);
        smtp_send($socket, 'RCPT TO:<' . $to . '>', [250, 251]);
        smtp_send($socket, 'DATA', 354);

        fwrite($socket, mail_message($to, $subject, $html, $text) . "\r\n.\r\n");
        smtp_send($socket, null, 250, 'the message');

        fwrite($socket, "QUIT\r\n");
    } finally {
        fclose($socket);
    }
}

function mail_client_name()
{
    $host = parse_url(config('APP_URL', ''), PHP_URL_HOST);
    return $host ?: 'localhost';
}

// A header cannot contain a line break: that is how header injection works.
function header_value($value)
{
    return trim(str_replace(["\r", "\n"], ' ', (string) $value));
}

function mail_encode($value)
{
    $value = header_value($value);
    return preg_match('/[^\x20-\x7e]/', $value) ? '=?UTF-8?B?' . base64_encode($value) . '?=' : $value;
}

function mail_message($to, $subject, $html, $text)
{
    $from = config('SMTP_FROM');
    $boundary = 'ck' . bin2hex(random_bytes(12));

    $headers = [
        'From: ' . mail_encode(config('SMTP_FROM_NAME', 'ComplainKendra')) . ' <' . header_value($from) . '>',
        'To: <' . header_value($to) . '>',
        'Subject: ' . mail_encode($subject),
        'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . substr($from, strrpos($from, '@') + 1) . '>',
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
    ];

    $body = [
        '--' . $boundary,
        'Content-Type: text/plain; charset=utf-8',
        '',
        $text,
        '--' . $boundary,
        'Content-Type: text/html; charset=utf-8',
        '',
        $html,
        '--' . $boundary . '--',
    ];

    $message = implode("\n", $headers) . "\n\n" . implode("\n", $body);

    // A line of its own that begins with a dot would end the message early.
    $message = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $message));

    return str_replace("\n", "\r\n", $message);
}
