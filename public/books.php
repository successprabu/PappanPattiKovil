<?php
declare(strict_types=1);
ini_set('display_errors','0');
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
if(!in_array($user,['admin','treasurer'],true)||filemtime($session)<time()-3600||
 $auth['stamp']!==hash('sha256',(@file_get_contents("$dir/$user.json")?:'').hash_file('sha256',__DIR__."/roles/$user.bin")))stopBook(403);
touch($session);
try {
 $config=json_decode(file_get_contents(dirname(__DIR__).'/kovil-db.json'),true,16,JSON_THROW_ON_ERROR);
 $db=new PDO('mysql:'.($config['socket']??false?'unix_socket='.$config['socket']:'host=127.0.0.1;port=3306').';dbname='.$config['database'].';charset=utf8mb4',$config['user'],$config['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_EMULATE_PREPARES=>false]);
 $db->exec("CREATE TABLE IF NOT EXISTS kovil_shared_book (id TINYINT PRIMARY KEY, revision BIGINT UNSIGNED NOT NULL, payload LONGBLOB NOT NULL, previous_payload LONGBLOB, saved_by VARCHAR(16) NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB");
 $request=json_decode(file_get_contents('php://input'),true);
 $op=$request['op']??'';
 if($op==='status'||$op==='open'){
  $row=$db->query('SELECT revision'.($op==='open'?',payload':'').' FROM kovil_shared_book WHERE id=1')->fetch(PDO::FETCH_ASSOC);
  $response=['revision'=>(int)($row['revision']??0)];
  if($op==='open'&&$row)$response['book']=json_decode($row['payload'],true);
  exit(json_encode($response,JSON_UNESCAPED_SLASHES));
 }
 $base=$request['revision']??null;
 $book=$request['book']??[];
 if($op!=='save'||!is_int($base)||$base<0||!is_string($book['data']??null))stopBook(422);
 foreach(['salt'=>16,'iv'=>12] as $k=>$n){
  if(!is_array($book[$k]??null)||!array_is_list($book[$k])||count($book[$k])!==$n)stopBook(422);
  foreach($book[$k] as $byte)if(!is_int($byte)||$byte<0||$byte>255)stopBook(422);
 }
 if(strlen($book['data'])>42000000||strlen(base64_decode($book['data'],true)?:'')<17)stopBook(422);
 $payload=json_encode(array_intersect_key($book,array_flip(['salt','iv','data'])),JSON_UNESCAPED_SLASHES);
 if($base===0){
  $stmt=$db->prepare("INSERT INTO kovil_shared_book(id,revision,payload,saved_by) VALUES(1,1,?,?)");
  $stmt->execute([$payload,$user]);
 }else{
  $stmt=$db->prepare("UPDATE kovil_shared_book SET previous_payload=payload,payload=?,saved_by=?,revision=revision+1 WHERE id=1 AND revision=?");
  $stmt->execute([$payload,$user,$base]);
 }
 if($stmt->rowCount()!==1)stopBook(409);
 echo json_encode(['revision'=>$base+1]);
}catch(Throwable $e){stopBook($e->getCode()==='23000'?409:503);}
