// Writes release-assets/update.json (read by installed apps) from the built installers.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
const { releases } = JSON.parse(await readFile("releases.json", "utf8"));
const { version, build } = releases[0];
const base = `https://github.com/Kunal-Ch21/Vellum/releases/download/v${version}/`;
const update = { version, build };
const sums = [];
for (const name of await readdir("release-assets")) {
  // Not "android": installs up to 1.7.0 read that name, and were signed with keys this APK may not match.
  const platform = name.endsWith(".exe") ? "windows" : name.endsWith(".apk") ? "androidNext" : null;
  if (!platform) continue;
  const bytes = await readFile(`release-assets/${name}`);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  update[platform] = { version, build, url: base + name, bytes: bytes.length, sha256 };
  sums.push(`${sha256}  ${name}`);
}
if (!sums.length) throw Error("No installers were built.");
await writeFile("release-assets/update.json", JSON.stringify(update, null, 2) + "\n");
await writeFile("release-assets/SHA256SUMS.txt", sums.join("\n") + "\n");
