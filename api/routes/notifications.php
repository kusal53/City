<?php

/*
 * Every notification in the app is written here and nowhere else.
 *
 * The rest of the code never inserts a row itself. It calls one of the
 * notify_*() functions near the bottom, which decide who has a stake in what
 * just happened and what each of them should be told. Keeping the whole
 * decision in one file is what stops the same event being announced twice from
 * two different places, or being missed because a new route forgot to do it.
 *
 * Nobody is told about something they did themselves. Each actionable event
 * gets its own row so live clients can reliably pick up every new alert.
 */

/* ---------------- writing ---------------- */

// The single writer. $actorId is whoever caused the event, and is skipped so
// people are not told about their own actions.
function notify($userId, $type, $reportId, $title, $body, $actorId = null)
{
    $userId = (int) $userId;
    if ($userId === 0 || $userId === (int) $actorId) return;

    $title = mb_substr($title, 0, 160);
    $body = mb_substr($body, 0, 400);

    query(
        'INSERT INTO notifications (user_id, type, actor_id, report_id, title, body) VALUES (?, ?, ?, ?, ?, ?)',
        [$userId, $type, $actorId ?: null, $reportId, $title, $body],
    );
}

function notify_many($userIds, $type, $reportId, $title, $body, $actorId = null)
{
    foreach (array_unique(array_map('intval', $userIds)) as $userId) {
        notify($userId, $type, $reportId, $title, $body, $actorId);
    }
}

/* ---------------- who cares about a report ---------------- */

// Everyone with a stake in a report: the person who filed it, anyone who
// commented on it and anyone who upvoted it. UNION removes the duplicates, so
// somebody who did all three is still one recipient.
function report_followers($reportId, $exceptId = 0)
{
    $rows = fetch_all(
        'SELECT followers.user_id FROM (
             SELECT user_id FROM reports WHERE id = :report_owner
             UNION SELECT user_id FROM comments WHERE report_id = :report_comments
             UNION SELECT user_id FROM report_upvotes WHERE report_id = :report_votes
         ) AS followers
         JOIN users u ON u.id = followers.user_id
         JOIN reports r ON r.id = :report_scope
         WHERE followers.user_id <> :except
           AND (followers.user_id = r.user_id OR u.ward_id = r.ward_id)',
        ['report_owner' => $reportId, 'report_comments' => $reportId, 'report_votes' => $reportId, 'report_scope' => $reportId, 'except' => $exceptId],
    );

    return array_map('intval', array_column($rows, 'user_id'));
}

// The officers responsible for a ward. They are the ones who have to act on a
// new report, so they are told the moment one arrives.
function ward_officers($wardId, $exceptId = 0)
{
    $rows = fetch_all(
        "SELECT id FROM users WHERE role = 'authority' AND ward_id = ? AND id <> ?",
        [$wardId, $exceptId],
    );

    return array_map('intval', array_column($rows, 'id'));
}

/* ---------------- the events ---------------- */

// A new report. The person who filed it gets a receipt with its ticket number,
// and the ward officers get the alert that there is something to pick up.
function notify_report_created($report, $wardName, $authorId)
{
    notify(
        $authorId,
        'report',
        $report['id'],
        "{$report['ticket_id']} submitted",
        "Your report has been sent to $wardName. You will be told as soon as it is picked up.",
    );

    notify_many(
        ward_officers($report['ward_id'], $authorId),
        'report',
        $report['id'],
        "New report in $wardName",
        "{$report['ticket_id']}: {$report['title']}",
        $authorId,
    );
}

// A status change. This is the update people actually wait for, so it goes to
// the person who filed the report and to everyone following it.
function notify_status_changed($report, $status, $actorId, $summary = '')
{
    [$title, $body] = status_notification_content($report, $status, $summary);
    notify_many(report_followers($report['id'], $actorId), 'status', $report['id'], $title, $body, $actorId);
}

