<?php
declare(strict_types=1);
ini_set('display_errors','0');
require_once __DIR__.'/owner.php';
header('Cache-Control: private, no-store');
header('Content-Type: application/json');
if(($_SERVER['HTTP_ORIGIN']??'')==='https://localhost'){
 header('Access-Control-Allow-Origin: https://localhost');
 header('Access-Control-Allow-Headers: Content-Type, X-Book-Token');
 header('Access-Control-Allow-Methods: POST, OPTIONS');
}
function stopBook(int $status):never{http_response_code($status);exit('{}');}
if($_SERVER['REQUEST_METHOD']==='OPTIONS')exit;
if($_SERVER['REQUEST_METHOD']!=='POST'||($_SERVER['CONTENT_TYPE']??'')!=='application/json')stopBook(405);
$token=$_SERVER['HTTP_X_BOOK_TOKEN']??'';
if(!preg_match('/^[a-f0-9]{64}$/D',$token))stopBook(403);
$dir=dirname(__DIR__).'/.kovil-'.hash('sha256',__DIR__);
$session="$dir/book-".hash('sha256',$token);
$auth=json_decode(@file_get_contents($session)?:'{}',true);
$user=$auth['role']??'';
require_once __DIR__.'/staff.php';
if (!$user||filemtime($session)<time()-3600) stopBook(403);
if (isset($auth['staff'])) {
 $staff=staffRead($dir)[$auth['staff']]??null;
 if (!$staff||!$staff['active']||$staff['role']!=='treasurer'||$user!=='treasurer'||$auth['stamp']!==$staff['revision']) stopBook(403);
} else {
$owner=in_array($user,['admin','superadmin'],true)?ownerDirectory():null;
$file=($owner??$dir)."/$user.json";
$bundle=$owner ? $owner."/$user.bin" : ($user==='superadmin'?dirname(__DIR__).'/kovil-superadmin.bin':__DIR__."/roles/$user.bin");
if(!is_file($bundle)||!in_array($user,['superadmin','admin','treasurer'],true)||filemtime($session)<time()-3600||
 $auth['stamp']!==hash('sha256',(@file_get_contents($file)?:'').hash_file('sha256',$bundle)))stopBook(403);
}
$request=json_decode(file_get_contents('php://input'),true);
if(($request['op']??'')==='logout'){unlink($session);exit('{}');}
if(!is_file($session))stopBook(403);
touch($session);
if(($request['op']??'')==='staff')staffManage($dir,$request,$user);
// Keep a stable lock across renames. Only the first shared save creates a book.
function replacePrivateFile(string $path, string $value): void {
    $tmp = $path.'.'.bin2hex(random_bytes(12)).'.tmp';
    try {
        if (file_put_contents($tmp, $value) !== strlen($value) ||
            !chmod($tmp, 0600) || !rename($tmp, $path)) {
            throw new RuntimeException('Storage unavailable');
        }
    } finally {
        if (is_file($tmp)) unlink($tmp);
    }
}

