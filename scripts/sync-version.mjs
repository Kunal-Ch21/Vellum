// Copies the newest version in releases.json into the files that must carry it.
import { readFile, writeFile } from "node:fs/promises";
const { releases } = JSON.parse(await readFile("releases.json", "utf8"));
const { version, build } = releases[0];
if (!/^\d+\.\d+\.\d+$/.test(version) || !Number.isSafeInteger(build))
  throw Error(
    "The first entry of releases.json needs a version such as 2.0.2 and a whole-number build.",
  );
async function update(file, change) {
  const data = JSON.parse(await readFile(file, "utf8"));
  change(data);
  const next = JSON.stringify(data, null, 2) + "\n";
  if (next !== (await readFile(file, "utf8"))) await writeFile(file, next);
}
await update("package.json", (p) => (p.version = version));
await update("package-lock.json", (p) => (p.version = p.packages[""].version = version));
await update("desktop/package.json", (p) => Object.assign(p, { version, vellumBuild: build }));