function status_notification_content($report, $status, $summary = '')
{
    $ticket = $report['ticket_id'];

    if ($status === 'resolved') {
        $title = "$ticket resolved";
        $body = $summary !== '' ? $summary : 'This report has been marked resolved.';
    } elseif ($status === 'in_progress') {
        $title = "$ticket is in progress";
        $body = "{$report['title']} has been picked up and is being worked on.";
    } else {
        $title = "$ticket reopened";
        $body = "{$report['title']} has been put back on the pending list.";
    }

    return [$title, $body];
}

// A comment, and a reply to a comment. The author of the report hears about any
// comment on it; the author of a comment hears about replies to theirs.
function notify_comment($report, $actorId, $parentAuthorId = 0)
{
    $actorName = fetch_value('SELECT CONCAT(first_name, " ", last_name) FROM users WHERE id = ?', [$actorId]);
    $ticket = $report['ticket_id'];

    $parentCanView = $parentAuthorId > 0 && (
        (int) $report['user_id'] === (int) $parentAuthorId
        || (int) fetch_value('SELECT ward_id FROM users WHERE id = ?', [$parentAuthorId]) === (int) $report['ward_id']
    );

    if ($parentCanView) {
        notify(
            $parentAuthorId,
            'comment',
            $report['id'],
            "$actorName replied to you",
            "On $ticket: {$report['title']}",
            $actorId,
        );
    }

    // Not sent twice when the person replied to is also the one who filed it.
    if (!$parentCanView || (int) $report['user_id'] !== (int) $parentAuthorId) {
        notify(
            (int) $report['user_id'],
            'comment',
            $report['id'],
            "New comment on $ticket",
            "$actorName commented on your report.",
            $actorId,
        );
    }
}

/* ---------------- the email channel ---------------- */

// Email is sent after the database transaction commits. SMTP trouble is logged
// for the report creator and cannot roll back a report, comment, or officer action.
// Issue-event mail always resolves its destination from reports.user_id. Ward
// officers and other participants continue to receive their in-app alerts only.
function report_creator_email_recipient($reportId)
{
    return fetch_one(
        'SELECT u.id, u.email, u.first_name, r.category, r.description, r.location
         FROM reports r
         JOIN users u ON u.id = r.user_id
         JOIN user_settings s ON s.user_id = u.id
         WHERE r.id = ? AND s.email_updates = 1 AND u.email_verified_at IS NOT NULL',
        [$reportId],
    );
}

function email_report_created($report, $wardName, $authorId)
{
    if (!mailer_configured()) return;

    $author = report_creator_email_recipient($report['id']);
    if (!$author || (int) $author['id'] !== (int) $authorId) return;

    email_notification_to(
        $report,
        "Issue created: {$report['ticket_id']}",
        "Your issue was created and sent to $wardName. We will email you when its status or discussion changes.",
    );
}

function email_comment($report, $actorId, $parentAuthorId = 0, $commentBody = '')
{
    // The creator already knows about a comment they posted themselves.
    if ((int) $report['user_id'] === (int) $actorId || !mailer_configured()) return;

    $creator = report_creator_email_recipient($report['id']);
    if (!$creator) return;

    $actorName = fetch_value('SELECT CONCAT(first_name, " ", last_name) FROM users WHERE id = ?', [$actorId]);
    $isReplyToCreator = (int) $creator['id'] === (int) $parentAuthorId;
    $title = $isReplyToCreator
        ? "$actorName replied to your comment on {$report['ticket_id']}"
        : "New comment on {$report['ticket_id']}";
    $body = $isReplyToCreator
        ? "$actorName replied to your comment: $commentBody"
        : "$actorName commented on your report: $commentBody";

    email_notification_to($report, $title, $body);
}