// Called with ledger.lock held, for both storage engines.
function maintenance(string $dir, string $op, array $request, int $revision, ?string $payload): ?string {
    $prefix = "$dir/snapshot-";
    $copies = glob($prefix.'*.json');
    if ($copies === false) stopBook(503);
    rsort($copies, SORT_STRING);
    $ids = array_map(fn($path) => basename($path, '.json'), $copies);
    $log = "$dir/maintenance.log";
    if ($op === 'maintenance') {
        $history = is_file($log) ? file($log, FILE_IGNORE_NEW_LINES) : [];
        exit(json_encode(['revision'=>$revision,'copies'=>$ids,'history'=>array_reverse(array_slice($history,-20))]));
    }
    if (!$revision || !$payload || ($request['revision']??null)!==$revision) stopBook(409);
    $restore = null;
    $action = 'Backup';
    if ($op === 'restore') {
        $index = array_search($request['id']??null, $ids, true);
        if ($index === false) stopBook(422);
        $restore = file_get_contents($copies[$index]);
        if (!hash_equals(substr($ids[$index],-16),substr(hash('sha256',$restore),0,16))) stopBook(503);
        $action = 'Restore requested from '.$ids[$index];
    }
    $id = gmdate('Y-m-d_H-i-s').'-'.sprintf('%06d',(int)(microtime(true)*1000000)%1000000).'-UTC-r'.$revision.'-'.substr(hash('sha256',$payload),0,16);
    replacePrivateFile($prefix.$id.'.json',$payload);
    if (!file_put_contents($log,gmdate('c')." superadmin $action · r$revision\n",FILE_APPEND|LOCK_EX)) stopBook(503);
    foreach(array_slice($copies,9) as $old) if(!unlink($old)) stopBook(503);
    if ($op==='backup') maintenance($dir,'maintenance',[],$revision,null);
    return $restore;
}
function savedBook(string $dir, string $op, int $revision): never {
    if ($op==='restore') file_put_contents("$dir/maintenance.log",gmdate('c')." superadmin Restored · r$revision\n",FILE_APPEND|LOCK_EX);
    exit(json_encode(['revision'=>$revision]));
}

// Only newly created, explicitly login-managed books use a server key.
function bookStatus(string $dir, string $user, int $revision, ?array $book): array {
    $state=['revision'=>$revision,'canStart'=>in_array($user,['admin','superadmin'],true)];
    if ($book && isset($book['salt'])) {
        $file=$dir.'/access-'.hash('sha256',json_encode($book['salt']));
        if (is_file($file)) $state['accessKey']=file_get_contents($file);
    }
    return $state;
}
function provisionKey(string $dir,string $user,array $request): void {
    if (!isset($request['newKey'])) return;
    if (!in_array($user,['admin','superadmin','treasurer'],true) || $request['revision']!==0) stopBook(403);
    $value=$request['newKey'];
    if(!is_string($value)||!preg_match('/^[a-f0-9]{64}$/D',$value))stopBook(422);
    replacePrivateFile($dir.'/access-'.hash('sha256',json_encode($request['book']['salt'])),$value);
}

