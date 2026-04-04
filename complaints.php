<?php
// ── api/complaints.php ───────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/mailer.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$me     = require_auth();

// ─────────────────────────────────────────────────────────────
// GET  ?action=list     → list complaints (filtered by role)
// GET  ?action=single&id=X
// POST ?action=create
// PUT  ?action=update&id=X
// PUT  ?action=assign&id=X
// PUT  ?action=feedback&id=X
// PUT  ?action=rate&id=X
// DELETE ?action=delete&id=X  (admin only)
// ─────────────────────────────────────────────────────────────

if ($method === 'GET' && $action === 'list') {
    $where  = [];
    $params = [];

    // Users only see their own
    if ($me['role'] === 'user') {
        $where[]  = 'c.user_id = ?';
        $params[] = $me['id'];
    }
    // Agents see complaints assigned to them OR unassigned
    if ($me['role'] === 'agent') {
        $where[]  = '(c.assigned_to = ? OR c.assigned_to IS NULL)';
        $params[] = $me['id'];
    }

    if (!empty($_GET['status']))   { $where[] = 'c.status = ?';     $params[] = $_GET['status']; }
    if (!empty($_GET['priority'])) { $where[] = 'c.priority = ?';   $params[] = $_GET['priority']; }
    if (!empty($_GET['category'])) { $where[] = 'c.category_id = ?';$params[] = (int)$_GET['category']; }
    if (!empty($_GET['search'])) {
        $q = '%' . $_GET['search'] . '%';
        $where[]  = '(c.title LIKE ? OR c.ref_no LIKE ?)';
        $params[] = $q; $params[] = $q;
    }

    $sql = "SELECT c.*, cat.name AS category_name,
                   u.full_name AS user_name, u.email AS user_email,
                   a.full_name AS agent_name
            FROM complaints c
            JOIN categories cat ON cat.id = c.category_id
            JOIN users u        ON u.id  = c.user_id
            LEFT JOIN users a   ON a.id  = c.assigned_to"
         . ($where ? ' WHERE ' . implode(' AND ', $where) : '')
         . " ORDER BY c.created_at DESC";

    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    json_response(['ok' => true, 'complaints' => $stmt->fetchAll()]);
}

if ($method === 'GET' && $action === 'single') {
    $id   = (int)($_GET['id'] ?? 0);
    $stmt = db()->prepare(
        "SELECT c.*, cat.name AS category_name,
                u.full_name AS user_name, u.email AS user_email,
                a.full_name AS agent_name
         FROM complaints c
         JOIN categories cat ON cat.id = c.category_id
         JOIN users u        ON u.id  = c.user_id
         LEFT JOIN users a   ON a.id  = c.assigned_to
         WHERE c.id = ?"
    );
    $stmt->execute([$id]);
    $c = $stmt->fetch();
    if (!$c) json_response(['ok' => false, 'error' => 'Not found.'], 404);

    // Fetch activity log
    $log = db()->prepare(
        "SELECT al.*, u.full_name AS actor_name FROM activity_log al
         JOIN users u ON u.id = al.actor_id
         WHERE al.complaint_id = ? ORDER BY al.created_at ASC"
    );
    $log->execute([$id]);
    $c['activity'] = $log->fetchAll();
    json_response(['ok' => true, 'complaint' => $c]);
}

if ($method === 'POST' && $action === 'create') {
    $data = body();
    $title  = trim($data['title'] ?? '');
    $desc   = trim($data['description'] ?? '');
    $cat_id = (int)($data['category_id'] ?? 0);
    $prio   = $data['priority'] ?? 'medium';

    if (!$title || !$desc || !$cat_id) {
        json_response(['ok' => false, 'error' => 'Title, description and category are required.'], 422);
    }
    $ref = next_ref();
    $ins = db()->prepare(
        "INSERT INTO complaints (ref_no,user_id,category_id,title,description,priority)
         VALUES (?,?,?,?,?,?)"
    );
    $ins->execute([$ref, $me['id'], $cat_id, $title, $desc, $prio]);
    $new_id = (int)db()->lastInsertId();

    // Log
    $log = db()->prepare("INSERT INTO activity_log (complaint_id,actor_id,action,note) VALUES (?,?,?,?)");
    $log->execute([$new_id, $me['id'], 'created', 'Complaint submitted.']);

    json_response(['ok' => true, 'ref_no' => $ref, 'id' => $new_id], 201);
}

if ($method === 'PUT' && $action === 'update') {
    require_role('admin', 'agent');
    $id   = (int)($_GET['id'] ?? 0);
    $data = body();
    $stmt = db()->prepare("SELECT id FROM complaints WHERE id=?");
    $stmt->execute([$id]);
    if (!$stmt->fetch()) json_response(['ok' => false, 'error' => 'Not found.'], 404);

    $allowed = ['status','priority','title','description'];
    $sets = []; $params = [];
    foreach ($allowed as $f) {
        if (isset($data[$f])) { $sets[] = "$f=?"; $params[] = $data[$f]; }
    }
    if (!$sets) json_response(['ok' => false, 'error' => 'Nothing to update.'], 422);
    $params[] = $id;
    db()->prepare("UPDATE complaints SET " . implode(',', $sets) . " WHERE id=?")->execute($params);

    $log = db()->prepare("INSERT INTO activity_log (complaint_id,actor_id,action,note) VALUES (?,?,?,?)");
    $log->execute([$id, $me['id'], 'updated', 'Fields updated: ' . implode(', ', array_keys(array_intersect_key($data, array_flip($allowed))))]);

    json_response(['ok' => true]);
}

