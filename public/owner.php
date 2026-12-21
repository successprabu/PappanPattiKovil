<?php
declare(strict_types=1);

// Only a file installed outside the web root can provision the first owner.
// Never accept setup bytes or paths from an HTTP request.
function ownerDirectory(): ?string {
    $parent = dirname(__DIR__);
    $input = "$parent/kovil-owner.setup";
    $active = "$parent/kovil-owner";
    $state = "$parent/.kovil-owner-state";
    $marker = "$state/owner.active";
    if (!file_exists($input) && !file_exists($active) && !file_exists($marker)) return null;

    try {
        $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? __DIR__);
        if (!$root || str_starts_with($parent.'/',rtrim($root,'/').'/')) throw new RuntimeException();
        if (!is_dir($state) && !mkdir($state,0700) && !is_dir($state)) throw new RuntimeException();
        $lock = fopen("$state/owner.lock",'c');
        if (!$lock || !flock($lock,LOCK_EX)) throw new RuntimeException();
        clearstatcache();
        if (is_dir($active)) {
            foreach (['admin.pem','admin.bin','superadmin.bin','admin.json','superadmin.json'] as $name) {
                if (!is_readable("$active/$name")) throw new RuntimeException();
            }
            if (!is_file($marker) && !touch($marker)) throw new RuntimeException();
            return $active;
        }
        if (file_exists($marker) || !is_file($input) || filesize($input)>4000000) throw new RuntimeException();
        $raw = file_get_contents($input);
        $json = substr($raw,65);
        if (!hash_equals(hash('sha256',$json),substr($raw,0,64))) throw new RuntimeException();
        $package = json_decode($json,true,8,JSON_THROW_ON_ERROR);
        $files = [];
        foreach (['admin.pem','admin.bin','superadmin.bin','admin.json','superadmin.json'] as $name) {
            $bytes = base64_decode($package[$name],true);
            if (!$bytes) throw new RuntimeException();
            if (str_ends_with($name,'.json')) {
                $data = json_decode($bytes,true,4,JSON_THROW_ON_ERROR);
                if (strlen(base64_decode($data['login'],true)) !== 108) throw new RuntimeException();
            } elseif ($name === 'admin.pem') {
                if (!openssl_pkey_get_public($bytes)) throw new RuntimeException();
            } elseif (strlen($bytes)<45) throw new RuntimeException();
            $files[$name] = $bytes;
        }
        $tmp = $parent.'/.owner-'.bin2hex(random_bytes(12));
        if (!mkdir($tmp,0700)) throw new RuntimeException();
        foreach ($files as $name=>$bytes) {
            if (file_put_contents("$tmp/$name",$bytes)!==strlen($bytes) || !chmod("$tmp/$name",0600)) throw new RuntimeException();
        }
        if (!rename($tmp,$active) || !touch($marker)) throw new RuntimeException();
        unlink($input);
        return $active;
    } catch (Throwable $e) {
        http_response_code(503);
        exit('{}');
    }
}
