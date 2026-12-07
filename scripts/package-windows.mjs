/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { spawnSync } from "node:child_process";
// 7-Zip's latest ultra preset can need gigabytes. Solid level 5 is deliberately
// memory-bounded while still using a much larger dictionary than delta packages.
const result = spawnSync(
  process.execPath,
  ["node_modules/electron-builder/cli.js", "--win", "nsis", "--x64", ...process.argv.slice(2)],
  { stdio: "inherit", env: { ...process.env, ELECTRON_BUILDER_COMPRESSION_LEVEL: "5" } },
);
if (result.error) throw result.error;
process.exit(result.status ?? 1);