if ($method === 'PUT' && $action === 'assign') {
    require_role('admin');
    $id    = (int)($_GET['id'] ?? 0);
    $data  = body();
    $agent = (int)($data['agent_id'] ?? 0);

    // Verify agent exists
    $chk = db()->prepare("SELECT full_name FROM users WHERE id=? AND role='agent'");
    $chk->execute([$agent]);
    $ag = $chk->fetch();
    if (!$ag) json_response(['ok' => false, 'error' => 'Agent not found.'], 404);

    db()->prepare("UPDATE complaints SET assigned_to=?, status='in_progress' WHERE id=?")->execute([$agent, $id]);
    $log = db()->prepare("INSERT INTO activity_log (complaint_id,actor_id,action,note) VALUES (?,?,?,?)");
    $log->execute([$id, $me['id'], 'assigned', "Assigned to {$ag['full_name']}."]);
    json_response(['ok' => true]);
}

if ($method === 'PUT' && $action === 'feedback') {
    require_role('admin', 'agent');
    $id   = (int)($_GET['id'] ?? 0);
    $data = body();
    $fb   = trim($data['feedback'] ?? '');
    if (!$fb) json_response(['ok' => false, 'error' => 'Feedback text required.'], 422);

    // Fetch complaint + user details before updating (needed for email)
    $comp = db()->prepare(
        "SELECT c.ref_no, u.email AS user_email, u.full_name AS user_name
         FROM complaints c JOIN users u ON u.id = c.user_id WHERE c.id = ?"
    );
    $comp->execute([$id]);
    $complaint = $comp->fetch();

    db()->prepare("UPDATE complaints SET feedback=?, status='resolved' WHERE id=?")->execute([$fb, $id]);
    $log = db()->prepare("INSERT INTO activity_log (complaint_id,actor_id,action,note) VALUES (?,?,?,?)");
    $log->execute([$id, $me['id'], 'feedback_sent', $fb]);

    // Send notification email to the complaint owner
    if ($complaint) {
        send_feedback_notification_email(
            toEmail:      $complaint['user_email'],
            ref:          $complaint['ref_no'],
            date:         date('Y-m-d H:i'),
            userName:     $complaint['user_name'],
            feedbackText: $fb
        );
    }

    json_response(['ok' => true]);
}

if ($method === 'PUT' && $action === 'rate') {
    $id     = (int)($_GET['id'] ?? 0);
    $data   = body();
    $rating = (int)($data['rating'] ?? 0);
    if ($rating < 1 || $rating > 5) json_response(['ok' => false, 'error' => 'Rating must be 1-5.'], 422);

    // Only the complaint owner can rate
    $chk = db()->prepare("SELECT user_id FROM complaints WHERE id=?");
    $chk->execute([$id]);
    $c = $chk->fetch();
    if (!$c || $c['user_id'] != $me['id']) json_response(['ok' => false, 'error' => 'Forbidden.'], 403);

    db()->prepare("UPDATE complaints SET rating=? WHERE id=?")->execute([$rating, $id]);
    json_response(['ok' => true]);
}

if ($method === 'DELETE' && $action === 'delete') {
    require_role('admin');
    $id = (int)($_GET['id'] ?? 0);

    if (!$id) json_response(['ok' => false, 'error' => 'Complaint ID required.'], 400);

    // Fetch complaint details BEFORE deleting (needed for audit note)
    $chk = db()->prepare("SELECT ref_no, title FROM complaints WHERE id = ?");
    $chk->execute([$id]);
    $complaint = $chk->fetch();
    if (!$complaint) json_response(['ok' => false, 'error' => 'Complaint not found.'], 404);

    // Delete activity_log rows first to avoid FK constraint errors
    db()->prepare("DELETE FROM activity_log WHERE complaint_id = ?")->execute([$id]);

    // Now delete the complaint
    db()->prepare("DELETE FROM complaints WHERE id = ?")->execute([$id]);

    // ── Write to admin audit log ──
    audit_log(
        $me['id'],
        'complaint_deleted',
        "Deleted complaint {$complaint['ref_no']}: \"{$complaint['title']}\""
    );

    json_response(['ok' => true]);
}

// ── Helper: write to admin_audit_log ─────────────────────────
function audit_log(int $admin_id, string $action, string $note = ''): void {
    try {
        db()->prepare("
            INSERT INTO admin_audit_log (admin_id, action, note) VALUES (?, ?, ?)
        ")->execute([$admin_id, $action, $note]);
    } catch (Exception $e) {
        // Silently fail — don't break the main action if audit fails
    }
}

json_response(['ok' => false, 'error' => 'Unknown action.'], 400);
