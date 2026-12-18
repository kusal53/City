<?php

const REPORT_CATEGORIES = ['road', 'water', 'power', 'waste', 'lighting', 'others'];
const REPORT_STATUSES = ['pending', 'in_progress', 'resolved'];
const MAX_PHOTOS = 4;

function report_select()
{
    return 'SELECT r.id, r.ticket_id, r.user_id, r.ward_id, w.name AS ward, r.category, r.title, r.description,
                   r.location, r.status, r.resolution_summary, r.resolved_by, r.resolved_at,
                   r.created_at, r.updated_at,
                   CONCAT(u.first_name, " ", u.last_name) AS author_name, u.avatar_url AS author_avatar_url,
                   (SELECT COUNT(*) FROM report_upvotes v WHERE v.report_id = r.id) AS upvotes,
                   EXISTS (SELECT 1 FROM report_upvotes v WHERE v.report_id = r.id AND v.user_id = :viewer_vote) AS upvoted,
                   (SELECT COUNT(*) FROM comments c WHERE c.report_id = r.id) AS comment_count
            FROM reports r
            JOIN users u ON u.id = r.user_id
            JOIN wards w ON w.id = r.ward_id';
}

function shape_reports($rows)
{
    if (!$rows) return [];

    $ids = array_column($rows, 'id');
    $placeholders = implode(',', array_fill(0, count($ids), '?'));

    $photos = [];
    foreach (fetch_all("SELECT report_id, url FROM report_photos WHERE report_id IN ($placeholders) ORDER BY position", $ids) as $photo) {
        $photos[$photo['report_id']][] = $photo['url'];
    }

    return array_map(function ($row) use ($photos) {
        $row['upvotes'] = (int) $row['upvotes'];
        $row['upvoted'] = (bool) $row['upvoted'];
        $row['comment_count'] = (int) $row['comment_count'];
        $row['resolved_at'] = iso($row['resolved_at']);
        $row['created_at'] = iso($row['created_at']);
        $row['updated_at'] = iso($row['updated_at']);
        $row['photos'] = $photos[$row['id']] ?? [];
        return $row;
    }, $rows);
}

function find_report($id, $viewerId)
{
    $rows = fetch_all(report_select() . ' WHERE r.id = :id', ['id' => $id, 'viewer_vote' => $viewerId]);
    $reports = shape_reports($rows);
    return $reports ? $reports[0] : null;
}

// Reports are shared inside a ward. A reporter keeps access to their own report
// if they later change wards; everyone else must still belong to its ward.
function require_report_view_access($report, $viewerId = null)
{
    $viewerId = $viewerId ?? require_auth();
    if ((int) $report['user_id'] === (int) $viewerId) return $viewerId;

    $viewerWard = fetch_value('SELECT ward_id FROM users WHERE id = ?', [$viewerId]);
    if ((int) $viewerWard !== (int) $report['ward_id']) {
        fail('This report is no longer available.', 404);
    }

    return $viewerId;
}

function reports_index()
{
    $userId = require_auth();
    $scope = param('scope', 'ward');
    $filterParams = ['viewer_scope' => $userId];
    $where = [];

    if ($scope === 'mine') {
        $where[] = 'r.user_id = :viewer_scope';
    } else {
        $where[] = 'r.ward_id = (SELECT ward_id FROM users WHERE id = :viewer_scope)';
    }

    $status = param('status');
    if ($status !== '' && $status !== 'all') {
        $where[] = 'r.status = :status';
        $filterParams['status'] = one_of($status, REPORT_STATUSES, 'That status filter is not valid.');
    }

    $category = param('category');
    if ($category !== '' && $category !== 'all') {
        $where[] = 'r.category = :category';
        $filterParams['category'] = one_of($category, REPORT_CATEGORIES, 'That category filter is not valid.');
    }

    $term = param('q');
    if ($term !== '') {
        $where[] = 'CONCAT_WS(" ", r.title, r.location, r.ticket_id, r.category) LIKE :term';
        $filterParams['term'] = '%' . str_replace(['%', '_'], ['\%', '\_'], mb_substr($term, 0, 80)) . '%';
    }

    $limit = min(100, max(1, (int) param('limit', 100)));
    $offset = min(1000000, max(0, (int) param('offset', 0)));
    $whereSql = implode(' AND ', $where);
    $total = (int) fetch_value('SELECT COUNT(*) FROM reports r WHERE ' . $whereSql, $filterParams);
    $params = array_merge($filterParams, ['viewer_vote' => $userId]);

    $sql = report_select() . " WHERE $whereSql ORDER BY r.created_at DESC, r.id DESC LIMIT $limit OFFSET $offset";

    json_response([
        'reports' => shape_reports(fetch_all($sql, $params)),
        'total' => $total,
        'limit' => $limit,
        'offset' => $offset,
    ]);
}

