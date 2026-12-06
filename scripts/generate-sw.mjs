import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const assets = [
  "/",
  "/app",
  "/demo",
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
await walk("/assets");
await walk("/fonts");
const hash = createHash("sha256");
for (const url of assets.filter((u) => u !== "/" && u !== "/app" && u !== "/demo"))
  hash.update(await readFile("dist" + url));
const cache = "vellum-" + hash.digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const CACHE=${JSON.stringify(cache)},ASSETS=${JSON.stringify(assets)};self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));});self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('vellum-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/downloads/'))return;if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(()=>caches.match('/index.html')));return;}event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));});`,
);
await writeFile("dist/404.html", await readFile("dist/index.html"));
console.log("Offline shell generated: " + assets.length + " local assets.");
