<?php
// ADD THESE TWO LINES AT THE TOP
ini_set('display_errors', 0);
error_reporting(E_ALL);
// ── includes/config.php ──────────────────────────────────────
// Edit these values to match your MySQL server credentials.
define('DB_HOST', 'sql203.infinityfree.com');
define('DB_USER', 'if0_41408686');
define('DB_PASS', '3DucAt10Nal');          // ← paste your vPanel/InfinityFree password here
define('DB_NAME', 'if0_41408686_sos_cms');
define('DB_PORT', 3306);
define('DB_CHARSET', 'utf8mb4');
 
define('APP_NAME',    'SOS CMS');
define('APP_VERSION', '1.0.0');
define('BASE_URL',    'https://soscms.free.nf');
 
// Session lifetime 8 hours
ini_set('session.gc_maxlifetime', 28800);
session_set_cookie_params(28800);
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

// ── PDO singleton ────────────────────────────────────────────
function db(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            DB_HOST, DB_PORT, DB_NAME, DB_CHARSET
        );
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    }
    return $pdo;
}

// ── Helpers ──────────────────────────────────────────────────
function json_response(array $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

function require_auth(): array {
    if (empty($_SESSION['user'])) {
        json_response(['ok' => false, 'error' => 'Unauthenticated'], 401);
    }
    return $_SESSION['user'];
}

function require_role(string ...$roles): array {
    $user = require_auth();
    if (!in_array($user['role'], $roles, true)) {
        json_response(['ok' => false, 'error' => 'Forbidden'], 403);
    }
    return $user;
}

function body(): array {
    $raw = file_get_contents('php://input');
    return $raw ? (json_decode($raw, true) ?? []) : [];
}

function next_ref(): string {
    $row = db()->query("SELECT MAX(CAST(SUBSTRING(ref_no,5) AS UNSIGNED)) AS mx FROM complaints")->fetch();
    $n   = ($row['mx'] ?? 0) + 1;
    return 'CMP-' . str_pad($n, 4, '0', STR_PAD_LEFT);
}

function initials(string $name): string {
    $parts = preg_split('/\s+/', trim($name));
    $i = '';
    foreach ($parts as $p) $i .= strtoupper(substr($p, 0, 1));
    return substr($i, 0, 2);
}
