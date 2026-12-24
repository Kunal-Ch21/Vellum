/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const assets = [
  "/",
  "/app",
  "/demo",
  "/roadmap",
  "/index.html",
  "/mark.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
];
async function walk(path) {
  for (const file of await readdir("dist" + path, { withFileTypes: true })) {
    const url = path + "/" + file.name;
    if (file.isDirectory()) await walk(url);
    else assets.push(url);
  }
}
// The AI engine loads its runtime from /ort/, so the bundler's second copy is dead weight.
for (const file of await readdir("dist/assets"))
  if (/^ort-.*\.wasm$/.test(file)) await unlink("dist/assets/" + file);
await walk("/assets");
await walk("/fonts");
await walk("/audio");
const hash = createHash("sha256");
for (const url of assets.filter(
  (u) => u !== "/" && u !== "/app" && u !== "/demo" && u !== "/roadmap",
))
  hash.update(await readFile("dist" + url));
const cache = "vellum-" + hash.digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const CACHE=${JSON.stringify(cache)},ASSETS=${JSON.stringify(assets)};self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));});self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('vellum-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==location.origin)return;if(url.pathname.startsWith('/audio/')){event.respondWith(audioResponse(event.request,url.pathname));return;}if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>caches.match('/index.html')));return;}event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});`,
);
await writeFile("dist/404.html", await readFile("dist/index.html"));
const audioRangeHandler = `
async function audioResponse(request,path){
 const cached=await caches.match(path);if(!cached)return fetch(request);
 const range=request.headers.get('range');if(!range)return cached;
 const bytes=await cached.arrayBuffer(),total=bytes.byteLength;
 const match=/^bytes=(\\d*)-(\\d*)$/.exec(range);
 if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
 const start=match[1]?Number(match[1]):Math.max(0,total-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(Number(match[2]),total-1):total-1;
 if(start>=total||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});
 return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'application/octet-stream','Content-Range':'bytes '+start+'-'+end+'/'+total,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
}`;
await writeFile("dist/sw.js", (await readFile("dist/sw.js", "utf8")) + audioRangeHandler);
console.log("Offline shell generated: " + assets.length + " local assets.");