function email_notification_to($report, $title, $body, $status = null)
{
    if (!mailer_configured()) return;

    // Resolve the recipient at the final send boundary from the report owner.
    // This prevents a stale or unrelated caller-supplied address from ever
    // becoming the SMTP envelope recipient.
    $person = report_creator_email_recipient($report['id']);
    if (!$person || (int) $person['id'] !== (int) ($report['user_id'] ?? 0)) {
        error_log('Skipped issue notification email because its verified report creator could not be resolved.');
        return;
    }

    $status = $status ?: ($report['status'] ?? 'pending');
    $emailReport = array_merge($report, array_intersect_key($person, array_flip(['category', 'description', 'location'])));
    $statusLabel = ['pending' => 'Pending', 'in_progress' => 'In progress', 'resolved' => 'Resolved'][$status] ?? $status;
    $details = [
        'Ticket: ' . $emailReport['ticket_id'],
        'Issue: ' . $emailReport['title'],
        'Status: ' . $statusLabel,
    ];
    foreach (['category' => 'Category', 'location' => 'Location', 'description' => 'Description'] as $field => $label) {
        if (!empty($emailReport[$field])) $details[] = "$label: " . $emailReport[$field];
    }
    $text = $title . "\n\n" . implode("\n", $details) . "\n\n$body\n\n"
        . rtrim(config('APP_URL', 'http://localhost:5173'), '/') . '/comment/' . (int) $report['id'];

    try {
        send_mail($person['email'], $title, notification_email_html($person, $emailReport, $status, $title, $body), $text);
    } catch (Throwable $error) {
        error_log('Notification email to ' . $person['email'] . ' failed: ' . $error->getMessage());
    }
}

// Status email goes only to the report creator. A mail server that is down or
// misconfigured must never undo a status change an officer just made.
function email_status_change($report, $status, $title, $body)
{
    if (!mailer_configured()) return;

    email_notification_to($report, $title, $body, $status);
}

function notification_email_html($person, $report, $status, $title, $body)
{
    $colours = ['pending' => '#d97706', 'in_progress' => '#2563eb', 'resolved' => '#059669'];
    $labels = ['pending' => 'Pending', 'in_progress' => 'In Progress', 'resolved' => 'Resolved'];

    return '<div style="font-family:system-ui,Segoe UI,Arial,sans-serif;background:#f3f4f6;padding:32px">'
        . '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">'
        . '<h1 style="margin:0 0 16px;color:#7e22ce;font-size:20px">ComplainKendra</h1>'
        . '<p style="color:#374151;font-size:15px;margin:0 0 8px">Hello ' . htmlspecialchars($person['first_name'], ENT_QUOTES) . ',</p>'
        . '<p style="color:#374151;font-size:15px;margin:0 0 20px">' . htmlspecialchars($title, ENT_QUOTES) . '</p>'
        . '<div style="border:1px solid #e5e7eb;border-radius:12px;padding:16px;margin-bottom:20px">'
        . '<p style="margin:0 0 6px;font-size:13px;color:#6b7280">' . htmlspecialchars($report['ticket_id'], ENT_QUOTES) . '</p>'
        . '<p style="margin:0 0 10px;font-size:15px;font-weight:600;color:#111827">' . htmlspecialchars($report['title'], ENT_QUOTES) . '</p>'
        . (!empty($report['category']) ? '<p style="margin:0 0 8px;font-size:13px;color:#4b5563">Category: ' . htmlspecialchars($report['category'], ENT_QUOTES) . '</p>' : '')
        . (!empty($report['location']) ? '<p style="margin:0 0 8px;font-size:13px;color:#4b5563">Location: ' . htmlspecialchars($report['location'], ENT_QUOTES) . '</p>' : '')
        . (!empty($report['description']) ? '<p style="margin:0 0 10px;font-size:13px;color:#4b5563">' . htmlspecialchars($report['description'], ENT_QUOTES) . '</p>' : '')
        . '<span style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:600;color:#ffffff;background:'
        . ($colours[$status] ?? '#6b7280') . '">' . ($labels[$status] ?? $status) . '</span>'
        . '</div>'
        . '<p style="color:#374151;font-size:14px;margin:0 0 20px">' . htmlspecialchars($body, ENT_QUOTES) . '</p>'
        . '<a href="' . htmlspecialchars(rtrim(config('APP_URL', 'http://localhost:5173'), '/'), ENT_QUOTES) . '/comment/' . (int) $report['id'] . '"'
        . ' style="display:inline-block;background:#7e22ce;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600">View the report</a>'
        . '<p style="color:#9ca3af;font-size:12px;margin:24px 0 0">You are getting this because email updates are on for your account. Turn them off in Settings.</p>'
        . '</div></div>';
}

