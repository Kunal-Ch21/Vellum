/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
package com.kcstudio.vellum;
import android.app.Activity;import android.content.Intent;import android.content.SharedPreferences;import android.net.Uri;import android.provider.DocumentsContract;import android.database.Cursor;import android.provider.OpenableColumns;import android.util.Base64;import com.getcapacitor.*;import com.getcapacitor.annotation.*;import androidx.activity.result.ActivityResult;import org.json.*;import java.io.*;import java.nio.charset.StandardCharsets;import java.util.UUID;
@CapacitorPlugin(name="VellumFiles") public class VellumFilesPlugin extends Plugin{
 private Uri candidateFolder=null;
 private String accessStage="Idle";
 private Uri createExact(Uri parent,String displayName,boolean directory)throws Exception{
  accessStage="Create "+displayName;
  Uri created=DocumentsContract.createDocument(getContext().getContentResolver(),parent,directory?DocumentsContract.Document.MIME_TYPE_DIR:VellumDocumentTypes.forFile(displayName,android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(VellumDocumentTypes.extension(displayName))),displayName);
  if(created==null)throw new IOException("Provider returned no document for "+displayName);
  try{
   accessStage="Verify created name "+displayName;
   try(Cursor cursor=getContext().getContentResolver().query(created,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
    if(cursor==null||!cursor.moveToFirst())throw new IOException("Provider did not return the created filename.");
    VellumDocumentTypes.requireExactName(displayName,cursor.getString(0));
   }
  }catch(Exception mismatch){try{DocumentsContract.deleteDocument(getContext().getContentResolver(),created);}catch(Exception ignored){}throw mismatch;}
  return created;
 }
 private SharedPreferences prefs(){return getContext().getSharedPreferences("vellum-grants",0);} private Uri tree(){if(candidateFolder!=null)return candidateFolder;String s=prefs().getString("folder",null);return s==null?null:Uri.parse(s);}private Uri root(Uri t){return DocumentsContract.buildDocumentUriUsingTree(t,DocumentsContract.getTreeDocumentId(t));}
 private Uri document(String fileName,boolean create)throws Exception{Uri t=tree();if(t==null)throw new IOException("Choose your notes folder.");Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(t,DocumentsContract.getTreeDocumentId(t));try(Cursor c=getContext().getContentResolver().query(children,new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME},null,null,null)){if(c==null)throw new IOException("List folder: provider returned no directory listing.");while(c.moveToNext())if(fileName.equals(c.getString(1)))return DocumentsContract.buildDocumentUriUsingTree(t,c.getString(0));}return create?createExact(root(t),fileName,false):null;}
 private Uri workspace(boolean create)throws Exception{Uri u=document("Vellum.workspace.json",create);return u==null&&!create?document("Vellum.vlm",false):u;}
 private String read(Uri uri,int limit)throws Exception{if(uri==null)throw new IOException("Read file: document does not exist.");try(InputStream in=getContext().getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){if(in==null)throw new IOException("Read file: provider returned no stream.");byte[] b=new byte[8192];int n,total=0;while((n=in.read(b))!=-1){total+=n;if(total>limit)throw new IOException("File is too large to preview.");out.write(b,0,n);}return out.toString("UTF-8");}}
 private String name(Uri u){try(Cursor c=getContext().getContentResolver().query(u,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){if(c!=null&&c.moveToFirst())return c.getString(0);}catch(Exception ignored){}return "Linked file";}
 private Uri child(Uri parent,String name,boolean create,boolean dir)throws Exception{
  if(name.isEmpty()||name.equals(".")||name.equals("..")||name.matches(".*[\\\\/:\\x00-\\x1f].*"))throw new IOException("Unsafe workspace path.");
  Uri t=tree(),children=DocumentsContract.buildChildDocumentsUriUsingTree(t,DocumentsContract.getDocumentId(parent));
  try(Cursor c=getContext().getContentResolver().query(children,new String[]{DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE},null,null,null)){
   if(c==null)throw new IOException("List folder: provider returned no directory listing.");while(c.moveToNext())if(name.equals(c.getString(1))){boolean actual=DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(2));if(actual!=dir)throw new IOException("Workspace path has the wrong file type.");return DocumentsContract.buildDocumentUriUsingTree(t,c.getString(0));}
  }
  if(!create)return null;return createExact(parent,name,dir);
 }
 private Uri at(String path,boolean create,boolean directory)throws Exception{Uri t=tree();if(t==null)throw new IOException("Choose your notes folder.");Uri u=root(t);if(path.isEmpty())return u;String[] parts=path.split("/",-1);for(int i=0;i<parts.length;i++){u=child(u,parts[i],create,i<parts.length-1||directory);if(u==null)return null;}return u;}
 private JSONArray entries(Uri parent)throws Exception{JSONArray out=new JSONArray();Uri t=tree(),q=DocumentsContract.buildChildDocumentsUriUsingTree(t,DocumentsContract.getDocumentId(parent));try(Cursor c=getContext().getContentResolver().query(q,new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE},null,null,null)){if(c==null)throw new IOException("Notes folder is unavailable.");while(c.moveToNext())out.put(new JSONObject().put("name",c.getString(0)).put("dir",DocumentsContract.Document.MIME_TYPE_DIR.equals(c.getString(1))));}return out;}
 private void addNote(JSONArray files,String path,long[] total)throws Exception{accessStage="Read "+path;String s=read(at(path,false,false),32*1024*1024);total[0]+=s.length();if(total[0]>128*1024*1024||files.length()>=10000)throw new IOException("Directory exceeds safe limits.");files.put(new JSONObject().put("path",path).put("text",s));}
 private void scanNotes(JSONArray files,String prefix,long[] total)throws Exception{Uri u=at(prefix,false,true);if(u==null)return;JSONArray es=entries(u);for(int i=0;i<es.length();i++){JSONObject e=es.getJSONObject(i);String n=e.getString("name");if(!e.getBoolean("dir")&&n.toLowerCase(java.util.Locale.ROOT).endsWith(".nlm"))addNote(files,prefix.isEmpty()?n:prefix+"/"+n,total);}}
 private JSObject readTree()throws Exception{JSONArray files=new JSONArray(),dirs=new JSONArray();long[] total={0};scanNotes(files,"",total);JSONArray es=entries(at("",false,true));for(int i=0;i<es.length();i++){JSONObject e=es.getJSONObject(i);String n=e.getString("name");if(e.getBoolean("dir")&&!n.startsWith(".")){dirs.put(n);scanNotes(files,n,total);}}if(at(".vellum/workspace.json",false,false)!=null)addNote(files,".vellum/workspace.json",total);scanNotes(files,".vellum/trash",total);JSObject out=new JSObject();out.put("files",files);out.put("directories",dirs);return out;}
 private String current(String p)throws Exception{Uri u=at(p,false,false);return u==null?null:read(u,32*1024*1024);}
 private boolean safeNotePath(String p){return p.equals(".vellum/workspace.json")||p.matches("(?i)(?:[^./\\\\][^/\\\\]*/)?[^./\\\\][^/\\\\]*\\.nlm")||p.matches("(?i)\\.vellum/trash/[^./\\\\][^/\\\\]*\\.nlm");}
 private void put(String path,String value)throws Exception{accessStage="Locate "+path;Uri u=at(path,true,false);accessStage="Write "+path;try(OutputStream out=getContext().getContentResolver().openOutputStream(u,"wt")){if(out==null)throw new IOException("Cannot write notes folder.");out.write(value.getBytes(StandardCharsets.UTF_8));}accessStage="Verify "+path;if(!value.equals(read(u,32*1024*1024)))throw new IOException("The storage provider did not confirm the write. Recovery copies are in .vellum/recovery.");}
 private void writeTree(JSObject plan)throws Exception{
  JSONArray writes=plan.getJSONArray("writes"),remove=plan.getJSONArray("remove"),dirs=plan.getJSONArray("directories"),oldDirs=plan.getJSONArray("removeDirectories");if(writes.length()+remove.length()>20002)throw new IOException("Too many workspace writes.");
  JSONArray all=new JSONArray();long size=0;for(int group=0;group<2;group++){JSONArray a=group==0?writes:remove;for(int i=0;i<a.length();i++){JSONObject f=a.getJSONObject(i);String p=f.getString("path");if(!safeNotePath(p))throw new IOException("Unsafe workspace file path.");String expected=f.isNull("expected")?null:f.getString("expected");if(!java.util.Objects.equals(current(p),expected))throw new IOException("A note changed outside Vellum. Reconnect before saving. Your edits remain in recovery storage.");size+=f.optString("text","").length();if(size>128*1024*1024)throw new IOException("Workspace exceeds safe limits.");all.put(f);}}
  for(int i=0;i<dirs.length();i++){String d=dirs.getString(i);if(!(d.equals(".vellum")||d.equals(".vellum/trash")||(!d.startsWith(".")&&!d.contains("/"))))throw new IOException("Unsafe folder path.");at(d,true,true);}
  for(int i=0;i<all.length();i++){JSONObject f=all.getJSONObject(i);if(!f.isNull("expected")){byte[] bytes=java.security.MessageDigest.getInstance("SHA-256").digest(f.getString("path").getBytes(StandardCharsets.UTF_8));StringBuilder key=new StringBuilder();for(byte b:bytes)key.append(String.format("%02x",b&255));put(".vellum/recovery/"+key+".bak",f.getString("expected"));}}
  // SAF has no portable atomic rename-overwrite; write notes first and metadata last, verify every write.
  for(int pass=0;pass<2;pass++)for(int i=0;i<writes.length();i++){JSONObject f=writes.getJSONObject(i);if(f.getString("path").equals(".vellum/workspace.json")!=(pass==1))continue;put(f.getString("path"),f.getString("text"));}
  for(int i=0;i<remove.length();i++){JSONObject f=remove.getJSONObject(i);if(!java.util.Objects.equals(current(f.getString("path")),f.getString("expected")))throw new IOException("Note changed during save. Original retained.");if(!DocumentsContract.deleteDocument(getContext().getContentResolver(),at(f.getString("path"),false,false)))throw new IOException("Could not remove old note after saving its new location.");}
  for(int i=0;i<oldDirs.length();i++){String d=oldDirs.getString(i);if(d.startsWith(".")||d.contains("/"))continue;Uri u=at(d,false,true);if(u!=null&&entries(u).length()==0)DocumentsContract.deleteDocument(getContext().getContentResolver(),u);}
 }
 /** URI grants are not runtime permissions: verify Android's actual persisted grant. */
 private JSObject folderAccess(boolean probe){
  Uri folder=tree();JSObject result=new JSObject();
  result.put("folder",folder==null?JSONObject.NULL:folder.toString());
  result.put("available",false);result.put("readGranted",false);result.put("writeGranted",false);result.put("persisted",false);
  result.put("probePassed",false);result.put("provider",folder==null?JSONObject.NULL:folder.getAuthority());
  if(folder==null)return result;
  try{
   accessStage="Check saved read/write grant";
   boolean read=false,write=false;
   for(android.content.UriPermission grant:getContext().getContentResolver().getPersistedUriPermissions()){
    if(grant.getUri().normalizeScheme().equals(folder.normalizeScheme())){read|=grant.isReadPermission();write|=grant.isWritePermission();}
   }
   result.put("readGranted",read);result.put("writeGranted",write);result.put("persisted",read||write);
   if(!read||!write)throw new SecurityException("Saved "+(!read&&!write?"read/write":!read?"read":"write")+" access is missing. In Vellum tap Grant folder access, choose Documents/Vellum, tap Use this folder, then Allow. There is no Storage toggle required in Android app permissions.");
   accessStage="Inspect selected folder";
   try(Cursor cursor=getContext().getContentResolver().query(root(folder),new String[]{DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE,DocumentsContract.Document.COLUMN_FLAGS},null,null,null)){
    if(cursor==null||!cursor.moveToFirst())throw new IOException("The selected folder no longer exists or is unavailable.");
    if(!DocumentsContract.Document.MIME_TYPE_DIR.equals(cursor.getString(1)))throw new IOException("The selected location is not a directory.");
    result.put("displayName",cursor.getString(0));result.put("canCreate",(cursor.getInt(2)&DocumentsContract.Document.FLAG_DIR_SUPPORTS_CREATE)!=0);
   }
   if(probe){probeFolder(folder);result.put("probePassed",true);result.put("testedAt",System.currentTimeMillis());}
   result.put("available",true);result.put("stage",probe?"Access test passed":"Saved grant verified");
  }catch(Exception error){result.put("stage",accessStage);result.put("error",accessStage+": "+error.getClass().getSimpleName()+": "+error.getMessage());}
  return result;
 }
 /** Isolated, unique scratch directory; never modifies an existing note or metadata. */
 private void probeFolder(Uri folder)throws Exception{
  Uri scratch=null;java.util.ArrayList<Uri> created=new java.util.ArrayList<>();Exception failure=null;
  try{
   scratch=createExact(root(folder),".vellum-access-test-"+UUID.randomUUID(),true);
   for(String file:new String[]{"probe.json","probe.nlm","probe.bak"}){
    Uri uri=createExact(scratch,file,false);created.add(uri);
    for(String value:new String[]{"Vellum folder access test "+UUID.randomUUID(),"ok"}){
     accessStage="Test write "+file;
     try(OutputStream out=getContext().getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new IOException("Provider returned no writable stream.");out.write(value.getBytes(StandardCharsets.UTF_8));}
     accessStage="Test read-back "+file;
     if(!value.equals(read(uri,4096)))throw new IOException("The provider did not confirm the exact contents after overwrite.");
    }
   }
  }catch(Exception e){failure=e;}
  String failedStage=accessStage;
  for(int i=created.size()-1;i>=0;i--)try{if(!DocumentsContract.deleteDocument(getContext().getContentResolver(),created.get(i)))throw new IOException("Provider refused to delete the temporary access-test file.");}catch(Exception e){if(failure==null){failure=e;failedStage="Clean up access-test file";}}
  if(scratch!=null)try{if(!DocumentsContract.deleteDocument(getContext().getContentResolver(),scratch))throw new IOException("Provider refused to delete the temporary access-test directory.");}catch(Exception e){if(failure==null){failure=e;failedStage="Clean up access-test directory";}}
  if(failure!=null){accessStage=failedStage;throw failure;}
 }
 private final Object recoveryLock=new Object();
 private android.util.AtomicFile recoveryFile(){return new android.util.AtomicFile(new File(getContext().getFilesDir(),"vellum-device-recovery.json"));}
 private JSObject readRecovery()throws Exception{
  synchronized(recoveryLock){android.util.AtomicFile file=recoveryFile();if(!file.getBaseFile().exists()&&!new File(file.getBaseFile().getPath()+".bak").exists())return null;
   try(InputStream in=file.openRead();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] bytes=new byte[8192];int n;while((n=in.read(bytes))!=-1){if(out.size()+n>128*1024*1024)throw new IOException("Device recovery exceeds the safe size limit.");out.write(bytes,0,n);}JSObject value=new JSObject(out.toString("UTF-8"));if(!value.optString("version").equals("v6")||value.optJSONObject("board")==null||value.optJSONObject("config")==null)throw new IOException("Device recovery is unreadable. It has not been replaced.");return value;}
  }
 }
 private void writeRecovery(JSObject data)throws Exception{
  if(data==null||!data.optString("version").equals("v6")||data.optJSONObject("board")==null||data.optJSONObject("config")==null)throw new IOException("Invalid device recovery data.");
  byte[] bytes=data.toString().getBytes(StandardCharsets.UTF_8);if(bytes.length>128*1024*1024)throw new IOException("Device recovery exceeds the safe size limit.");
  synchronized(recoveryLock){android.util.AtomicFile file=recoveryFile();FileOutputStream out=null;try{out=file.startWrite();out.write(bytes);file.finishWrite(out);out=null;if(!java.util.Arrays.equals(bytes,file.readFully()))throw new IOException("Device recovery write could not be verified.");}catch(Exception e){if(out!=null)file.failWrite(out);throw e;}}
 }
 @PluginMethod public void invoke(PluginCall call){String a=call.getString("action","");try{
 if(a.equals("readRecovery")){JSObject data=readRecovery();if(data==null)call.resolve(new JSObject().put("empty",true));else call.resolve(data);return;}
 if(a.equals("writeRecovery")){writeRecovery(call.getObject("data"));call.resolve();return;}
 if(a.equals("choose")||a.equals("pickFile")){accessStage="Open Android folder picker";Intent i=new Intent(a.equals("choose")?Intent.ACTION_OPEN_DOCUMENT_TREE:Intent.ACTION_OPEN_DOCUMENT);if(a.equals("pickFile")){i.setType("*/*");i.addCategory(Intent.CATEGORY_OPENABLE);}i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION|(a.equals("choose")?Intent.FLAG_GRANT_WRITE_URI_PERMISSION:0));if(a.equals("choose")&&android.os.Build.VERSION.SDK_INT>=26){Uri previous=tree();if(previous!=null)i.putExtra(DocumentsContract.EXTRA_INITIAL_URI,previous);else i.putExtra(DocumentsContract.EXTRA_INITIAL_URI,DocumentsContract.buildDocumentUri("com.android.externalstorage.documents","primary:Documents"));}startActivityForResult(call,i,a.equals("choose")?"folderChosen":"fileChosen");return;}
 if(a.equals("commitFolder")){if(candidateFolder!=null){if(!prefs().edit().putString("folder",candidateFolder.toString()).commit())throw new IOException("Save folder selection: Android could not persist the selected location.");candidateFolder=null;}call.resolve();return;}
 if(a.equals("cancelFolder")){candidateFolder=null;call.resolve();return;}
 JSObject r=new JSObject();if(a.equals("openAssociated")){Uri incoming=getActivity().getIntent().getData();if(incoming==null){call.resolve();return;}getActivity().getIntent().setData(null);try(InputStream in=getContext().getContentResolver().openInputStream(incoming);ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(out.size()+n>64*1024*1024)throw new IOException("Package too large.");out.write(b,0,n);}r.put("packageBase64",Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));r.put("fileName",name(incoming));call.resolve(r);}return;}if(a.equals("status")||a.equals("probeFolder")){call.resolve(folderAccess(a.equals("probeFolder")));return;}

 if(a.equals("readTree")){accessStage="Read workspace";call.resolve(readTree());return;}
 if(a.equals("writeTree")){writeTree(call.getObject("data"));call.resolve();return;}
 if(a.equals("read")){accessStage="Read legacy workspace";Uri u=workspace(false);if(u==null){call.resolve(new JSObject().put("empty",true));return;}call.resolve(new JSObject(read(u,128*1024*1024)));return;}
 if(a.equals("preserve")){JSObject data=call.getObject("data");if(data==null||!data.has("board")||!data.has("config"))throw new IOException("Invalid recovery workspace.");Uri u=document("Vellum-before-switch-"+System.currentTimeMillis()+".workspace.json",true);try(OutputStream out=getContext().getContentResolver().openOutputStream(u,"wt")){out.write(data.toString().getBytes(StandardCharsets.UTF_8));}call.resolve();return;}
 if(a.equals("write")){JSObject data=call.getObject("data");if(data==null||!data.has("board")||!data.has("config"))throw new IOException("Invalid workspace.");Uri old=workspace(false);if(old!=null){Uri backup=document("Vellum.workspace.json.bak",true);try(InputStream in=getContext().getContentResolver().openInputStream(old);OutputStream out=getContext().getContentResolver().openOutputStream(backup,"wt")){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)out.write(b,0,n);}}Uri u=workspace(true);try(OutputStream out=getContext().getContentResolver().openOutputStream(u,"wt")){out.write(data.toString().getBytes(StandardCharsets.UTF_8));}call.resolve();return;}
 String id=call.getString("data","");String saved=prefs().getString("file-"+id,null);if(saved==null)throw new IOException("Link this file again to grant access.");Uri u=Uri.parse(saved);
 if(a.equals("reveal")){Intent i=new Intent(Intent.ACTION_VIEW);i.setDataAndType(u,getContext().getContentResolver().getType(u));i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);getActivity().startActivity(Intent.createChooser(i,"Open original with Files"));call.resolve();return;}
 if(a.equals("filePreview")){r.put("name",name(u));String type=getContext().getContentResolver().getType(u);if(type!=null&&type.startsWith("image/")){try(InputStream in=getContext().getContentResolver().openInputStream(u);ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] bytes=new byte[8192];int n;while((n=in.read(bytes))!=-1){if(out.size()+n>4*1024*1024)throw new IOException("Image is too large to preview.");out.write(bytes,0,n);}r.put("kind","image");r.put("text","data:"+type+";base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP));}}else if((type!=null&&type.startsWith("text/"))||name(u).matches(".*\\.(md|json|csv|nlm)$")){r.put("kind","text");r.put("text",read(u,4*1024*1024));}else{r.put("kind","unsupported");r.put("text","No built-in preview. Open the original in Files.");}call.resolve(r);return;}throw new IOException("Unsupported file operation.");
 }catch(Exception e){call.reject(e instanceof android.content.ActivityNotFoundException?"Open Android folder picker: the system Files / DocumentsUI app is unavailable. Enable the system file picker, then return to Vellum and tap Grant folder access.":accessStage+": "+e.getClass().getSimpleName()+": "+e.getMessage(),e);}}
 @ActivityCallback private void folderChosen(PluginCall call,ActivityResult result){
  if(call==null)return;
  if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){call.resolve(new JSObject().put("cancelled",true));return;}
  try{
   Uri selected=result.getData().getData();
   accessStage="Persist folder permission";
   if(selected==null||!DocumentsContract.isTreeUri(selected))throw new IOException("Android did not return a folder URI. Choose a subfolder inside Documents.");
   int required=Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
   int granted=result.getData().getFlags()&required;
   if(granted!=required)throw new SecurityException("The folder picker returned read-only or missing access. Choose a writable Documents subfolder and tap Use this folder, then Allow.");
   getContext().getContentResolver().takePersistableUriPermission(selected,granted);
   candidateFolder=selected;
   JSObject status=folderAccess(false);
   if(!status.optBoolean("available"))throw new IOException(status.optString("error","Could not verify saved folder access."));
   status.put("existing",JSONObject.NULL);call.resolve(status);
  }catch(Exception e){candidateFolder=null;call.reject(accessStage+": "+e.getClass().getSimpleName()+": "+e.getMessage(),e);}
 }
 @ActivityCallback private void fileChosen(PluginCall call,ActivityResult result){if(call==null)return;if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null){call.resolve();return;}try{Uri u=result.getData().getData();getContext().getContentResolver().takePersistableUriPermission(u,Intent.FLAG_GRANT_READ_URI_PERMISSION);String id=call.getString("data",UUID.randomUUID().toString());prefs().edit().putString("file-"+id,u.toString()).apply();JSObject r=new JSObject();r.put("id",id);r.put("name",name(u));call.resolve(r);}catch(Exception e){call.reject(e.getMessage(),e);}}
}
