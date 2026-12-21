<?php
// PHP 8+, OpenSSL. Only the administrator's unlocked signing key can commit.
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__.'/owner.php';
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
if (($_SERVER['HTTP_ORIGIN'] ?? '') === 'https://localhost') {
    header('Access-Control-Allow-Origin: https://localhost');
    header('Access-Control-Allow-Headers: Content-Type, X-Signature, X-Revision');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
}
function fail(int $status): never {
    http_response_code($status);
    echo '{"ok":false}';
    exit;
}
$dir = __DIR__ . '/published';
$file = "$dir/content.json";
// The upgrade package excludes live data. Keep an additional copy outside public_html.
$archive=dirname(__DIR__).'/.kovil-'.hash('sha256',__DIR__).'/gallery';
if(!is_dir($archive)) @mkdir($archive,0700,true);
function preserveMedia(string $text):void{
 global $archive,$dir;
 if(!is_dir($archive))return;
 preg_match_all('~/published/([a-f0-9]{64}\.(?:jpg|png|webp|gif))~',str_replace('\\/','/',$text),$matches);
 foreach(array_unique($matches[1]) as $name){
  $live="$dir/$name";$copy="$archive/$name";
  if(is_file($live)&&!is_file($copy))storeFile($copy,file_get_contents($live));
  elseif(!is_file($live)&&is_file($copy))storeFile($live,file_get_contents($copy));
 }
}
function currentContent(): string {
    global $file,$archive,$dir;
    if(!is_file($file)&&is_file("$archive/content.json")){
      if(!is_dir($dir))@mkdir($dir,0755);
      $restore=file_get_contents("$archive/content.json");
      preserveMedia($restore);
      if(!is_file($file))storeFile($file,$restore);
    }
    $text = file_get_contents(is_file($file) ? $file : __DIR__.'/content.json');
    if ($text === false) fail(500);
    if(is_file($file)&&is_dir($archive)&&!isset($_GET['since'])){
      preserveMedia($text);
      if(!is_file("$archive/content.json")) storeFile("$archive/content.json",$text);
    }
    return $text;
}
$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') { http_response_code(204); exit; }
if ($method === 'GET') {
    $text = currentContent();
    $revision = hash('sha256', $text);
    if (($_GET['since'] ?? '') === $revision) { http_response_code(204); exit; }
    echo '{"revision":"'.$revision.'","content":'.$text.'}';
    exit;
}
if ($method !== 'POST') fail(405);
$action = $_GET['action'] ?? '';
$base = $_SERVER['HTTP_X_REVISION'] ?? '';
$signature = base64_decode($_SERVER['HTTP_X_SIGNATURE'] ?? '', true);
if (!in_array($action, ['image','save'], true) || !preg_match('/^[a-f0-9]{64}$/D',$base) || !$signature) fail(403);
$max = 5 * 1024 * 1024;
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > $max) fail(413);
$body = file_get_contents('php://input', false, null, 0, $max + 1);
if (!$body || strlen($body)>$max) fail(413);
$digest = hash('sha256', $body);
$owner = ownerDirectory();
$key = file_get_contents(($owner ?? __DIR__.'/roles').'/admin.pem');
if (!$key || openssl_verify("kovil-v1:$action:$base:$digest", $signature, $key, OPENSSL_ALGO_SHA256)!==1) fail(403);
if (!is_dir($dir) && !mkdir($dir,0755) && !is_dir($dir)) fail(500);
$lock = fopen("$dir/.lock","c");
if (!$lock || !flock($lock, LOCK_EX)) fail(500);
clearstatcache();
if (!hash_equals(hash('sha256',currentContent()),$base)) fail(409);
function storeFile(string $path,string $bytes): void {
    $tmp = tempnam(dirname($path),'.save-');
    if (!$tmp || file_put_contents($tmp,$bytes)!==strlen($bytes) || !chmod($tmp,0644) || !rename($tmp,$path)) {
        if ($tmp) @unlink($tmp);
        fail(500);
    }
}
if ($action==='image') {
    $info = @getimagesizefromstring($body);
    $ext = [IMAGETYPE_JPEG=>'jpg',IMAGETYPE_PNG=>'png',IMAGETYPE_WEBP=>'webp',IMAGETYPE_GIF=>'gif'][$info[2]??0]??null;
    if (!$ext || $info[0]*$info[1]>60000000) fail(422);
    $name = "$digest.$ext";
    if (!is_file("$dir/$name")) storeFile("$dir/$name",$body);
    echo json_encode(['path'=>"/published/$name"]);
    exit;
}
function strings($list,int $max=50000): void {
    if (!is_array($list)||!array_is_list($list)) fail(422);
    foreach ($list as $v) if (!is_string($v)||strlen($v)>$max) fail(422);
}
function pictures($list): void {
    strings($list,100);
    foreach($list as $path) {
        if (!preg_match('~^/published/[a-f0-9]{64}\.(jpg|webp|png|gif)$~D',$path) || !is_file(__DIR__.$path)) fail(422);
    }
}
$d=json_decode($body,true,12);
if (!is_array($d)) fail(422);
$out=[];
foreach(['homeTitle','homeLocation','notice','special','history','pooja','festivals','contact','donations','deities'] as $field){
    strings($d[$field]??null);
    if(count($d[$field])!==2) fail(422);
    $out[$field]=$d[$field];
}
foreach(['headers','gallery'] as $field){
    pictures($d[$field]??null);
    $out[$field]=$d[$field];
}
foreach(['galleryTa','galleryEn'] as $field){
    strings($d[$field]??null,500);
    if(count($d[$field])!==count($out['gallery'])) fail(422);
    $out[$field]=$d[$field];
}
$out['pageImages']=[];
foreach(['history','pooja','festivals','contact','donations','deities','announcements','special','guide0','guide1','guide2','guide3','guide4','guide5'] as $page){
    $images=$d['pageImages'][$page]??[];
    pictures($images);
    $out['pageImages'][$page]=$images;
}
$out['events']=[];
if(!is_array($d['events']??null))fail(422);
foreach($d['events'] as $e){
    if(!is_array($e)||!in_array($e['kind']??'', ['notice','special','festival'],true))fail(422);
    $event=['kind'=>$e['kind']];
    foreach(['start','end','ta','en'] as $field){
        if(!is_string($e[$field]??null)||trim($e[$field])==='')fail(422);
        $event[$field]=$e[$field];
    }
    foreach(['start','end'] as $f) if(!preg_match('/^\d{4}-\d\d-\d\d$/D',$event[$f])||date('Y-m-d',strtotime($event[$f])?:0)!==$event[$f])fail(422);
    if($event['end']<$event['start'])fail(422);
    $out['events'][]=$event;
}
// A fresh generation prevents replay even after restoring previous text.
$out['generation']=bin2hex(random_bytes(16));
$json=json_encode($out,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
if(is_dir($archive)){
 preserveMedia($json);
 storeFile("$archive/previous.json",currentContent());
 storeFile("$archive/content.json",$json);
}
storeFile($file,$json);
echo json_encode(['ok'=>true,'revision'=>hash('sha256',$json)]);
