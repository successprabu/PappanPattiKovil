<?php
declare(strict_types=1);
ini_set('display_errors','0');
require_once __DIR__.'/owner.php';
header('Cache-Control: private, no-store');
header('Content-Type: application/json');
if(($_SERVER['HTTP_ORIGIN']??'')==='https://localhost'){
 header('Access-Control-Allow-Origin: https://localhost');
 header('Access-Control-Allow-Headers: Content-Type');
 header('Access-Control-Allow-Methods: POST, OPTIONS');
}
function deny(int $status=403):never{http_response_code($status);exit('{}');}
if($_SERVER['REQUEST_METHOD']==='OPTIONS')exit;
if($_SERVER['REQUEST_METHOD']==='GET' && ($_GET['staff']??'')==='check'){
 header('Content-Type: text/plain; charset=utf-8');
 if(!is_file(__DIR__.'/staff.php')||!is_file(__DIR__.'/staff-tools.php'))deny(503);
 exit("Staff login service ready");
}
if($_SERVER['REQUEST_METHOD']==='GET' && ($_GET['setup']??'')==='check'){
 header('Content-Type: text/plain; charset=utf-8');
 exit("Temple login service ready");
}
if($_SERVER['REQUEST_METHOD']!=='POST'||($_SERVER['CONTENT_TYPE']??'')!=='application/json'||($_SERVER['CONTENT_LENGTH']??0)>8192)deny();
$d=json_decode(file_get_contents('php://input'),true);
$user=$d['user']??'';
if(!is_string($user)||!preg_match('/^[a-z][a-z0-9._-]{2,31}$/D',$user))deny();
$dir=dirname(__DIR__).'/.kovil-'.hash('sha256',__DIR__);
if(!is_dir($dir)&&!mkdir($dir,0700)&&!is_dir($dir))deny(503);
require_once __DIR__.'/staff.php';
limitAttempts($dir);
if(!in_array($user,['superadmin','admin','editor','treasurer'],true))staffLogin($dir,$user,$d);
$owner=in_array($user,['admin','superadmin'],true)?ownerDirectory():null;
$file=($owner??$dir)."/$user.json";
$lock=fopen("$file.lock","c");
if(!$lock||!flock($lock,LOCK_EX))deny(503);
function derive($secret,$salt){return hash_pbkdf2('sha256',$secret,$salt,600000,32,true);}
function wrap($text,$secret){
 $salt=random_bytes(16);$iv=random_bytes(12);
 $cipher=openssl_encrypt($text,'aes-256-gcm',derive($secret,$salt),OPENSSL_RAW_DATA,$iv,$tag);
 return base64_encode($salt.$iv.$cipher.$tag);
}
function unwrap($data,$secret){
 if(strlen($data)<45)deny();
 $value=openssl_decrypt(substr($data,28,-16),'aes-256-gcm',derive($secret,substr($data,0,16)),OPENSSL_RAW_DATA,substr($data,16,12),substr($data,-16));
 if($value===false)deny();
 return $value;
}
$secret=$d['password']??'';
$op=$d['op']??'login';
if(!is_string($secret)||!$secret)deny();
$bundle=$owner ? $owner."/$user.bin" : ($user==='superadmin'?dirname(__DIR__).'/kovil-superadmin.bin':__DIR__."/roles/$user.bin");
if(!is_file($bundle))deny();
$stamp=hash('sha256',(@file_get_contents($file)?:'').hash_file('sha256',$bundle));
if($op==='device'){
 if(!preg_match('/^[a-f0-9]{64}$/D',$secret))deny();
 $device=json_decode(@file_get_contents("$dir/device-".hash('sha256',$secret))?:'{}',true);
 if(($device['expires']??0)<time()||$device['stamp']!==$stamp||$device['user']!==$user)deny();
 $original=unwrap(base64_decode($device['wrapped']),$secret);
}elseif(is_file($file)){
 $state=json_decode(file_get_contents($file),true);
 $original=unwrap(base64_decode($state[$op==='reset'?'recovery':'login']??''),$secret);
}else{
 if($op==='reset')deny();
 $original=$secret;
}
$plain=unwrap(file_get_contents($bundle),$original);
if($op==='enroll'){
 $deviceToken=bin2hex(random_bytes(32));
 $info=['user'=>$user,'stamp'=>$stamp,'expires'=>time()+90*86400,'wrapped'=>wrap($original,$deviceToken)];
 if(!file_put_contents("$dir/device-".hash('sha256',$deviceToken),json_encode($info),LOCK_EX))deny(503);
 exit(json_encode(['token'=>$deviceToken]));
}
if($op==='login'||$op==='device'){
 if($user==='editor')exit($plain);
 $result=json_decode($plain,true);
 $result['accounts']=(require __DIR__.'/staff-tools.php')['accounts'];
 $token=bin2hex(random_bytes(32));
 $stamp=hash('sha256',(@file_get_contents($file)?:'').hash_file('sha256',$bundle));
 foreach(glob("$dir/book-*")?:[] as $old)if(filemtime($old)<time()-3600)@unlink($old);
 if(!file_put_contents("$dir/book-".hash('sha256',$token),json_encode(['role'=>$user,'stamp'=>$stamp]),LOCK_EX))deny(503);
 $result['bookToken']=$token;
 exit(json_encode($result));
}
$new=$d['next']??'';
if(!in_array($op,['reset','change'],true)||!is_string($new)||strlen($new)<16||$new===$secret)deny();
$code=bin2hex(random_bytes(20));
$json=json_encode(['login'=>wrap($original,$new),'recovery'=>wrap($original,$code)]);
$tmp=tempnam(dirname($file),'pass');
if(file_put_contents($tmp,$json)!==strlen($json)||!rename($tmp,$file))deny(503);
echo json_encode(['code'=>$code]);
