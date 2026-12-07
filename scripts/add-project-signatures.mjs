/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const repository = "https://github.com/Kunal-Ch21/Vellum";
const marker = "Vellum project attribution";
const lines = [
  marker,
  "Project maintainer: KUNAL CHERALA",
  `Canonical repository: ${repository}`,
  "Third-party notices and licenses remain applicable.",
];
const files = new Set(
  execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean),
);
files.add("scripts/add-project-signatures.mjs");
const check = process.argv.includes("--check");
let changed = 0;
for (const file of ["package.json", "desktop/package.json"]) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  if (data.repository?.url !== repository + ".git") {
    changed++;
    if (!check) {
      data.repository = { type: "git", url: repository + ".git" };
      writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
    }
  }
}

for (const file of files) {
  if (/\.gen\.[cm]?[jt]sx?$/.test(file)) continue;
  const ownSource =
    file.startsWith("src/") && !file.startsWith("src/components/ui/") && /\.(tsx?|css)$/.test(file);
  const ownDesktop = file.startsWith("desktop/") && /\.(cjs|mjs|nsh)$/.test(file);
  const ownScripts = file.startsWith("scripts/") && /\.(mjs|cjs|py)$/.test(file);
  const ownAndroid =
    file.startsWith("android/app/src/main/java/com/kcstudio/vellum/") && file.endsWith(".java");
  const entry = [
    "vite.config.ts",
    "vitest.config.ts",
    "capacitor.config.ts",
    "eslint.config.js",
    "index.html",
    "README.md",
    "WEBSITE-COLLAGE.md",
  ].includes(file);
  if (!(ownSource || ownDesktop || ownScripts || ownAndroid || entry)) continue;
  let text = readFileSync(file, "utf8");
  if (
    /^(?:#![^\n]*\n|<!doctype[^\n]*\n)?(?:\/\*!|<!--|# |; )/i.test(text) &&
    text.slice(0, 400).includes(marker)
  )
    continue;
  const ext = file.split(".").pop();
  let header;
  if (["md", "html"].includes(ext)) header = "<!--\n" + lines.join("\n") + "\n-->\n";
  else if (ext === "py") header = lines.map((l) => "# " + l).join("\n") + "\n";
  else if (ext === "nsh") header = lines.map((l) => "; " + l).join("\n") + "\n";
  else header = "/*!\n" + lines.map((l) => " * " + l).join("\n") + "\n */\n";
  if (!check) {
    if (text.startsWith("#!")) {
      const end = text.indexOf("\n") + 1;
      text = text.slice(0, end) + header + text.slice(end);
    } else if (/^<!doctype[^>]*>/i.test(text)) {
      const end = text.indexOf(">") + 1;
      text = text.slice(0, end) + "\n" + header + text.slice(end).replace(/^\n/, "");
    } else text = header + text;
    writeFileSync(file, text);
  }
  changed++;
}
console.log(
  check
    ? `Missing project attribution entries: ${changed}`
    : `Added project attribution entries: ${changed}`,
);
if (check && changed) process.exitCode = 1;
