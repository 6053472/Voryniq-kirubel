<?php
// Dedicated support endpoint. Recipient is fixed server-side.
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
function respond($code, $data) { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
$domain = 'voryniq.com';
$company = 'VORYNIQ';
session_name('support_session');
session_set_cookie_params(['httponly'=>true,'secure'=>true,'samesite'=>'Lax','path'=>'/']);
session_start();
if (empty($_SESSION['support_token'])) $_SESSION['support_token'] = bin2hex(random_bytes(32));
if ($_SERVER['REQUEST_METHOD'] === 'GET') respond(200, ['token'=>$_SESSION['support_token']]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') respond(405, ['ok'=>false]);
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin, ['https://'.$domain,'https://www.'.$domain], true)) respond(403, ['ok'=>false]);
$token = $_POST['token'] ?? '';
if (!is_string($token) || !hash_equals($_SESSION['support_token'], $token)) respond(403, ['ok'=>false]);
if (!empty($_POST['website_url'])) respond(422, ['ok'=>false]);
$data = [];
$limits = ['name'=>160,'company'=>160,'email'=>160,'phone'=>160,'category'=>160,'impact'=>160,'subject'=>140,'system'=>180,'description'=>1400];
foreach ($limits as $key=>$limit) {
 $value = $_POST[$key] ?? ''; if (!is_string($value)) respond(422,['ok'=>false]);
 $value = trim($value); if (strlen($value)>$limit*4 || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $value)) respond(422,['ok'=>false]);
 if ($key !== 'description') $value = preg_replace('/[\r\n]+/', ' ', $value);
 $data[$key] = $value;
}
foreach (['name','company','email','category','impact','subject','description'] as $key) if ($data[$key]==='') respond(422,['ok'=>false]);
if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) respond(422,['ok'=>false]);
$fingerprint = hash('sha256', json_encode($data));
if (isset($_SESSION['support_sent'][$fingerprint])) respond(200,['ok'=>true,'reference'=>$_SESSION['support_sent'][$fingerprint]]);
if (isset($_SESSION['support_last']) && time()-$_SESSION['support_last']<30) respond(429,['ok'=>false]);
$ref = 'SUP-'.gmdate('Ymd-His').'-'.strtoupper(bin2hex(random_bytes(3)));
$recipient = 'helpdesk@'.$domain;
$sender = 'info@'.$domain;
$labels = ['name'=>'Naam','company'=>'Organisatie','email'=>'E-mailadres','phone'=>'Telefoon','category'=>'Categorie','impact'=>'Impact','subject'=>'Onderwerp','system'=>'Applicatie / omgeving','description'=>'Omschrijving'];
$body = "SUPPORT — ".$company."\r\nReferentie: ".$ref."\r\nDatum (UTC): ".gmdate('c')."\r\n\r\n";
foreach ($labels as $key=>$label) $body .= $label.": ".($data[$key]!==''?$data[$key]:'Niet opgegeven')."\r\n\r\n";
$body .= 'Website: https://'.$domain.'/support.html';
$subject = '[Support | '.$company.'] '.$data['subject'];
$headers = 'MIME-Version: 1.0'."\r\n".'Content-Type: text/plain; charset=UTF-8'."\r\n".'Content-Transfer-Encoding: base64'."\r\n".'From: Website Support <'.$sender.'>'."\r\n".'Reply-To: '.$data['email']."\r\n".'X-Support-Reference: '.$ref;
$sent=false;
try {
 $config=require dirname(__DIR__).'/support-flow.php';
 $url=$config['url']??'';
 $parts=parse_url($url); $host=$parts['host']??'';
 if (($parts['scheme']??'')!=='https' || !preg_match('/\.(api\.powerplatform\.com|logic\.azure\.com)$/i',$host)) throw new RuntimeException('Invalid flow endpoint');
 $payload=json_encode(['type'=>'message','attachments'=>[['contentType'=>'application/vnd.microsoft.card.adaptive','content'=>['type'=>'AdaptiveCard','version'=>'1.2','body'=>[['type'=>'TextBlock','text'=>'Website support']]]]],'domain'=>$domain,'subject'=>$subject,'body'=>nl2br(htmlspecialchars($body,ENT_QUOTES,'UTF-8')),'replyTo'=>$data['email'],'reference'=>$ref],JSON_UNESCAPED_UNICODE);
 $ch=curl_init($url);
 curl_setopt_array($ch,[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>$payload,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>30,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_FOLLOWLOCATION=>false]);
 $response=curl_exec($ch); $status=curl_getinfo($ch,CURLINFO_HTTP_CODE); curl_close($ch);
 $answer=is_string($response)?json_decode($response,true):null;
 $sent=$status===202;
} catch (Throwable $e) { error_log('Support flow failed: '.$ref); }

if (!$sent) { error_log('Support mail failed: '.$ref); respond(503,['ok'=>false]); }
$_SESSION['support_last']=time();
$_SESSION['support_sent'][$fingerprint]=$ref;
if(count($_SESSION['support_sent'])>20) array_shift($_SESSION['support_sent']);
respond(200,['ok'=>true,'reference'=>$ref]);
