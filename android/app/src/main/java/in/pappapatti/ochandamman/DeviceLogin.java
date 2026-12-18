package in.pappapatti.ochandamman;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import javax.crypto.*;
import javax.crypto.spec.*;

@CapacitorPlugin(name="DeviceLogin")
public class DeviceLogin extends Plugin {
    private static final String KEY = "temple.quick.v1";

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(KEY, Context.MODE_PRIVATE);
    }

    @PluginMethod public void status(PluginCall call) {
        JSObject result = new JSObject();
        result.put("mode", prefs().getString("mode",""));
        result.put("user", prefs().getString("user",""));
        call.resolve(result);
    }

    private KeyStore store() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        return ks;
    }

    private void erase() throws Exception {
        prefs().edit().clear().commit();
        store().deleteEntry(KEY);
    }

    @PluginMethod public void clear(PluginCall call) {
        try { erase(); call.resolve(); }
        catch(Exception e) { call.reject("Unavailable"); }
    }

    @PluginMethod public void save(PluginCall call) { begin(call,true); }
    @PluginMethod public void unlock(PluginCall call) { begin(call,false); }

    private void begin(PluginCall call, boolean save) {
        String mode = save ? call.getString("mode","") : prefs().getString("mode","");
        if ("pin".equals(mode) && call.getString("pin","").matches("[0-9]{6}")) {
            complete(call,save,false);
            return;
        }
        if ("screen".equals(mode)) {
            KeyguardManager km = (KeyguardManager)getContext().getSystemService(Context.KEYGUARD_SERVICE);
            Intent prompt = km.createConfirmDeviceCredentialIntent("Ochandamman Kovil", null);
            if (prompt != null) {
                startActivityForResult(call,prompt,"confirmed");
                return;
            }
        }
        call.reject("Unavailable");
    }

    @ActivityCallback private void confirmed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode()!=Activity.RESULT_OK) { call.reject("Cancelled"); return; }
        complete(call,"save".equals(call.getMethodName()),true);
    }

    private SecretKey newKey(boolean screen) throws Exception {
        KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
        KeyGenParameterSpec.Builder spec=new KeyGenParameterSpec.Builder(KEY,
                KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE);
        if(screen) spec.setUserAuthenticationRequired(true).setUserAuthenticationValidityDurationSeconds(45);
        gen.init(spec.build());
        return gen.generateKey();
    }

    private String encode(byte[] value) { return Base64.encodeToString(value,Base64.NO_WRAP); }

    private synchronized void complete(PluginCall call, boolean save, boolean screen) {
        try {
            SharedPreferences p=prefs();
            String user=save?call.getString("user",""):p.getString("user","");
            String mode=screen?"screen":"pin";
            if(!save&&!mode.equals(p.getString("mode",""))) throw new SecurityException();
            Cipher box=Cipher.getInstance("AES/GCM/NoPadding");
            byte[] salt=new byte[16];
            if(save){
                new SecureRandom().nextBytes(salt);
                erase();
                box.init(Cipher.ENCRYPT_MODE,newKey(screen));
            }else{
                int attempts=p.getInt("attempts",0);
                if(attempts>=5){erase();throw new SecurityException();}
                if(!screen&&!p.edit().putInt("attempts",attempts+1).commit())throw new SecurityException();
                salt=Base64.decode(p.getString("salt",""),0);
                box.init(Cipher.DECRYPT_MODE,store().getKey(KEY,null),
                    new GCMParameterSpec(128,Base64.decode(p.getString("iv",""),0)));
            }
            box.updateAAD((mode+"/"+user).getBytes(StandardCharsets.UTF_8));
            if(!screen){
                PBEKeySpec spec=new PBEKeySpec(call.getString("pin","").toCharArray(),salt,300000,256);
                box.updateAAD(SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1").generateSecret(spec).getEncoded());
                spec.clearPassword();
            }
            if(save){
                byte[] sealed=box.doFinal(call.getString("token","").getBytes(StandardCharsets.UTF_8));
                if(!p.edit().putString("sealed",encode(sealed)).putString("iv",encode(box.getIV()))
                    .putString("salt",encode(salt)).putString("mode",mode).putString("user",user).commit())
                    throw new SecurityException();
                call.resolve();
            }else{
                byte[] token=box.doFinal(Base64.decode(p.getString("sealed",""),0));
                p.edit().remove("attempts").commit();
                JSObject result=new JSObject();
                result.put("user",user);
                result.put("token",new String(token,StandardCharsets.UTF_8));
                Arrays.fill(token,(byte)0);
                call.resolve(result);
            }
        }catch(Exception e){
            if(prefs().getInt("attempts",0)>=5)try{erase();}catch(Exception ignored){}
            call.reject("Unlock failed");
        }
    }
}
