/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("dist"),
  types = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".json": "application/json",
    ".ogg": "audio/ogg",
    ".mp3": "audio/mpeg",
    ".webmanifest": "application/manifest+json",
    ".apk": "application/vnd.android.package-archive",
    ".exe": "application/vnd.microsoft.portable-executable",
    ".txt": "text/plain",
  };
http
  .createServer(async (req, res) => {
    try {
      if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405);
        res.end();
        return;
      }
      const url = new URL(req.url, "http://localhost"),
        name = decodeURIComponent(url.pathname);
      let file = path.resolve(root, "." + name),
        status = 200;
      if (!file.startsWith(root + path.sep) && file !== root) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (["/", "/app", "/demo", "/roadmap"].includes(name)) file = path.join(root, "index.html");
      else {
        try {
          const info = await stat(file);
          if (!info.isFile()) throw Error();
        } catch {
          if (path.extname(name)) {
            res.writeHead(404);
            res.end("Not found");
            return;
          }
          file = path.join(root, "404.html");
          status = 404;
        }
      }
      const info = await stat(file);
      const media = [".ogg", ".mp3"].includes(path.extname(file));
      let start = 0,
        end = info.size - 1;
      const headers = {
        "Content-Type": types[path.extname(file)] || "application/octet-stream",
        "Content-Length": info.size,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": name.startsWith("/assets/")
          ? "public,max-age=31536000,immutable"
          : "no-cache",
        ...(media ? { "Accept-Ranges": "bytes" } : {}),
      };
      if (media && req.headers.range) {
        const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (!range || (!range[1] && !range[2])) {
          res.writeHead(416, { "Content-Range": `bytes */${info.size}` });
          res.end();
          return;
        }
        start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
        end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
        if (start >= info.size || end < start) {
          res.writeHead(416, { "Content-Range": `bytes */${info.size}` });
          res.end();
          return;
        }
        headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
        headers["Content-Length"] = end - start + 1;
        status = 206;
      }
      res.writeHead(status, headers);
      if (req.method === "HEAD") res.end();
      else createReadStream(file, { start, end }).pipe(res);
    } catch {
      res.writeHead(400);
      res.end("Bad request");
    }
  })
  .listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
    console.log("Vellum website and app: http://0.0.0.0:" + (process.env.PORT || 3000)),
  );
