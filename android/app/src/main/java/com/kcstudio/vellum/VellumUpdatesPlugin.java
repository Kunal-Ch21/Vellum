/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
package com.kcstudio.vellum;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import org.json.*;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.concurrent.*;

@CapacitorPlugin(name="VellumUpdates")
public class VellumUpdatesPlugin extends Plugin {
 private static final int BUILD=BuildConfig.VERSION_CODE;
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private volatile JSONObject release;
 private volatile String phase="idle",message="Check for a new Vellum build.";
 private volatile long downloadedBytes=0,totalBytes=0;
 private boolean busy=false;
 private boolean automatic(){return getContext().getSharedPreferences("vellum-updates",0).getBoolean("auto",false);}
 private boolean allowed(String s){try{URL u=new URL(s);return u.getProtocol().equals("https")&&u.getHost().equals("github.com")&&u.getPath().startsWith("/Kunal-Ch21/Vellum/releases/download/");}catch(Exception e){return false;}}
 private HttpURLConnection connection(String address)throws Exception{
  URL url=new URL(address);
  for(int i=0;i<8;i++){
   if(!url.getProtocol().equals("https"))throw new IOException("Insecure update connection.");
   HttpURLConnection c=(HttpURLConnection)url.openConnection();c.setConnectTimeout(20000);c.setReadTimeout(30000);c.setInstanceFollowRedirects(false);c.setRequestProperty("Accept","application/vnd.github+json");
   int status=c.getResponseCode();
   if(status>=300&&status<400){url=new URL(url,c.getHeaderField("Location"));c.disconnect();continue;}
   if(status!=200){c.disconnect();throw new IOException("Update server returned "+status);}return c;
  }throw new IOException("Too many redirects.");
 }
 private String json(String url)throws Exception{
  HttpURLConnection c=connection(url);
  try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
   byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>1024*1024)throw new IOException("Manifest too large.");out.write(b,0,n);}return out.toString("UTF-8");
  }finally{c.disconnect();}
 }
 private void check()throws Exception{
  phase="checking";message="Checking Vellum releases…";
  JSONArray releases=new JSONArray(json("https://api.github.com/repos/Kunal-Ch21/Vellum/releases?per_page=20"));String manifest=null;
  for(int i=0;i<releases.length()&&manifest==null;i++){
   JSONObject r=releases.getJSONObject(i);if(r.optBoolean("draft")||r.optBoolean("prerelease"))continue;
   JSONArray assets=r.getJSONArray("assets");for(int j=0;j<assets.length();j++){JSONObject a=assets.getJSONObject(j);if(a.optString("name").equals("update.json")){manifest=a.getString("browser_download_url");break;}}
  }
  if(manifest==null||!allowed(manifest))throw new IOException("No update manifest is published yet. Your notes are unaffected.");
  JSONObject m=new JSONObject(json(manifest));
  // "androidNext" keeps APKs signed with the newer key away from installs made with the old one.
  JSONObject item=m.optJSONObject("androidNext");
  if(item==null)throw new IOException("This release has no in-app Android update. Your notes are unaffected.");
  int build=item.optInt("build",m.optInt("build",0));
  if(!m.optString("version").matches("[0-9]+\\.[0-9]+\\.[0-9]+")||build<=0||!allowed(item.optString("url"))||!item.optString("sha256").matches("[a-f0-9]{64}")||item.optLong("bytes")<1000000||item.optLong("bytes")>500000000)throw new IOException("Update manifest failed validation.");
  item.put("build",build);item.put("version",m.getString("version"));release=item;
  phase=build>BUILD?"available":"current";message=phase.equals("available")?"A new Vellum update is available.":"You have the latest published build.";
 }
 private JSObject state(){
  JSObject s=new JSObject();s.put("phase",phase);s.put("message",message);s.put("automatic",automatic());s.put("build",BUILD);s.put("version",BuildConfig.VERSION_NAME);s.put("downloadedBytes",downloadedBytes);s.put("totalBytes",totalBytes);
  JSONObject r=release;if(r!=null){s.put("releaseVersion",r.optString("version"));s.put("releaseBuild",r.optInt("build"));}return s;
 }
 // Startup checks are coordinated by the shared renderer, after reading this preference.
 @PluginMethod public void invoke(PluginCall call){
  String action=call.getString("action","");
  if(action.equals("status")){call.resolve(state());return;}
  synchronized(this){if(busy){call.reject("An update is already running.");return;}busy=true;}
  worker.execute(()->{
   try{
    if(action.equals("toggle")){getContext().getSharedPreferences("vellum-updates",0).edit().putBoolean("auto",!automatic()).apply();}
    else if(action.equals("check"))check();
    else if(action.equals("install")){
     JSONObject r=release;
     if(r==null||r.getInt("build")<=BUILD)throw new IOException("Check for a newer build first.");
     if(Build.VERSION.SDK_INT>=26&&!getContext().getPackageManager().canRequestPackageInstalls()){
      phase="available";message="Allow Vellum to install this update in Android settings, then tap Update now again.";
      Intent permission=new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getContext().getPackageName()));getActivity().runOnUiThread(()->getActivity().startActivity(permission));
     }else{
      downloadedBytes=0;totalBytes=r.getLong("bytes");phase="downloading";message="Downloading update…";
      File file=new File(getContext().getCacheDir(),"Vellum-verified-update.apk");
      HttpURLConnection c=connection(r.getString("url"));MessageDigest digest=MessageDigest.getInstance("SHA-256");long size=0;
      try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(file)){
       byte[] bytes=new byte[32768];int n;while((n=in.read(bytes))!=-1){size+=n;if(size>totalBytes)throw new IOException("Update larger than declared size.");digest.update(bytes,0,n);out.write(bytes,0,n);downloadedBytes=size;}
      }catch(Exception e){file.delete();throw e;}finally{c.disconnect();}
      phase="verifying";message="Verifying downloaded file…";
      StringBuilder hash=new StringBuilder();for(byte v:digest.digest())hash.append(String.format("%02x",v&255));
      if(size!=totalBytes||!hash.toString().equals(r.getString("sha256"))){file.delete();throw new IOException("Verification failed. Nothing was installed.");}
      Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",file);
      Intent install=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      phase="awaiting-system";message="Verified. Confirm the Android system installation. Android controls extraction, installation and reopening.";
      getActivity().runOnUiThread(()->{try{getActivity().startActivity(install);}catch(Exception e){phase="error";message=e.getMessage();}});
     }
    }else throw new IOException("Unsupported update action.");
    call.resolve(state());
   }catch(Exception e){phase="error";message=e.getMessage();call.resolve(state());}
   finally{synchronized(this){busy=false;}}
  });
 }
}
