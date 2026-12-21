<?php
declare(strict_types=1);
// Count only failed attempts in short, per-client windows. Never trust forwarded headers.
function limitAttempts(string $dir): void {
    $bucket=substr(hash('sha256',$_SERVER['REMOTE_ADDR']??''),0,4);
    $file=fopen("$dir/attempts-$bucket",'c+');
    if (!$file || !flock($file,LOCK_EX)) staffFail(503);
    $state=json_decode(stream_get_contents($file),true);
    $window=intdiv(time(),300);
    $count=($state['window']??null)===$window?$state['count']:0;
    if ($count>=15) staffFail(429);
    register_shutdown_function(static function() use ($file,$window,$count) {
        if(http_response_code()===403){
            rewind($file);
            ftruncate($file,0);
            fwrite($file,json_encode(['window'=>$window,'count'=>$count+1]));
        }
        fclose($file);
    });
}
// Staff passwords and sessions live outside the document root.
function staffFail(int $status): never { http_response_code($status); exit('{}'); }
function staffLock(string $dir) {
    $lock=fopen("$dir/staff.lock",'c');
    if (!$lock || !flock($lock,LOCK_EX)) staffFail(503);
    return $lock;
}
function staffRead(string $dir): array {
    $path="$dir/staff.json";
    if (!file_exists($path)) return [];
    $rows=json_decode(file_get_contents($path),true);
    if (!is_array($rows)) staffFail(503);
    return $rows;
}
function staffWrite(string $dir,array $rows): void {
    $tmp=tempnam($dir,'staff-');
    $text=json_encode($rows,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
    if (!$tmp || file_put_contents($tmp,$text)!==strlen($text)||!rename($tmp,"$dir/staff.json")) staffFail(503);
}
function staffHash(string $password): string {
    if (strlen($password)<16 || strlen($password)>72 || str_contains($password,"\0")) staffFail(422);
    return password_hash($password,PASSWORD_DEFAULT);
}
function staffManage(string $dir,array $request,string $actor): never {
    if (!in_array($actor,['admin','superadmin'],true)) staffFail(403);
    $lock=staffLock($dir);
    $rows=staffRead($dir);
    $action=$request['action']??'list';
    if ($action!=='list') {
        $id=$request['user']??'';
        if (!is_string($id)||!preg_match('/^[a-z][a-z0-9._-]{2,31}$/D',$id)||in_array($id,['admin','editor','treasurer','superadmin'],true)) staffFail(422);
        $old=$rows[$id]??null;
        if (($request['revision']??0)!==($old['revision']??0)) staffFail(409);
        $row=$old??['user'=>$id,'active'=>true,'revision'=>0];
        if ($action==='save') {
            if (!is_string($request['password']??'')) staffFail(422);
            $name=$request['name']??'';
            $role=$request['role']??'';
            if (!is_string($name)||!trim($name)||strlen($name)>240||!in_array($role,['treasurer','editor'],true)) staffFail(422);
            $row['name']=trim($name);
            $row['role']=$role;
            if (!$old||($request['password']??'')!=='') {
                $row['hash']=staffHash($request['password']??'');
                unset($row['recovery']);
            }
        } elseif ($action==='toggle'&&$old) {
            $row['active']=!$old['active'];
        } else staffFail(422);
        $row['revision']++;
        $row['by']=$actor;
        $rows[$id]=$row;
        staffWrite($dir,$rows);
    }
    $fields=array_flip(['user','name','role','active','revision','lastLogin']);
    exit(json_encode(['items'=>array_values(array_map(fn($r)=>array_intersect_key($r,$fields),$rows))]));
}
function staffLogin(string $dir,string $user,array $d): never {
    $lock=staffLock($dir);
    $rows=staffRead($dir);
    $row=$rows[$user]??null;
    $op=$d['op']??'login';
    $secret=$d['password']??'';
    if (!$row||!$row['active']||!is_string($secret)||!$secret||strlen($secret)>72||str_contains($secret,"\0")) staffFail(403);
    $stamp=$row['revision'];
    if ($op==='device') {
        $device=json_decode(@file_get_contents("$dir/device-".hash('sha256',$secret))?:'{}',true);
        if (($device['expires']??0)<time()||$device['user']!==$user||$device['stamp']!==$stamp) staffFail(403);
    } elseif (!password_verify($secret,$op==='reset'?($row['recovery']??''):$row['hash'])) staffFail(403);
    if ($op==='change'||$op==='reset') {
        $next=$d['next']??'';
        if (!is_string($next)||$next===$secret) staffFail(422);
        $code=bin2hex(random_bytes(20));
        $row['hash']=staffHash($next);
        $row['recovery']=staffHash($code);
        $row['revision']++;
        $rows[$user]=$row;
        staffWrite($dir,$rows);
        exit(json_encode(['code'=>$code]));
    }
    $token=bin2hex(random_bytes(32));
    if ($op==='enroll') {
        $info=['user'=>$user,'stamp'=>$stamp,'expires'=>time()+90*86400];
        if (!file_put_contents("$dir/device-".hash('sha256',$token),json_encode($info),LOCK_EX)) staffFail(503);
        exit(json_encode(['token'=>$token]));
    }
    if(!in_array($op,['login','device'],true)) staffFail(403);
    $tools=require __DIR__.'/staff-tools.php';
    $result=['user'=>$user,'name'=>$row['name'],'role'=>$row['role']];
    if ($row['role']==='treasurer') {
        $info=['role'=>'treasurer','staff'=>$user,'stamp'=>$stamp];
        if(!file_put_contents("$dir/book-".hash('sha256',$token),json_encode($info),LOCK_EX)) staffFail(503);
        $result['bookToken']=$token;
        $result['accounts']=$tools['accounts'];
    } elseif($row['role']==='editor') $result['editor']=$tools['editor'];
    else staffFail(403);
    $rows[$user]['lastLogin']=gmdate('c');
    staffWrite($dir,$rows);
    exit(json_encode($result));
}
