<?php
// ── includes/mailer.php ──────────────────────────────────────
// Sends email via Brevo (formerly Sendinblue) API — no PHPMailer needed

define('BREVO_API_KEY',   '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');
define('BREVO_FROM_EMAIL','grayarea43@gmail.com');
define('BREVO_FROM_NAME', 'SOS CMS');

function brevo_send(string $toEmail, string $toName, string $subject, string $htmlBody): bool {
    $payload = json_encode([
        'sender'      => ['email' => BREVO_FROM_EMAIL, 'name' => BREVO_FROM_NAME],
        'to'          => [['email' => $toEmail, 'name' => $toName]],
        'subject'     => $subject,
        'htmlContent' => $htmlBody,
    ]);

    $ch = curl_init('https://api.brevo.com/v3/smtp/email');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_HTTPHEADER     => [
            'Accept: application/json',
            'Content-Type: application/json',
            'api-key: ' . BREVO_API_KEY,
        ],
    ]);
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode !== 201) {
        error_log("Brevo API error ({$httpCode}): {$response}");
        return false;
    }
    return true;
}

function send_password_reset_email(string $toEmail, string $token): bool {
    $link = 'https://soscms.free.nf/?token=' . urlencode($token);
    $html = "
        <p style='font-size:13px;color:#888;margin:0 0 4px;'>SOS CMS</p>
        <h2 style='font-size:20px;font-weight:500;margin:0 0 20px;'>Reset your password</h2>
        <p style='font-size:14px;color:#555;line-height:1.7;margin:0 0 24px;'>We received a request to reset your SOS CMS password. Click below to set a new one.</p>
        <a href='{$link}' style='display:inline-block;background:#111;color:#fff;font-size:14px;font-weight:500;padding:10px 20px;border-radius:8px;text-decoration:none;'>Reset password</a>
        <p style='font-size:12px;color:#999;margin-top:20px;line-height:1.6;'>This link expires in 1 hour. If you didn't request this, ignore this email.</p>
        <p style='font-size:12px;color:#999;'>Or copy this link into your browser:<br>{$link}</p>
        <hr style='margin-top:24px;border:none;border-top:1px solid #eee;'>
        <p style='font-size:11px;color:#bbb;'>SOS CMS &bull; Automated message, do not reply.</p>
    ";
    return brevo_send($toEmail, $toEmail, 'Reset your SOS CMS password', $html);
}

function send_feedback_notification_email(string $toEmail, string $ref, string $date, string $userName, string $feedbackText): bool {
    $html = "
        <p style='font-size:13px;color:#888;margin:0 0 4px;'>SOS CMS</p>
        <h2 style='font-size:20px;font-weight:500;margin:0 0 16px;'>New feedback received</h2>
        <p style='font-size:12px;color:#888;margin:0 0 16px;'>Reference: #{$ref} &bull; Received: {$date} &bull; From: " . htmlspecialchars($userName) . "</p>
        <div style='background:#f7f7f7;border-left:2px solid #ccc;padding:12px 16px;border-radius:0 8px 8px 0;'>
            <p style='font-size:14px;line-height:1.7;margin:0;'>" . htmlspecialchars($feedbackText) . "</p>
        </div>
        <hr style='margin-top:24px;border:none;border-top:1px solid #eee;'>
        <p style='font-size:11px;color:#bbb;'>SOS CMS &bull; Automated message, do not reply.</p>
    ";
    return brevo_send($toEmail, $userName, "New feedback — Ref #{$ref}", $html);
}
