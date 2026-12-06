import { copyFile, mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("public/downloads", { recursive: true });
const releases = [];
for (const item of [
  {
    platform: "windows",
    source: "release/Vellum-2.1.0-Windows-x64-Setup.exe",
    file: "Vellum-2.1.0-Windows-x64-Setup.exe",
    label: "Windows x64 installer",
    notice:
      "Unsigned preview installer. Windows may show SmartScreen. Not yet tested on a physical Windows device.",
  },
  {
    platform: "android",
    source: "android/app/build/outputs/apk/debug/app-debug.apk",
    file: "Vellum-2.1.0-Android-preview.apk",
    label: "Android preview APK",
    notice:
      "Development-signed preview APK. Allow installation from this source. Not yet tested on a physical Android device.",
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
await writeFile(
  "public/downloads/releases.json",
  JSON.stringify({ version: "2.1.0", releases }, null, 2) + "\n",
);
await writeFile(
  "public/downloads/SHA256SUMS.txt",
  releases.map((item) => `${item.sha256}  ${item.file.split("/").at(-1)}`).join("\n") + "\n",
);
console.log("Published verified files: " + releases.map((item) => item.platform).join(", "));