function reports_stats()
{
    $userId = require_auth();

    $mine = fetch_one(
        "SELECT
            SUM(status = 'pending') AS pending,
            SUM(status = 'in_progress') AS in_progress,
            SUM(status = 'resolved') AS resolved,
            COUNT(*) AS total
         FROM reports WHERE user_id = ?",
        [$userId],
    );

    $ward = fetch_value(
        'SELECT COUNT(*) FROM reports WHERE ward_id = (SELECT ward_id FROM users WHERE id = ?)',
        [$userId],
    );

    json_response([
        'pending' => (int) $mine['pending'],
        'in_progress' => (int) $mine['in_progress'],
        'resolved' => (int) $mine['resolved'],
        'total' => (int) $mine['total'],
        'ward' => (int) $ward,
    ]);
}

function reports_authority_stats()
{
    $userId = require_auth();
    $user = fetch_one('SELECT role, ward_id FROM users WHERE id = ?', [$userId]);
    if ($user['role'] !== 'authority') fail('Only ward officers can view this workspace.', 403);

    $counts = fetch_one(
        "SELECT SUM(status = 'pending') AS pending,
                SUM(status = 'in_progress') AS in_progress,
                SUM(status = 'resolved') AS resolved,
                COUNT(*) AS total,
                SUM(created_at >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR)) AS new_last_24_hours
         FROM reports WHERE ward_id = ?",
        [$user['ward_id']],
    );

    json_response([
        'pending' => (int) $counts['pending'],
        'in_progress' => (int) $counts['in_progress'],
        'resolved' => (int) $counts['resolved'],
        'total' => (int) $counts['total'],
        'new_last_24_hours' => (int) $counts['new_last_24_hours'],
    ]);
}

function reports_show($id)
{
    $userId = require_auth();
    $report = find_report($id, $userId);
    if (!$report) fail('This report is no longer available.', 404);
    require_report_view_access($report, $userId);

    json_response(['report' => $report]);
}

function reports_history($id)
{
    $userId = require_auth();
    $report = fetch_one('SELECT id, user_id, ward_id FROM reports WHERE id = ?', [$id]);
    if (!$report) fail('This report is no longer available.', 404);
    require_report_view_access($report, $userId);

    $history = fetch_all(
        'SELECT h.id, h.from_status, h.to_status, h.resolution_summary, h.created_at,
                COALESCE(NULLIF(CONCAT_WS(" ", u.first_name, u.last_name), ""), "Account") AS actor_name,
                u.role AS actor_role
         FROM report_status_history h
         LEFT JOIN users u ON u.id = h.actor_user_id
         WHERE h.report_id = ?
         ORDER BY h.created_at DESC, h.id DESC',
        [$id],
    );

    foreach ($history as &$event) {
        $event['created_at'] = iso($event['created_at']);
    }
    unset($event);

    json_response(['history' => $history]);
}

function next_ticket_id()
{
    $highest = fetch_value(
        "SELECT COALESCE(MAX(CAST(SUBSTRING(ticket_id, 4) AS UNSIGNED)), 1000) FROM reports FOR UPDATE",
    );

    return 'CK-' . ((int) $highest + 1);
}

