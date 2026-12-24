/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
package com.kcstudio.vellum;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfDocument;
import android.os.Bundle;
import android.os.Handler;
import android.util.Base64;
import android.widget.Toast;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.os.Looper;
import org.json.JSONArray;
import org.json.JSONObject;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.*;

/** Direct PdfDocument compositor + SAF destination; no printer service or print dialog. */
@CapacitorPlugin(name="VellumPdf")
public class VellumPdfPlugin extends Plugin {
 private File pending;
 private WebView renderer;
 private String pendingToken;
 private boolean awaitingPicker;
 private PdfSpoolStore spool;
 private final ExecutorService io=Executors.newSingleThreadExecutor();
 private synchronized PdfSpoolStore store() throws IOException {if(spool==null)spool=new PdfSpoolStore(getContext().getCacheDir());return spool;}
 private interface IoTask {void run() throws Exception;}
 private void background(PluginCall call,IoTask task){io.execute(()->{try{task.run();}catch(Exception|OutOfMemoryError error){call.reject("PDF export could not complete. Try fewer image-heavy notes or another destination.");}});}

 private PluginCall active;
 private final Handler handler=new Handler(Looper.getMainLooper());
 private final Runnable timeout=()->fail("PDF conversion timed out. Try exporting fewer notes.");
 @PluginMethod public void renderPdf(PluginCall call){
  getActivity().runOnUiThread(()->{
   if(active!=null){call.reject("A PDF is already being saved.");return;}
   String html=call.getString("html");
   if(html==null||html.length()>32*1024*1024){call.reject("Invalid PDF document.");return;}
   active=call;
   try{
    pendingToken=store().create(0);pending=store().file(pendingToken);
    renderer=new WebView(getActivity());
    renderer.setBackgroundColor(Color.TRANSPARENT);
    renderer.setLayerType(android.view.View.LAYER_TYPE_SOFTWARE,null);
    // Only our native evaluateJavascript layout probe executes. The document CSP
    // forbids scripts, connections and external resources; imports are sanitized.
    renderer.getSettings().setJavaScriptEnabled(true);
    renderer.getSettings().setTextZoom(100);
    renderer.getSettings().setOffscreenPreRaster(false);
    renderer.getSettings().setCacheMode(android.webkit.WebSettings.LOAD_NO_CACHE);
    renderer.getSettings().setUseWideViewPort(true);
    renderer.getSettings().setLoadWithOverviewMode(false);
    renderer.setInitialScale(100);
    renderer.getSettings().setAllowFileAccess(false);
    renderer.getSettings().setAllowContentAccess(false);
    renderer.getSettings().setBlockNetworkLoads(true);
    renderer.setWebViewClient(new WebViewClient(){
     private boolean ready=false;
     @Override public void onPageFinished(WebView view,String url){if(ready||active==null)return;ready=true;handler.postDelayed(()->convert(call),150);}
    });
        renderer.measure(android.view.View.MeasureSpec.makeMeasureSpec(pdfViewportWidth(),android.view.View.MeasureSpec.EXACTLY),android.view.View.MeasureSpec.makeMeasureSpec(pdfViewportHeight(1050),android.view.View.MeasureSpec.EXACTLY));
    renderer.layout(0,0,pdfViewportWidth(),pdfViewportHeight(1050));
    handler.postDelayed(timeout,90000);
    renderer.loadDataWithBaseURL(null,html.replace("<head>","<head><meta name=\"viewport\" content=\"width=720,initial-scale=1\">"),"text/html","UTF-8",null);
    call.getData().remove("html");
   }catch(Exception|OutOfMemoryError e){fail("PDF conversion could not start. Try exporting fewer image-heavy notes.");}
  });
 }
 // WebView measure/layout uses physical pixels, while the HTML viewport and
 // pagination probe use CSS pixels. Keeping 720 physical pixels on a 2x/3x
 // phone made the document occupy only half/a third of the exported page.
 private int pdfViewportWidth(){return PdfViewport.width(getContext().getResources().getDisplayMetrics().density);}
 private int pdfViewportHeight(int cssHeight){return PdfViewport.pixels(cssHeight,getContext().getResources().getDisplayMetrics().density);}
 private void convert(PluginCall call){
  if(active!=call||renderer==null)return;
  // Collect rendered line/row/image boxes. Page boundaries move into whitespace
  // rather than cutting normal text lines and ordinary table rows in half.
  String probe="(()=>{if(document.fonts.status!=='loaded'||[...document.images].some(i=>!i.complete))return null;const d=document.documentElement,b=document.body;let spans=[];const add=r=>{if(r.height>0&&r.height<1050)spans.push([r.top+scrollY,r.bottom+scrollY]);};const walker=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);while(walker.nextNode()){if(!walker.currentNode.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(walker.currentNode);for(const r of range.getClientRects())add(r);}for(const e of b.querySelectorAll('img,tr,h1,h2,h3'))add(e.getBoundingClientRect());return JSON.stringify({height:Math.max(d.scrollHeight,b.scrollHeight),width:d.clientWidth,links:[...b.querySelectorAll('a[href]')].flatMap(a=>[...a.getClientRects()].map(r=>({href:a.getAttribute('href'),left:r.left,right:r.right,top:r.top+scrollY,bottom:r.bottom+scrollY}))),destinations:[...b.querySelectorAll('article[id]')].map(a=>({name:a.id,top:a.getBoundingClientRect().top+scrollY})),starts:[...b.querySelectorAll('article')].slice(1).map(e=>e.getBoundingClientRect().top+scrollY),spans});})()";
  renderer.evaluateJavascript(probe,result->{
   if(active!=call||renderer==null)return;
   if(result==null||result.equals("null")){handler.postDelayed(()->convert(call),100);return;}
   try{
    String json=new org.json.JSONTokener(result).nextValue().toString();
    JSONObject layout=new JSONObject(json);double width=layout.getDouble("width"),height=layout.getDouble("height");
    if(Math.abs(width-PdfViewport.CSS_WIDTH)>2||height<1||height>3000000)throw new IOException("Document is too large");
    JSONArray linkRects=layout.getJSONArray("links"),targets=layout.getJSONArray("destinations"),links=new JSONArray(),destinations=new JSONArray();
    JSONArray starts=layout.getJSONArray("starts");
    JSONArray spans=layout.getJSONArray("spans");float scale=(float)(523.0/width);double maxHeight=770.0/scale;
    float nativePerCss=(float)(renderer.getWidth()/width);
    // Keep a bounded viewport. Expanding a software WebView to the entire note
    // can allocate a huge backing surface and freeze low-memory phones.
    int viewportHeight=(int)Math.ceil(maxHeight*nativePerCss)+4;
    renderer.measure(android.view.View.MeasureSpec.makeMeasureSpec(pdfViewportWidth(),android.view.View.MeasureSpec.EXACTLY),android.view.View.MeasureSpec.makeMeasureSpec(viewportHeight,android.view.View.MeasureSpec.EXACTLY));
    renderer.layout(0,0,pdfViewportWidth(),viewportHeight);
    RenderJob job=new RenderJob(call,width,height,scale,nativePerCss,maxHeight,linkRects,targets,starts,spans);
    handler.post(()->renderPage(job));
   }catch(Exception|OutOfMemoryError e){fail("PDF conversion failed. Try exporting fewer notes.");}
  });
 }
 private RenderJob currentJob;
 private class RenderJob {
  final PluginCall call;final double width,height,maxHeight;final float scale,nativePerCss;
  final JSONArray linkRects,targets,starts,spans,links=new JSONArray(),destinations=new JSONArray();
  final PdfDocument pdf=new PdfDocument();double top=0;int pageNumber=0;boolean closed=false;volatile boolean writing=false;
  RenderJob(PluginCall c,double w,double h,float s,float n,double m,JSONArray l,JSONArray t,JSONArray st,JSONArray sp){call=c;width=w;height=h;scale=s;nativePerCss=n;maxHeight=m;linkRects=l;targets=t;starts=st;spans=sp;currentJob=this;}
  void close(){if(!closed){closed=true;pdf.close();}}
 }
 private void renderPage(RenderJob job){
  if(active!=job.call||renderer==null){job.close();return;}
  // Scroll the bounded viewport to each page. Translating the Canvas alone
  // leaves later pages outside Chromium's visible rendering tiles.
  renderer.scrollTo(0,(int)Math.floor(job.top*job.nativePerCss));
  handler.postDelayed(()->drawPage(job),32);
 }
 private void drawPage(RenderJob job){
  if(active!=job.call||renderer==null){job.close();return;}
  try{
   if(++job.pageNumber>500)throw new IOException("Export fewer notes at once (500 page limit).");
   double top=job.top,bottom=Math.min(job.height,top+job.maxHeight);
   for(int i=0;i<job.starts.length();i++){double start=job.starts.getDouble(i);if(start>top+.5&&start<bottom)bottom=start;}
   if(bottom<job.height)for(int pass=0;pass<4;pass++){
    double safe=bottom;
    for(int i=0;i<job.spans.length();i++){JSONArray box=job.spans.getJSONArray(i);double start=box.getDouble(0),end=box.getDouble(1);if(start<bottom-.2&&end>bottom+.2&&start>top+job.maxHeight*.3)safe=Math.min(safe,start);}
    if(safe==bottom)break;bottom=safe;
   }
   for(int i=0;i<job.linkRects.length();i++){
    JSONObject link=job.linkRects.getJSONObject(i);double y1=Math.max(top,link.getDouble("top")),y2=Math.min(bottom,link.getDouble("bottom"));
    if(y2>y1){JSONArray rect=new JSONArray().put(36+link.getDouble("left")*job.scale).put(842-36-(y2-top)*job.scale).put(36+link.getDouble("right")*job.scale).put(842-36-(y1-top)*job.scale);job.links.put(new JSONObject().put("page",job.pageNumber-1).put("href",link.getString("href")).put("rect",rect));}
   }
   for(int i=0;i<job.targets.length();i++){JSONObject target=job.targets.getJSONObject(i);double y=target.getDouble("top");if(y>=top&&y<bottom)job.destinations.put(new JSONObject().put("name",target.getString("name")).put("page",job.pageNumber-1).put("x",36).put("y",842-36-(y-top)*job.scale));}
   PdfDocument.Page page=job.pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,job.pageNumber).create());
   Canvas canvas=page.getCanvas();canvas.save();canvas.translate(36,36);canvas.scale(job.scale/job.nativePerCss,job.scale/job.nativePerCss);canvas.clipRect(0,0,renderer.getWidth(),(float)(bottom-top)*job.nativePerCss);canvas.translate(0,-(float)top*job.nativePerCss);
   // WebView's software canvas holder applies its own positive scroll
   // correction; draw() uses document coordinates even after scrollTo().
   renderer.draw(canvas);canvas.restore();job.pdf.finishPage(page);job.top=bottom;
   JSObject progress=new JSObject();progress.put("page",job.pageNumber);progress.put("phase","rendering");notifyListeners("pdfProgress",progress);
   if(bottom<job.height){handler.postDelayed(()->renderPage(job),16);return;}
   closeRenderer();handler.removeCallbacks(timeout);
   // Only file metadata crosses the bridge. Never retain a whole-PDF base64
   // string while Android serializes the pending destination-picker Activity.
   File output=pending;String token=pendingToken;job.writing=true;
   io.execute(()->{
    try{
     try(OutputStream out=new BufferedOutputStream(new FileOutputStream(output))){job.pdf.writeTo(out);}job.close();
     store().seal(token,output.length());
     JSObject resultData=new JSObject();resultData.put("token",token);resultData.put("byteLength",output.length());resultData.put("links",job.links);resultData.put("destinations",job.destinations);
     getActivity().runOnUiThread(()->{if(active==job.call){pending=null;pendingToken=null;currentJob=null;job.call.resolve(resultData);cleanup();}});
    }catch(Exception|OutOfMemoryError error){job.close();getActivity().runOnUiThread(()->fail("PDF could not be completed. Try exporting fewer image-heavy notes."));}
   });
  }catch(Exception|OutOfMemoryError error){job.close();fail("PDF conversion failed. Try exporting fewer notes.");}
 }
 @PluginMethod public void readPdfChunk(PluginCall call){background(call,()->{
  byte[] bytes=store().read(call.getString("token"),call.getInt("offset",0),call.getInt("length",0));
  JSObject result=new JSObject();result.put("base64",Base64.encodeToString(bytes,Base64.NO_WRAP));call.resolve(result);
 });}
 @PluginMethod public void beginPdfSave(PluginCall call){background(call,()->{
  JSObject result=new JSObject();result.put("token",store().create(call.getInt("byteLength",0)));call.resolve(result);
 });}
 @PluginMethod public void appendPdfChunk(PluginCall call){background(call,()->{
  String encoded=call.getString("base64","");
  if(encoded.length()>PdfSpoolStore.CHUNK_BYTES*4/3+4)throw new IOException("Oversized PDF chunk");
  byte[] bytes=Base64.decode(encoded,Base64.DEFAULT);
  long offset=store().append(call.getString("token"),call.getInt("offset",0),bytes);
  JSObject result=new JSObject();result.put("offset",offset);call.resolve(result);
 });}
 @PluginMethod public void sealPdf(PluginCall call){background(call,()->{store().seal(call.getString("token"),call.getInt("byteLength",0));call.resolve();});}
 @PluginMethod public void releasePdf(PluginCall call){background(call,()->{
  String token=call.getString("token");if(!token.equals(pendingToken))store().release(token);call.resolve();
 });}
 @PluginMethod public void savePreparedPdf(PluginCall call){
  getActivity().runOnUiThread(()->{
   if(active!=null){call.reject("A PDF is already being saved.");return;}
   active=call;
   io.execute(()->{
    try{
     String token=call.getString("token");File file=store().file(token);store().seal(token,file.length());
     String name=call.getString("fileName","Vellum notes.pdf").replace('/','_').replace('\\','_');
     if(!name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf"))name+=".pdf";
     final String safeName=name;
     getActivity().runOnUiThread(()->{
      if(active!=call)return;
      pending=file;pendingToken=token;awaitingPicker=true;
      // Bridge.saveInstanceState also stores call.data. Keep that tiny even
      // if a stale renderer accidentally included old payload properties.
      call.getData().remove("base64");call.getData().remove("html");
      Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_TITLE,safeName);
      try{startActivityForResult(call,intent,"destination");}catch(Exception error){awaitingPicker=false;fail("The destination picker could not open. Please try again.");}
     });
    }catch(Exception|OutOfMemoryError error){getActivity().runOnUiThread(()->fail("PDF could not be prepared for saving. Please try again."));}
   });
  });
 }
 @ActivityCallback private void destination(PluginCall call,ActivityResult result){
  awaitingPicker=false;
  if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null||result.getData().getData()==null){if(call!=null){JSObject out=new JSObject();out.put("cancelled",true);call.resolve(out);}cleanup();return;}
  android.net.Uri uri=result.getData().getData();File file=pending;
  io.execute(()->{
   String failure=null;
   try{
    if(file==null||!file.isFile())throw new IOException("Prepared PDF unavailable");
    try(OutputStream out=getContext().getContentResolver().openOutputStream(uri,"wt")){PdfSpoolStore.copy(file,out);}
   }catch(Exception|OutOfMemoryError error){failure="PDF could not be saved to that destination. Try another folder.";}
   final String message=failure;
   getActivity().runOnUiThread(()->{
    if(message!=null){if(call!=null)call.reject(message);else Toast.makeText(getContext(),message,Toast.LENGTH_LONG).show();}
    else if(call!=null){JSObject out=new JSObject();out.put("cancelled",false);call.resolve(out);}
    else Toast.makeText(getContext(),"PDF saved",Toast.LENGTH_LONG).show();
    cleanup();
   });
  });
 }
 // SAF can recreate the Activity. Persist only an opaque cache token, not PDF
 // bytes/HTML, and keep the file alive until its restored callback completes.
 @Override protected Bundle saveInstanceState(){Bundle state=new Bundle();if(awaitingPicker&&pendingToken!=null)state.putString("pdfToken",pendingToken);return state;}
 @Override protected void restoreState(Bundle state){
  String token=state.getString("pdfToken");
  if(token!=null)try{File file=store().file(token);if(file.isFile()){pendingToken=token;pending=file;awaitingPicker=true;}}catch(IOException ignored){/* The cache may have been cleared by Android. */}
 }
 private void closeRenderer(){if(renderer!=null){renderer.stopLoading();renderer.destroy();renderer=null;}}
 private void cleanup(){
  handler.removeCallbacksAndMessages(null);closeRenderer();
  if(currentJob!=null){if(!currentJob.writing)currentJob.close();currentJob=null;}
  if(pending!=null&&!awaitingPicker){pending.delete();pending=null;pendingToken=null;}
  active=null;
 }
 private void fail(String message){awaitingPicker=false;if(active!=null)active.reject(message);cleanup();}
 @Override protected void handleOnDestroy(){cleanup();io.shutdown();}
}
