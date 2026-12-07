/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { packWorkspace } from "../src/lib/vlm-package.ts";
import { _electron as electron, expect } from "@playwright/test";
import { mkdtemp, writeFile, readFile, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
const dir = await mkdtemp(path.join(os.tmpdir(), "vellum-assoc-")),
  file = path.join(dir, "sample.vlm");
await writeFile(
  file,
  Buffer.from(
    await packWorkspace({
      format: "vellum-workspace",
      version: "v6",
      board: DEMO_BOARD,
      config: {},
    }).arrayBuffer(),
  ),
);
await mkdir(dir + "/profile", { recursive: true });
await writeFile(
  dir + "/Vellum.workspace.json",
  JSON.stringify({
    version: "v6",
    board: {
      ...structuredClone(DEMO_BOARD),
      tasks: {},
      edges: [],
      columns: { todo: [], inprogress: [], done: [] },
    },
    config: {},
  }),
);
await writeFile(
  dir + "/profile/workspace-location.json",
  JSON.stringify({ folder: dir, files: {} }),
);
let app;
try {
  app = await electron.launch({
    args: ["--no-sandbox", `--user-data-dir=${dir}/profile`, "desktop", file],
  });
  const p = await app.firstWindow();
  await expect(p.getByRole("dialog", { name: "Open Vellum workspace", exact: true })).toBeVisible();
  await expect(p.locator(".nb-note")).toHaveCount(0);
  await p.getByRole("button", { name: "Import notes", exact: true }).click();
  await expect(p.locator(".nb-note")).toHaveCount(5);
  await p.evaluate(() => window.vellumFlush());
  await expect
    .poll(async () => {
      try {
        return (await readdir(dir + "/sample")).filter((f) => f.endsWith(".nlm")).length;
      } catch {
        return 0;
      }
    })
    .toBe(5);
  await expect(p.getByRole("button", { name: "Choose folder", exact: true })).toHaveCount(0);
  console.log(
    "PASS Electron ZIP .vlm launch: one additive Import action, no replacement; package imported as separate top-level folder with five .nlm files.",
  );
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
