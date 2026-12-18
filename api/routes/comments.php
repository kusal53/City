<?php

function shape_comments($rows)
{
    return array_map(function ($row) {
        $row['author_role_label'] = $row['author_role'] === 'authority'
            ? ($row['organisation'] ?: 'Ward office')
            : 'Resident';
        unset($row['organisation']);
        $row['parent_comment_id'] = $row['parent_comment_id'] === null ? null : (int) $row['parent_comment_id'];
        $row['upvotes'] = (int) $row['upvotes'];
        $row['upvoted'] = (bool) $row['upvoted'];
        $row['created_at'] = iso($row['created_at']);
        return $row;
    }, $rows);
}

function fetch_comments($reportId, $viewerId)
{
    $rows = fetch_all(
        'SELECT c.id, c.report_id, c.parent_comment_id, c.user_id, c.body, c.created_at,
                CONCAT(u.first_name, " ", u.last_name) AS author_name, u.role AS author_role,
                u.organisation, u.avatar_url AS author_avatar_url,
                (SELECT COUNT(*) FROM comment_upvotes v WHERE v.comment_id = c.id) AS upvotes,
                EXISTS (SELECT 1 FROM comment_upvotes v WHERE v.comment_id = c.id AND v.user_id = :viewer) AS upvoted
         FROM comments c
         JOIN users u ON u.id = c.user_id
         WHERE c.report_id = :report
         ORDER BY c.created_at',
        ['report' => $reportId, 'viewer' => $viewerId],
    );

    return shape_comments($rows);
}

function comments_index($reportId)
{
    $userId = require_auth();
    $report = fetch_one('SELECT id, user_id, ward_id FROM reports WHERE id = ?', [$reportId]);
    if (!$report) fail('This report is no longer available.', 404);
    require_report_view_access($report, $userId);

    json_response(['comments' => fetch_comments($reportId, $userId)]);
}

function comments_store($reportId)
{
    $userId = require_auth();
    $report = fetch_one('SELECT id, user_id, ward_id, ticket_id, title, status FROM reports WHERE id = ?', [$reportId]);
    if (!$report) fail('This report is no longer available.', 404);
    require_report_view_access($report, $userId);

    $body = required(input('body'), 'Write something before posting.', 1000);
    $parentId = (int) input('parent_comment_id', 0);
    $parentAuthorId = 0;

    if ($parentId > 0) {
        $parent = fetch_one('SELECT id, user_id FROM comments WHERE id = ? AND report_id = ?', [$parentId, $reportId]);
        if (!$parent) fail('The comment you replied to is no longer there.', 404);
        $parentAuthorId = (int) $parent['user_id'];
    }

    $pdo = db();
    $pdo->beginTransaction();

    try {
        query(
            'INSERT INTO comments (report_id, parent_comment_id, user_id, body) VALUES (?, ?, ?, ?)',
            [$reportId, $parentId > 0 ? $parentId : null, $userId, $body],
        );

        query('UPDATE reports SET updated_at = ? WHERE id = ?', [now(), $reportId]);
        notify_comment($report, $userId, $parentAuthorId);

        $pdo->commit();
    } catch (Throwable $error) {
        $pdo->rollBack();
        throw $error;
    }

    email_comment($report, $userId, $parentAuthorId, $body);

    json_response(['comments' => fetch_comments($reportId, $userId)], 201);
}

function comments_upvote($id)
{
    $userId = require_auth();
    $comment = fetch_one(
        'SELECT c.id, c.report_id, r.user_id, r.ward_id
         FROM comments c JOIN reports r ON r.id = c.report_id WHERE c.id = ?',
        [$id],
    );
    if (!$comment) fail('That comment is no longer there.', 404);
    require_report_view_access($comment, $userId);

    $voted = fetch_value('SELECT 1 FROM comment_upvotes WHERE comment_id = ? AND user_id = ?', [$id, $userId]);

    if ($voted) {
        query('DELETE FROM comment_upvotes WHERE comment_id = ? AND user_id = ?', [$id, $userId]);
    } else {
        query('INSERT INTO comment_upvotes (comment_id, user_id) VALUES (?, ?)', [$id, $userId]);
    }

    json_response(['comments' => fetch_comments((int) $comment['report_id'], $userId)]);
}
