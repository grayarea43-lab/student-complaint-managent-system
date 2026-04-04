<?php
// ── api/categories.php ───────────────────────────────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

require_once __DIR__ . '/../includes/config.php';
require_auth();

$rows = db()->query("SELECT * FROM categories ORDER BY name")->fetchAll();
json_response(['ok' => true, 'categories' => $rows]);
