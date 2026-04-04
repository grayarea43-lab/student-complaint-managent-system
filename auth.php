<?php
// ── api/auth.php ─────────────────────────────────────────────

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../includes/config.php';
require_once __DIR__ . '/../includes/mailer.php';

$action = $_GET['action'] ?? '';
$data   = body();

// ── POST /api/auth.php?action=login ──────────────────────────
if ($action === 'login') {
    $email    = trim($data['email'] ?? '');
    $password = $data['password'] ?? '';

    if (!$email || !$password) {
        json_response(['ok' => false, 'error' => 'Email and password are required.'], 422);
    }

    $stmt = db()->prepare("SELECT * FROM users WHERE email = ? AND is_active = 1 LIMIT 1");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        json_response(['ok' => false, 'error' => 'Invalid email or password.'], 401);
    }

    unset($user['password']);
    $_SESSION['user'] = $user;
    json_response(['ok' => true, 'user' => $user]);
}

// ── POST /api/auth.php?action=signup ─────────────────────────
if ($action === 'signup') {
    $name  = trim($data['full_name'] ?? '');
    $email = trim($data['email'] ?? '');
    $pass  = $data['password'] ?? '';
    $dept  = trim($data['department'] ?? 'Public');
    $phone = trim($data['phone'] ?? '');

    if (!$name || !$email || !$pass) {
        json_response(['ok' => false, 'error' => 'Name, email and password are required.'], 422);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_response(['ok' => false, 'error' => 'Invalid email address.'], 422);
    }
    if (strlen($pass) < 6) {
        json_response(['ok' => false, 'error' => 'Password must be at least 6 characters.'], 422);
    }

    $chk = db()->prepare("SELECT id FROM users WHERE email = ?");
    $chk->execute([$email]);
    if ($chk->fetch()) {
        json_response(['ok' => false, 'error' => 'Email is already registered.'], 409);
    }

    $hash = password_hash($pass, PASSWORD_BCRYPT, ['cost' => 12]);
    $av   = initials($name);

    $ins = db()->prepare(
        "INSERT INTO users (full_name,email,password,role,department,phone,avatar)
         VALUES (?,?,?,'user',?,?,?)"
    );
    $ins->execute([$name, $email, $hash, $dept, $phone, $av]);
    $id = (int)db()->lastInsertId();

    $user = db()->prepare("SELECT id,full_name,email,role,department,phone,avatar,created_at FROM users WHERE id=?");
    $user->execute([$id]);
    $u = $user->fetch();
    $_SESSION['user'] = $u;
    json_response(['ok' => true, 'user' => $u], 201);
}

// ── POST /api/auth.php?action=logout ─────────────────────────
if ($action === 'logout') {
    session_destroy();
    json_response(['ok' => true]);
}

// ── GET /api/auth.php?action=me ──────────────────────────────
if ($action === 'me') {
    $user = require_auth();
    json_response(['ok' => true, 'user' => $user]);
}

// ── POST /api/auth.php?action=change-password ────────────────
if ($action === 'change-password') {
    $user        = require_auth();
    $current     = $data['current_password'] ?? '';
    $newPass     = $data['new_password']     ?? '';
    $confirm     = $data['confirm_password'] ?? '';

    if (!$current || !$newPass || !$confirm) {
        json_response(['ok' => false, 'error' => 'All fields are required.'], 422);
    }
    if (strlen($newPass) < 6) {
        json_response(['ok' => false, 'error' => 'New password must be at least 6 characters.'], 422);
    }
    if ($newPass !== $confirm) {
        json_response(['ok' => false, 'error' => 'New passwords do not match.'], 422);
    }

    // Fetch full user record to verify current password
    $stmt = db()->prepare("SELECT password FROM users WHERE id = ?");
    $stmt->execute([$user['id']]);
    $row = $stmt->fetch();

    if (!$row || !password_verify($current, $row['password'])) {
        json_response(['ok' => false, 'error' => 'Current password is incorrect.'], 401);
    }

    if (password_verify($newPass, $row['password'])) {
        json_response(['ok' => false, 'error' => 'New password must be different from your current password.'], 422);
    }

    $hash = password_hash($newPass, PASSWORD_BCRYPT, ['cost' => 12]);
    db()->prepare("UPDATE users SET password = ? WHERE id = ?")->execute([$hash, $user['id']]);

    json_response(['ok' => true, 'message' => 'Password changed successfully.']);
}

