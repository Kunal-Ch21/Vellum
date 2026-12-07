/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createRequire } from "node:module";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url),
  dir = await mkdtemp(path.join(os.tmpdir(), "vellum-updates-"));
let invoke, manifest;
const realFetch = global.fetch,
  realTimer = global.setTimeout;
const url = "https://github.com/Kunal-Ch21/Vellum/releases/download/v1.0.0/";
global.setTimeout = () => ({ unref() {} });
global.fetch = async (address) => ({
  ok: true,
  json: async () =>
    String(address).includes("api.github.com")
      ? [
          {
            draft: false,
            prerelease: true,
            assets: [
              {
                name: "update.json",
                browser_download_url: "https://example.invalid/preview-update.json",
              },
            ],
          },
          {
            draft: false,
            assets: [{ name: "update.json", browser_download_url: url + "update.json" }],
          },
        ]
      : manifest,
});
try {
  require("../desktop/updates.cjs")({
    app: { getPath: () => dir },
    ipcMain: { handle: (_, fn) => (invoke = fn) },
    dialog: {},
    trusted: (e) => e.safe,
  });
  await assert.rejects(() => invoke({}, "status"), /Untrusted/);
  const good = {
    version: "1.0.0",
    build: 2026120508,
    windows: {
      url: url + "Vellum-1.0.0-Windows-x64-Setup.exe",
      bytes: 10000000,
      sha256: "a".repeat(64),
    },
  };
  manifest = structuredClone(good);
  assert.equal((await invoke({ safe: true }, "check")).phase, "available");
  for (const [field, value] of [
    ["url", "https://attacker.invalid/Vellum-evil.exe"],
    ["bytes", 999],
    ["bytes", 500000001],
    ["sha256", "bad"],
  ]) {
    manifest = structuredClone(good);
    manifest.windows[field] = value;
    assert.equal((await invoke({ safe: true }, "check")).phase, "error", field);
  }
  manifest = { ...good, build: 2026120507 };
  assert.equal((await invoke({ safe: true }, "check")).phase, "current");
  console.log(
    "PASS Windows updater validation: trusted sender, repo-only asset URLs, platform envelope, stable-only discovery, newer/current internal revisions (independent of public version), invalid size/hash rejection. No real installer or network publication was exercised.",
  );
} finally {
  global.fetch = realFetch;
  global.setTimeout = realTimer;
  await rm(dir, { recursive: true, force: true });
}
