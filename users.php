<?php
// api/users.php
require_once __DIR__ . '/../includes/config.php';

$action = $_GET['action'] ?? '';

switch ($action) {

  // ── List all users (admin only) ──────────────────────────
  case 'list':
    require_role('admin');
    $search = trim($_GET['search'] ?? '');
    if ($search) {
      $like = "%{$search}%";
      $stmt = db()->prepare("
        SELECT id, full_name, email, role, department, phone, avatar, is_active, created_at
        FROM users
        WHERE (full_name LIKE ? OR email LIKE ? OR department LIKE ? OR role LIKE ?)
        ORDER BY created_at DESC
      ");
      $stmt->execute([$like, $like, $like, $like]);
    } else {
      $stmt = db()->query("
        SELECT id, full_name, email, role, department, phone, avatar, is_active, created_at
        FROM users ORDER BY created_at DESC
      ");
    }
    json_response(['ok' => true, 'users' => $stmt->fetchAll()]);
    break;

  // ── List agents (for assignment dropdown) ────────────────
  case 'agents':
    require_auth();
    $stmt = db()->query("
      SELECT id, full_name, email, department
      FROM users
      WHERE role IN ('agent','admin') AND is_active = 1
      ORDER BY full_name ASC
    ");
    json_response(['ok' => true, 'agents' => $stmt->fetchAll()]);
    break;

  // ── Dashboard stats ───────────────────────────────────────
  case 'stats':
    $user = require_auth();
    $uid  = $user['id'];
    $role = $user['role'];

    if ($role === 'user') {
      $stmt = db()->prepare("
        SELECT COUNT(*) AS total,
          SUM(status='open') AS open,
          SUM(status='in_progress') AS in_progress,
          SUM(status='resolved') AS resolved,
          SUM(status='closed') AS closed
        FROM complaints WHERE user_id = ?
      ");
      $stmt->execute([$uid]);

    } elseif ($role === 'agent') {
      $stmt = db()->prepare("
        SELECT COUNT(*) AS total,
          SUM(status='open') AS open,
          SUM(status='in_progress') AS in_progress,
          SUM(status='resolved') AS resolved,
          SUM(status='closed') AS closed
        FROM complaints
        WHERE assigned_to = ? OR assigned_to IS NULL
      ");
      $stmt->execute([$uid]);

    } else {
      $stmt = db()->query("
        SELECT COUNT(*) AS total,
          SUM(status='open') AS open,
          SUM(status='in_progress') AS in_progress,
          SUM(status='resolved') AS resolved,
          SUM(status='closed') AS closed
        FROM complaints
      ");
    }

    $stats = $stmt->fetch();

    if ($role === 'admin') {
      $stats['total_users']  = (int) db()->query("SELECT COUNT(*) FROM users WHERE is_active = 1")->fetchColumn();
      $stats['total_agents'] = (int) db()->query("SELECT COUNT(*) FROM users WHERE role IN ('agent','admin') AND is_active = 1")->fetchColumn();
    }

    json_response(['ok' => true] + (array) $stats);
    break;

  // ── Create staff account (admin only) ────────────────────
  case 'create':
    $admin = require_role('admin');
    $data  = body();

    $full_name  = trim($data['full_name']  ?? '');
    $email      = trim($data['email']      ?? '');
    $password   = trim($data['password']   ?? 'Staff@1234');
    $role       = trim($data['role']       ?? 'agent');
    $department = trim($data['department'] ?? '');
    $phone      = trim($data['phone']      ?? '');

    if (!$full_name || !$email)
      json_response(['ok' => false, 'error' => 'Full name and email required.'], 422);

    if (!in_array($role, ['agent', 'admin']))
      json_response(['ok' => false, 'error' => 'Invalid role.'], 422);

    $check = db()->prepare("SELECT id FROM users WHERE email = ?");
    $check->execute([$email]);
    if ($check->fetch())
      json_response(['ok' => false, 'error' => 'Email already registered.'], 409);

    $hash   = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    $avatar = initials($full_name);

    $stmt = db()->prepare("
      INSERT INTO users (full_name, email, password, role, department, phone, avatar, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    ");
    $stmt->execute([$full_name, $email, $hash, $role, $department, $phone, $avatar]);
    $new_id = (int)db()->lastInsertId();

    // ── Audit log ──
    audit_log($admin['id'], 'user_created', "Created {$role} account for {$full_name} ({$email})");

    json_response(['ok' => true, 'message' => 'Staff account created.', 'id' => $new_id]);
    break;

  // ── Update user (admin only) ──────────────────────────────
  case 'update':
    $admin = require_role('admin');
    $id    = (int)($_GET['id'] ?? 0);
    $data  = body();

    if (!$id)
      json_response(['ok' => false, 'error' => 'User ID required.'], 400);

    // Fetch current state for audit note
    $before = db()->prepare("SELECT full_name, is_active FROM users WHERE id = ?");
    $before->execute([$id]);
    $prev = $before->fetch();

    $fields = []; $values = [];
    if (isset($data['full_name']))  { $fields[] = 'full_name = ?';  $values[] = trim($data['full_name']); }
    if (isset($data['department'])) { $fields[] = 'department = ?'; $values[] = trim($data['department']); }
    if (isset($data['phone']))      { $fields[] = 'phone = ?';      $values[] = trim($data['phone']); }
    if (isset($data['is_active']))  { $fields[] = 'is_active = ?';  $values[] = (int)$data['is_active']; }
    if (isset($data['role']))       { $fields[] = 'role = ?';       $values[] = $data['role']; }

    if (empty($fields))
      json_response(['ok' => false, 'error' => 'Nothing to update.'], 400);

    $values[] = $id;
    db()->prepare("UPDATE users SET " . implode(', ', $fields) . " WHERE id = ?")->execute($values);

    // ── Audit log for activate/deactivate ──
    if (isset($data['is_active']) && $prev) {
      $action_label = (int)$data['is_active'] === 1 ? 'user_activated' : 'user_deactivated';
      $verb         = (int)$data['is_active'] === 1 ? 'Activated'      : 'Deactivated';
      audit_log($admin['id'], $action_label, "{$verb} user account: {$prev['full_name']}");
    }

    json_response(['ok' => true, 'message' => 'User updated.']);
    break;

  // ── Delete user (admin only) ──────────────────────────────
  case 'delete':
    $admin = require_role('admin');
    $id    = (int)($_GET['id'] ?? 0);

    if (!$id)
      json_response(['ok' => false, 'error' => 'User ID required.'], 400);

    if ($id === (int)$admin['id'])
      json_response(['ok' => false, 'error' => 'Cannot delete your own account.'], 403);

    $check = db()->prepare("SELECT id, full_name, email, role FROM users WHERE id = ?");
    $check->execute([$id]);
    $target = $check->fetch();
    if (!$target)
      json_response(['ok' => false, 'error' => 'User not found.'], 404);

    // Delete in correct order to respect FK constraints
    db()->prepare("DELETE al FROM activity_log al INNER JOIN complaints c ON al.complaint_id = c.id WHERE c.user_id = ?")->execute([$id]);
    db()->prepare("UPDATE complaints SET assigned_to = NULL, status = 'open' WHERE assigned_to = ?")->execute([$id]);
    db()->prepare("DELETE FROM complaints WHERE user_id = ?")->execute([$id]);
    db()->prepare("DELETE FROM activity_log WHERE actor_id = ?")->execute([$id]);
    db()->prepare("DELETE FROM users WHERE id = ?")->execute([$id]);

    // ── Audit log ──
    audit_log($admin['id'], 'user_deleted', "Permanently deleted {$target['role']} account: {$target['full_name']} ({$target['email']})");

    json_response(['ok' => true, 'message' => 'User deleted successfully.']);
    break;

  // ── Write audit entry (admin only — called from frontend) ────
  case 'write-audit':
    $admin = require_role('admin');
    $data  = body();
    $action_name = trim($data['action'] ?? '');
    $note        = trim($data['note']   ?? '');
    if (!$action_name)
      json_response(['ok' => false, 'error' => 'Action required.'], 422);
    audit_log($admin['id'], $action_name, $note);
    json_response(['ok' => true]);
    break;

  // ── Audit log (admin only) ────────────────────────────────
  case 'audit-log':
    require_role('admin');
    $limit = min((int)($_GET['limit'] ?? 50), 200);
    $stmt  = db()->prepare("
      SELECT a.id, a.action, a.note, a.created_at,
             u.full_name AS admin_name, u.avatar AS admin_avatar, u.role AS admin_role
      FROM admin_audit_log a
      LEFT JOIN users u ON a.admin_id = u.id
      ORDER BY a.created_at DESC
      LIMIT ?
    ");
    $stmt->execute([$limit]);
    json_response(['ok' => true, 'logs' => $stmt->fetchAll()]);
    break;

  default:
    json_response(['ok' => false, 'error' => 'Unknown action.'], 400);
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