function reports_store()
{
    $userId = require_auth();
    $user = fetch_one('SELECT ward_id FROM users WHERE id = ?', [$userId]);
    $ward = fetch_one('SELECT id, name, center_lat, center_lng FROM wards WHERE id = ?', [$user['ward_id']]);
    if (!$ward) fail('Your account is not attached to a ward.', 422);

    $category = one_of(input('category'), REPORT_CATEGORIES, 'Choose what you are reporting.');
    $title = required(input('title'), 'Give your report a short title.', 80);
    if (mb_strlen($title) < 6) fail('The title is too short to be useful to an officer.', 422);
    $description = required(input('description'), 'Describe the issue so officers can act on it.', 500);
    $location = required(input('location'), 'Add the location of the issue.', 200);

    $photos = input_list('photos');
    if (count($photos) > MAX_PHOTOS) fail('You can attach up to four photos.', 422);
    $stored = array_map(fn($photo) => store_image($photo), $photos);

    // There is no map in this version. The typed address is what officers work
    // from; the ward centre only fills the coordinate columns the table needs.
    $latitude = $ward['center_lat'];
    $longitude = $ward['center_lng'];

    $pdo = db();
    $pdo->beginTransaction();

    try {
        $ticketId = next_ticket_id();

        query(
            'INSERT INTO reports (ticket_id, user_id, ward_id, category, title, description, location, latitude, longitude)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$ticketId, $userId, $ward['id'], $category, $title, $description, $location, $latitude, $longitude],
        );

        $reportId = (int) $pdo->lastInsertId();

        query(
            'INSERT INTO report_status_history (report_id, from_status, to_status, actor_user_id)
             VALUES (?, NULL, ?, ?)',
            [$reportId, 'pending', $userId],
        );

        foreach ($stored as $position => $url) {
            query('INSERT INTO report_photos (report_id, url, position) VALUES (?, ?, ?)', [$reportId, $url, $position]);
        }

        notify_report_created(
            ['id' => $reportId, 'ticket_id' => $ticketId, 'ward_id' => $ward['id'], 'title' => $title],
            $ward['name'],
            $userId,
        );

        $pdo->commit();
    } catch (Throwable $error) {
        $pdo->rollBack();
        foreach ($stored as $url) delete_upload($url);
        throw $error;
    }

    email_report_created(
        [
            'id' => $reportId,
            'ticket_id' => $ticketId,
            'ward_id' => $ward['id'],
            'user_id' => $userId,
            'category' => $category,
            'title' => $title,
            'description' => $description,
            'location' => $location,
            'status' => 'pending',
        ],
        $ward['name'],
        $userId,
    );

    json_response(['report' => find_report($reportId, $userId)], 201);
}

// Ward officers can remove reports that do not belong in their queue. Related
// comments, votes, notifications, photos and status history are removed by the
// database foreign keys; the corresponding uploaded image files are cleaned up
// after the report deletion commits.
function reports_destroy($id)
{
    require_auth();
    $pdo = db();
    $pdo->beginTransaction();

    try {
        $report = fetch_one(
            'SELECT id, ticket_id, title, ward_id FROM reports WHERE id = ? FOR UPDATE',
            [$id],
        );
        if (!$report) fail('This report is no longer available.', 404);

        $userId = current_user_id();
        $officer = fetch_one('SELECT role, ward_id FROM users WHERE id = ?', [$userId]);
        if (!$officer || $officer['role'] !== 'authority') {
            fail('Only a ward officer can delete a report.', 403);
        }
        if ((int) $officer['ward_id'] !== (int) $report['ward_id']) {
            fail('This report belongs to another ward.', 403);
        }

        $photos = array_column(
            fetch_all('SELECT url FROM report_photos WHERE report_id = ?', [$id]),
            'url',
        );
        query('DELETE FROM reports WHERE id = ?', [$id]);
        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }

    foreach ($photos as $photo) delete_upload($photo);

    json_response(['deleted' => true, 'id' => (int) $id, 'ticket_id' => $report['ticket_id']]);
}

