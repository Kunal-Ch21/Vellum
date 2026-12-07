/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { copyFile, mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("public/downloads", { recursive: true });
const releases = [];
for (const item of [
  {
    platform: "windows",
    source: "release/Vellum-1.0.0-Windows-x64-Setup.exe",
    file: "Vellum-1.0.0-Windows-x64-Setup.exe",
    label: "Windows x64 installer",
    notice:
      "Unsigned installer. Windows may show SmartScreen. Not yet tested on a physical Windows device.",
  },
  {
    platform: "android",
    source: "android/app/build/outputs/apk/debug/app-debug.apk",
    file: "Vellum-1.0.0-Android.apk",
    label: "Android APK",
    notice:
      "Development-signed APK. Allow installation from this source. Not yet tested on a physical Android device.",
  },
]) {
  try {
    const info = await stat(item.source);
    if (info.size < 1000000) throw Error("Incomplete build");
    const bytes = await readFile(item.source);
    const target = "public/downloads/" + item.file;
    await copyFile(item.source, target);
    const { source, ...metadata } = item;
    releases.push({
      ...metadata,
      file: "/downloads/" + item.file,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
  } catch (error) {
    console.warn(`No publishable ${item.platform} build: ${error.message}`);
  }
}
const local = { version: "1.0.0", releases };
const hosted = {
  ...local,
  releases: releases.map((r) => ({
    ...r,
    file:
      "https://github.com/Kunal-Ch21/Vellum/releases/download/v1.0.0/" +
      r.file.split("/").at(-1),
  })),
};
await mkdir("deployment", { recursive: true });
for (const file of ["deployment/releases.json", "deployment/releases.github.json"])
  await writeFile(file, JSON.stringify(hosted, null, 2) + "\n");
await writeFile(
  "public/downloads/releases.json",
  JSON.stringify(process.argv.includes("--local") ? local : hosted, null, 2) + "\n",
);
const update = { version: "1.0.0", build: 2026120507 };
for (const item of hosted.releases)
  update[item.platform] = { url: item.file, bytes: item.bytes, sha256: item.sha256 };
await writeFile("public/downloads/update.json", JSON.stringify(update, null, 2) + "\n");
await writeFile(
  "public/downloads/SHA256SUMS.txt",
  releases.map((item) => `${item.sha256}  ${item.file.split("/").at(-1)}`).join("\n") + "\n",
);
console.log(
  "Prepared verified release files (not uploaded): " +
    releases.map((item) => item.platform).join(", "),
);
