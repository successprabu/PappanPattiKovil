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
// Keep original bytes and the published manifest together, outside release trees.
// Hostinger may resolve "current" to a different numbered build on every request.
function mediaDirectory(): ?string {
    $base = getenv('KOVIL_DATA_DIR');
    if (!$base) {
        if (preg_match('~^(.+?/domains/[^/]+)/(?:hbuilds|public_html|nodejs)(?:/|$)~',__DIR__,$m)
            || preg_match('~^(.+?)/(?:hbuilds|public_html)(?:/|$)~',__DIR__,$m)) {
            $base=$m[1].'/kovil-data';
        } else {
            $base=dirname(__DIR__).'/kovil-data';
        }
    }
    if (!str_starts_with($base,'/') || preg_match('~/(?:hbuilds|public_html|\.\.)(?:/|$)~',$base)) return null;
    $path=rtrim($base,'/').'/media';
    if (!is_dir($path) && !@mkdir($path,0700,true) && !is_dir($path)) return null;
    $path=realpath($path);
    $root=realpath($_SERVER['DOCUMENT_ROOT']??__DIR__);
    if (!$root || !$path || str_starts_with($path.'/',rtrim($root,'/').'/')
        || str_starts_with($path.'/',__DIR__.'/') || preg_match('~/(?:hbuilds|public_html)(?:/|$)~',$path)) return null;
    return $path;
}
function photoNames(string $json): array {
    preg_match_all('~/published/([a-f0-9]{64}\.(?:jpg|png|webp|gif))~',str_replace('\\/','/',$json),$matches);
    return array_unique($matches[1]);
}
function importPublished(string $target,array $sources): void {
    if (is_file("$target/content.json")) return;
    foreach ($sources as $source) {
        if (!is_file("$source/content.json")) continue;
        $json=file_get_contents("$source/content.json");
        if (!$json || !is_array(json_decode($json,true))) fail(503);
        foreach (photoNames($json) as $name) {
            foreach (array_merge([$target],$sources) as $from) {
                if (!is_file("$from/$name") || hash_file('sha256',"$from/$name")!==substr($name,0,64)) continue;
                if ($from!==$target) storeFile("$target/$name",file_get_contents("$from/$name"));
                continue 2;
            }
            // Don't promote an incomplete copy over a recoverable earlier publication.
            fail(503);
        }
        storeFile("$target/content.json",$json);
        break;
    }
}
function currentContent(): string {
    global $file;
    $text=file_get_contents(is_file($file)?$file:__DIR__.'/content.json');
    if (!$text || !is_array(json_decode($text,true))) fail(503);
    return $text;
}
// Older apps still request /published/ paths. This mirror is expendable.
function mirrorPublished(string $json): void {
    global $dir,$mirror;
    if ($dir===$mirror || (!is_dir($mirror) && !@mkdir($mirror,0755) && !is_dir($mirror))) return;
    foreach(photoNames($json) as $name) {
        if(!is_file("$mirror/$name") && is_file("$dir/$name")) @copy("$dir/$name","$mirror/$name");
    }
    if (!is_file("$mirror/content.json") || hash_file('sha256',"$mirror/content.json")!==hash('sha256',$json)) {
        $tmp="$mirror/.content-".bin2hex(random_bytes(8));
        if (@file_put_contents($tmp,$json)===strlen($json)) @rename($tmp,"$mirror/content.json");
        if (is_file($tmp)) @unlink($tmp);
    }
}
$method=$_SERVER['REQUEST_METHOD'];
if ($method==='OPTIONS') {http_response_code(204);exit;}
$mirror=__DIR__.'/published';
$legacy=dirname(__DIR__).'/.kovil-'.hash('sha256',__DIR__).'/gallery';
$dir=mediaDirectory();
$durable=$dir!==null && is_writable($dir);
if (!$durable && $method==='POST') fail(503);
$dir??=is_file("$legacy/content.json")?$legacy:$mirror;
$file="$dir/content.json";
if ($durable && (!is_file($file) || $method==='POST' || (!isset($_GET['photo']) && !isset($_GET['since'])))) {
    $lock=fopen("$dir/.lock",'c');
    if (!$lock || !flock($lock,LOCK_EX))fail(503);
    clearstatcache();
    importPublished($dir,[$legacy,$mirror]);
}
if ($method==='GET' && isset($_GET['photo'])) {
    $name=$_GET['photo'];
    if (!is_string($name)||!preg_match('~^[a-f0-9]{64}\.(jpg|png|webp|gif)$~D',$name,$m)
        || !is_file("$dir/$name") || !in_array($name,photoNames(currentContent()),true))fail(404);
    header('Content-Type: image/'.($m[1]==='jpg'?'jpeg':$m[1]));
    header('Cache-Control: public, max-age=86400, immutable');
    readfile("$dir/$name");
    exit;
}
if ($method==='GET') {
    $text=currentContent();
    $revision=hash('sha256',$text);
    if (($_GET['since']??'')===$revision) {http_response_code(204);exit;}
    mirrorPublished($text);
    echo '{"revision":"'.$revision.'","persistent":'.($durable?'true':'false').',"content":'.$text.'}';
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
    global $dir;
    strings($list,100);
    foreach($list as $path) {
        if (!preg_match('~^/published/[a-f0-9]{64}\.(jpg|webp|png|gif)$~D',$path) || !is_file("$dir/".basename($path))) fail(422);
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
storeFile("$dir/previous.json",currentContent());
storeFile($file,$json);
mirrorPublished($json);
echo json_encode(['ok'=>true,'revision'=>hash('sha256',$json)]);