function reports_upvote($id)
{
    $userId = require_auth();
    $report = fetch_one('SELECT id, user_id, ward_id FROM reports WHERE id = ?', [$id]);
    if (!$report) fail('This report is no longer available.', 404);
    require_report_view_access($report, $userId);

    $voted = fetch_value('SELECT 1 FROM report_upvotes WHERE report_id = ? AND user_id = ?', [$id, $userId]);

    if ($voted) {
        query('DELETE FROM report_upvotes WHERE report_id = ? AND user_id = ?', [$id, $userId]);
    } else {
        query('INSERT INTO report_upvotes (report_id, user_id) VALUES (?, ?)', [$id, $userId]);
    }

    json_response([
        'upvoted' => !$voted,
        'upvotes' => (int) fetch_value('SELECT COUNT(*) FROM report_upvotes WHERE report_id = ?', [$id]),
    ]);
}

// Only a ward officer moves a report along, and only inside their own ward. A
// resident who edits the request by hand still lands on these two checks.
function require_ward_officer($report)
{
    $userId = require_auth();
    $user = fetch_one('SELECT role, ward_id, organisation FROM users WHERE id = ?', [$userId]);

    if ($user['role'] !== 'authority') {
        fail('Only a ward officer can change the status of a report.', 403);
    }

    if ((int) $user['ward_id'] !== (int) $report['ward_id']) {
        fail('This report belongs to another ward.', 403);
    }

    return [$userId, $user];
}

function reports_update_status($id)
{
    require_auth();
    $pdo = db();
    $pdo->beginTransaction();

    try {
        // Lock the report so two officers cannot silently overwrite each other's
        // status decision or create a misleading event order.
        $report = fetch_one('SELECT id, ticket_id, title, ward_id, user_id, status FROM reports WHERE id = ? FOR UPDATE', [$id]);
        if (!$report) fail('This report is no longer available.', 404);

        [$officerId, $officer] = require_ward_officer($report);
        $status = one_of(input('status'), REPORT_STATUSES, 'Choose a status to move this report to.');
        $summary = trim((string) input('resolution_summary'));

        if ($status === $report['status']) {
            fail('This report is already ' . strtolower(statuses_label($status)) . '.', 422);
        }

        // Marking something resolved without saying what was done leaves the person
        // who reported it none the wiser, so the note is required.
        if ($status === 'resolved') {
            if ($summary === '') fail('Say what was done to resolve this report.', 422);
            if (mb_strlen($summary) > 200) fail('Keep the resolution note under 200 characters.', 422);
        }

        if ($status === 'resolved') {
            query(
                'UPDATE reports SET status = ?, resolution_summary = ?, resolved_by = ?, resolved_at = ?, updated_at = ?
                 WHERE id = ?',
                [$status, $summary, $officer['organisation'] ?: 'Ward office', now(), now(), $id],
            );
        } else {
            // Moving off resolved clears the resolution, otherwise a reopened
            // report would still be showing how it was closed.
            query(
                'UPDATE reports SET status = ?, resolution_summary = NULL, resolved_by = NULL, resolved_at = NULL, updated_at = ?
                 WHERE id = ?',
                [$status, now(), $id],
            );
        }

        query(
            'INSERT INTO report_status_history (report_id, from_status, to_status, resolution_summary, actor_user_id)
             VALUES (?, ?, ?, ?, ?)',
            [$id, $report['status'], $status, $summary !== '' ? $summary : null, $officerId],
        );

        notify_status_changed($report, $status, $officerId, $summary);

        $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $error;
    }

    [$notificationTitle, $notificationBody] = status_notification_content($report, $status, $summary);
    email_status_change($report, $status, $notificationTitle, $notificationBody);

    json_response(['report' => find_report($id, $officerId)]);
}

function statuses_label($status)
{
    return ['pending' => 'Pending', 'in_progress' => 'In Progress', 'resolved' => 'Resolved'][$status] ?? $status;
}