function fileBook(array $request, string $dir, string $user, string $op, ?int $base, ?string $payload): never {
    $path = "$dir/ledger.json";
    $raw = null;
    $revision = 0;
    if (file_exists($path)) {
        $raw = file_get_contents($path);
        $row = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $revision = $row['revision'] ?? null;
        if (!is_int($revision) || $revision < 1 || !is_string($row['book']['data'] ?? null)
            || !is_array($row['book']['salt'] ?? null) || !is_array($row['book']['iv'] ?? null)) stopBook(503);
    } elseif (file_exists("$dir/ledger.previous.json")) {
        stopBook(503);
    }
    $response = $op==='status' ? bookStatus($dir,$user,$revision,$row['book']??null) : ['revision'=>$revision];
    if ($op === 'open' && $revision) $response = bookStatus($dir,$user,$revision,$row['book']) + ['book'=>$row['book']];
    if (in_array($op,['maintenance','backup','restore'],true)) {
        $payload = maintenance($dir,$op,$request,$revision,$revision ? json_encode($row['book'],JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR) : null);
        $base = $revision;
    }
    if ($op === 'save' || $op === 'restore') {
        if ($base !== $revision) stopBook(409);
        if ($op==='save') provisionKey($dir,$user,$request);
        if ($raw !== null) replacePrivateFile("$dir/ledger.previous.json", $raw);
        $response['revision']++;
        $meta = $response + ['saved_by' => $user, 'updated_at' => gmdate('c')];
        // Payload is already validated and encoded. Avoid another large copy.
        replacePrivateFile($path, substr(json_encode($meta, JSON_THROW_ON_ERROR), 0, -1).',"book":'.$payload.'}');
    }
    if ($op==='restore') savedBook($dir,$op,$response['revision']);
    exit(json_encode($response, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
}

try {
 $lock = fopen("$dir/ledger.lock", 'c');
 if (!$lock || !flock($lock, LOCK_EX)) stopBook(503);
 $configPath = dirname(__DIR__).'/kovil-db.json';
 $mysql = is_file($configPath);
 // Never silently create a second book after a hosting configuration change.
 if ($mysql && (file_exists("$dir/ledger.json") || file_exists("$dir/ledger.previous.json"))) stopBook(503);
 if (!$mysql && file_exists("$dir/ledger.mysql")) stopBook(503);
 if ($mysql && !file_exists("$dir/ledger.mysql")) replacePrivateFile("$dir/ledger.mysql", "mysql\n");
 $op=$request['op']??'';
 $technical=in_array($op,['maintenance','backup','restore'],true);
 if($technical && $user!=='superadmin')stopBook(403);
 if(!$technical && !in_array($op,['status','open','save'],true))stopBook(422);
 $base = $payload = null;
 if ($op === 'save') {
 $base=$request['revision']??null;
 $book=$request['book']??[];
 if($op!=='save'||!is_int($base)||$base<0||!is_string($book['data']??null))stopBook(422);
 foreach(['salt'=>16,'iv'=>12] as $k=>$n){
  if(!is_array($book[$k]??null)||!array_is_list($book[$k])||count($book[$k])!==$n)stopBook(422);
  foreach($book[$k] as $byte)if(!is_int($byte)||$byte<0||$byte>255)stopBook(422);
 }
 if(strlen($book['data'])>42000000||strlen(base64_decode($book['data'],true)?:'')<17)stopBook(422);
 $payload=json_encode(array_intersect_key($book,array_flip(['salt','iv','data'])),JSON_UNESCAPED_SLASHES);
 }
 if (!$mysql) fileBook($request, $dir, $user, $op, $base, $payload);
 $config=json_decode(file_get_contents(dirname(__DIR__).'/kovil-db.json'),true,16,JSON_THROW_ON_ERROR);
 $db=new PDO('mysql:'.($config['socket']??false?'unix_socket='.$config['socket']:'host=127.0.0.1;port=3306').';dbname='.$config['database'].';charset=utf8mb4',$config['user'],$config['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false]);
 $db->exec("CREATE TABLE IF NOT EXISTS kovil_shared_book (id TINYINT PRIMARY KEY, revision BIGINT UNSIGNED NOT NULL, payload LONGBLOB NOT NULL, previous_payload LONGBLOB, saved_by VARCHAR(16) NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB");
 if($op==='status'||$op==='open'){
  $row=$db->query('SELECT revision,payload FROM kovil_shared_book WHERE id=1')->fetch(PDO::FETCH_ASSOC);
  $response=bookStatus($dir,$user,(int)($row['revision']??0),$row?json_decode($row['payload'],true):null);
  if($op==='open'&&$row)$response['book']=json_decode($row['payload'],true);
  exit(json_encode($response,JSON_UNESCAPED_SLASHES));
 }
 if($technical){
  $row=$db->query('SELECT revision,payload FROM kovil_shared_book WHERE id=1')->fetch(PDO::FETCH_ASSOC);
  $base=(int)($row['revision']??0);
  $payload=maintenance($dir,$op,$request,$base,$row['payload']??null);
 }
 if (isset($request['newKey'])) {
    if($op!=='save'||$db->query('SELECT 1 FROM kovil_shared_book WHERE id=1')->fetchColumn())stopBook(409);
    provisionKey($dir,$user,$request);
 }
 if($base===0){
  $stmt=$db->prepare("INSERT INTO kovil_shared_book(id,revision,payload,saved_by) VALUES(1,1,?,?)");
  $stmt->execute([$payload,$user]);
 }else{
  $stmt=$db->prepare("UPDATE kovil_shared_book SET previous_payload=payload,payload=?,saved_by=?,revision=revision+1 WHERE id=1 AND revision=?");
  $stmt->execute([$payload,$user,$base]);
 }
 if($stmt->rowCount()!==1)stopBook(409);
 savedBook($dir,$op,$base+1);
}catch(Throwable $e){stopBook($e->getCode()==='23000'?409:503);}
