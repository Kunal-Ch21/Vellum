import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
const root = path.resolve('out');
const files = {};
async function walk(dir) {
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) await walk(full);
    else {
      const rel = '/' + path.relative(root, full).split(path.sep).join('/');
      if (rel.startsWith('/app/version/') || rel === '/sw.js') continue;
      files[rel] = createHash('sha256')
        .update(await readFile(full))
        .digest('hex');
    }
  }
}
await walk(root);
const manifest = JSON.stringify({ version: String(Date.now()), files }, null, 2);
for (const base of ['public', 'out']) {
  await mkdir(`${base}/app/version`, { recursive: true });
  await writeFile(`${base}/app/version/index.json`, manifest);
  await writeFile(`${base}/app/version/index.html`, manifest);
}
console.log(
  `Vellum version manifest: ${Object.keys(files).length} integrity-checked files → /app/version`,
);