// ── POST /api/auth.php?action=update-profile ─────────────────
if ($action === 'update-profile') {
    $user      = require_auth();
    $full_name = trim($data['full_name'] ?? '');
    $phone     = trim($data['phone']     ?? '');

    if (!$full_name) json_response(['ok' => false, 'error' => 'Full name is required.'], 422);

    $avatar = initials($full_name);
    db()->prepare("UPDATE users SET full_name=?, phone=?, avatar=? WHERE id=?")
        ->execute([$full_name, $phone, $avatar, $user['id']]);

    // Refresh session
    $stmt = db()->prepare("SELECT id,full_name,email,role,department,phone,avatar,created_at FROM users WHERE id=?");
    $stmt->execute([$user['id']]);
    $updated = $stmt->fetch();
    $_SESSION['user'] = $updated;

    json_response(['ok' => true, 'user' => $updated]);
}

// ── POST /api/auth.php?action=update-profile ─────────────────
if ($action === 'update-profile') {
    $user      = require_auth();
    $full_name = trim($data['full_name'] ?? '');
    $phone     = trim($data['phone']     ?? '');

    if (!$full_name) {
        json_response(['ok' => false, 'error' => 'Full name is required.'], 422);
    }

    $avatar = initials($full_name);
    db()->prepare("UPDATE users SET full_name = ?, phone = ?, avatar = ? WHERE id = ?")
        ->execute([$full_name, $phone, $avatar, $user['id']]);

    // Update session
    $_SESSION['user']['full_name'] = $full_name;
    $_SESSION['user']['phone']     = $phone;
    $_SESSION['user']['avatar']    = $avatar;

    json_response(['ok' => true, 'user' => $_SESSION['user']]);
}


if ($action === 'forgot-password') {
    $email = trim($data['email'] ?? '');
    if (!$email) json_response(['ok' => false, 'error' => 'Email is required.'], 422);

    $stmt = db()->prepare("SELECT id FROM users WHERE email = ? AND is_active = 1 LIMIT 1");
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    // Always respond OK — don't reveal whether the email exists
    if ($user) {
        $token   = bin2hex(random_bytes(32));
        $expires = date('Y-m-d H:i:s', strtotime('+1 hour'));

        db()->prepare(
            "INSERT INTO password_resets (user_id, token, expires_at)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE token = VALUES(token), expires_at = VALUES(expires_at)"
        )->execute([$user['id'], $token, $expires]);

        send_password_reset_email($email, $token);
    }

    json_response(['ok' => true, 'message' => 'If that email exists, a reset link has been sent.']);
}

// ── POST /api/auth.php?action=reset-password ──────────────────
if ($action === 'reset-password') {
    $token   = trim($data['token']    ?? '');
    $newPass = trim($data['password'] ?? '');

    if (!$token || !$newPass) json_response(['ok' => false, 'error' => 'Token and password are required.'], 422);
    if (strlen($newPass) < 6) json_response(['ok' => false, 'error' => 'Password must be at least 6 characters.'], 422);

    $stmt = db()->prepare(
        "SELECT user_id FROM password_resets WHERE token = ? AND expires_at > NOW() LIMIT 1"
    );
    $stmt->execute([$token]);
    $row = $stmt->fetch();

    if (!$row) json_response(['ok' => false, 'error' => 'Reset link is invalid or has expired.'], 400);

    $hash = password_hash($newPass, PASSWORD_BCRYPT, ['cost' => 12]);
    db()->prepare("UPDATE users SET password = ? WHERE id = ?")->execute([$hash, $row['user_id']]);
    db()->prepare("DELETE FROM password_resets WHERE user_id = ?")->execute([$row['user_id']]);

    json_response(['ok' => true, 'message' => 'Password reset successfully. You can now log in.']);
}

json_response(['ok' => false, 'error' => 'Unknown action.'], 400);
