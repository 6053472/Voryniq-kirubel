<?php
// Contact / project-request endpoint for the website (contact page and the footer "Schrijf ons" form).
// Same protections as support-handler.php: session token, origin check, honeypot, field limits,
// duplicate suppression and a 30-second rate limit. Delivery goes through the Power Automate flow
// configured outside the web root: contact-flow.php if present, otherwise support-flow.php.
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function respond($code, $data) { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }

$domain = 'voryniq.com';
$company = 'VORYNIQ';

session_name('contact_session');
session_set_cookie_params(['httponly' => true, 'secure' => true, 'samesite' => 'Lax', 'path' => '/']);
session_start();
if (empty($_SESSION['contact_token'])) $_SESSION['contact_token'] = bin2hex(random_bytes(32));

if ($_SERVER['REQUEST_METHOD'] === 'GET') respond(200, ['token' => $_SESSION['contact_token']]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(405, ['ok' => false]);

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin, ['https://' . $domain, 'https://www.' . $domain], true)) respond(403, ['ok' => false]);

$token = $_POST['token'] ?? '';
if (!is_string($token) || !hash_equals($_SESSION['contact_token'], $token)) respond(403, ['ok' => false]);

// Honeypot: real visitors never see or fill this field.
if (!empty($_POST['website'])) respond(422, ['ok' => false]);

$limits = ['name' => 160, 'company' => 160, 'email' => 160, 'phone' => 60, 'topic' => 80, 'budget' => 60, 'message' => 2000, 'page' => 200];
$data = [];
foreach ($limits as $key => $limit) {
    $value = $_POST[$key] ?? '';
    if (!is_string($value)) respond(422, ['ok' => false]);
    $value = trim($value);
    $length = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value) / 2;
    if ($length > $limit || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $value)) respond(422, ['ok' => false]);
    if ($key !== 'message') $value = preg_replace('/[\r\n]+/', ' ', $value);
    $data[$key] = $value;
}
foreach (['name', 'email', 'message'] as $key) if ($data[$key] === '') respond(422, ['ok' => false, 'field' => $key]);
if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) respond(422, ['ok' => false, 'field' => 'email']);

$fingerprint = hash('sha256', json_encode($data));
if (isset($_SESSION['contact_sent'][$fingerprint])) respond(200, ['ok' => true, 'reference' => $_SESSION['contact_sent'][$fingerprint]]);
if (isset($_SESSION['contact_last']) && time() - $_SESSION['contact_last'] < 30) respond(429, ['ok' => false]);

$ref = 'CON-' . gmdate('Ymd-His') . '-' . strtoupper(bin2hex(random_bytes(3)));
$labels = ['name' => 'Naam', 'company' => 'Organisatie', 'email' => 'E-mailadres', 'phone' => 'Telefoon', 'topic' => 'Onderwerp', 'budget' => 'Indicatief budget', 'message' => 'Bericht', 'page' => 'Verstuurd vanaf'];
$body = 'CONTACTAANVRAAG — ' . $company . "\r\nReferentie: " . $ref . "\r\nDatum (UTC): " . gmdate('c') . "\r\n\r\n";
foreach ($labels as $key => $label) $body .= $label . ': ' . ($data[$key] !== '' ? $data[$key] : 'Niet opgegeven') . "\r\n\r\n";
$subject = '[Contact | ' . $company . '] ' . ($data['topic'] !== '' ? $data['topic'] . ' · ' : '') . $data['name'] . ($data['company'] !== '' ? ' (' . $data['company'] . ')' : '');

$sent = false;
try {
    $configFile = is_file(dirname(__DIR__) . '/contact-flow.php') ? dirname(__DIR__) . '/contact-flow.php' : dirname(__DIR__) . '/support-flow.php';
    if (!is_file($configFile)) throw new RuntimeException('Flow configuration missing');
    $config = require $configFile;
    $url = $config['url'] ?? '';
    $parts = parse_url($url);
    $host = $parts['host'] ?? '';
    if (($parts['scheme'] ?? '') !== 'https' || !preg_match('/\.(api\.powerplatform\.com|logic\.azure\.com)$/i', $host)) throw new RuntimeException('Invalid flow endpoint');
    $payload = json_encode([
        'type' => 'message',
        'attachments' => [['contentType' => 'application/vnd.microsoft.card.adaptive', 'content' => ['type' => 'AdaptiveCard', 'version' => '1.2', 'body' => [['type' => 'TextBlock', 'text' => 'Website contact']]]]],
        'domain' => $domain,
        'subject' => $subject,
        'body' => nl2br(htmlspecialchars($body, ENT_QUOTES, 'UTF-8')),
        'replyTo' => $data['email'],
        'reference' => $ref,
    ], JSON_UNESCAPED_UNICODE);
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $payload, CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => 30, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2, CURLOPT_FOLLOWLOCATION => false]);
    curl_exec($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    $sent = $status === 202;
} catch (Throwable $e) {
    error_log('Contact flow failed: ' . $ref);
}

if (!$sent) { error_log('Contact delivery failed: ' . $ref); respond(503, ['ok' => false]); }
$_SESSION['contact_last'] = time();
$_SESSION['contact_sent'][$fingerprint] = $ref;
if (count($_SESSION['contact_sent']) > 20) array_shift($_SESSION['contact_sent']);
respond(200, ['ok' => true, 'reference' => $ref]);