/* ---------------- reading ---------------- */

function fetch_notifications($userId)
{
    $rows = fetch_all(
        'SELECT n.id, n.type, n.report_id, n.title, n.body, n.is_read, n.created_at,
                r.ticket_id, r.status AS report_status,
                CONCAT(a.first_name, " ", a.last_name) AS actor_name, a.avatar_url AS actor_avatar_url
         FROM notifications n
         LEFT JOIN reports r ON r.id = n.report_id
         LEFT JOIN users a ON a.id = n.actor_id
         WHERE n.user_id = ?
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT 200',
        [$userId],
    );

    return array_map('shape_notification', $rows);
}

function shape_notification($row)
{
    $row['id'] = (int) $row['id'];
    $row['report_id'] = $row['report_id'] === null ? null : (int) $row['report_id'];
    $row['read'] = (bool) $row['is_read'];
    unset($row['is_read']);
    $row['created_at'] = iso($row['created_at']);
    return $row;
}

function unread_count($userId)
{
    return (int) fetch_value('SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0', [$userId]);
}

function notifications_payload($userId)
{
    return ['notifications' => fetch_notifications($userId), 'unread' => unread_count($userId)];
}

function notifications_index()
{
    json_response(notifications_payload(require_auth()));
}

// Lightweight badge endpoint retained for clients that only need the count.
function notifications_unread()
{
    json_response(['unread' => unread_count(require_auth())]);
}

// Clients poll this small delta endpoint to pick up new alerts and keep their
// unread badges in sync. The first request establishes a cursor without replaying
// old notifications as fresh desktop alerts.
function notifications_updates()
{
    $userId = require_auth();
    $after = param('after');

    if ($after !== '' && !ctype_digit($after)) {
        fail('The notification cursor is not valid.', 422);
    }

    if ($after === '') {
        $notifications = [];
        $cursor = (int) fetch_value('SELECT COALESCE(MAX(id), 0) FROM notifications WHERE user_id = ?', [$userId]);
    } else {
        $rows = fetch_all(
            'SELECT n.id, n.type, n.report_id, n.title, n.body, n.is_read, n.created_at,
                    r.ticket_id, r.status AS report_status,
                    CONCAT(a.first_name, " ", a.last_name) AS actor_name, a.avatar_url AS actor_avatar_url
             FROM notifications n
             LEFT JOIN reports r ON r.id = n.report_id
             LEFT JOIN users a ON a.id = n.actor_id
             WHERE n.user_id = ? AND n.id > ?
             ORDER BY n.id ASC LIMIT 100',
            [$userId, (int) $after],
        );

        $notifications = array_map('shape_notification', $rows);
        $cursor = $notifications
            ? (int) end($notifications)['id']
            : (int) $after;
    }

    json_response([
        'notifications' => $notifications,
        'unread' => unread_count($userId),
        'cursor' => $cursor,
    ]);
}

function notifications_read()
{
    $userId = require_auth();
    query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [$userId]);

    json_response(notifications_payload($userId));
}

// Marking one read, which is what opening a notification does.
function notifications_read_one($id)
{
    $userId = require_auth();
    query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [$id, $userId]);

    json_response(['unread' => unread_count($userId)]);
}

function notifications_destroy($id)
{
    $userId = require_auth();

    // Scoped to the signed-in account, so an id belonging to somebody else
    // simply matches nothing.
    query('DELETE FROM notifications WHERE id = ? AND user_id = ?', [$id, $userId]);

    json_response(notifications_payload($userId));
}

function notifications_clear()
{
    $userId = require_auth();
    query('DELETE FROM notifications WHERE user_id = ?', [$userId]);

    json_response(['notifications' => [], 'unread' => 0]);
}
