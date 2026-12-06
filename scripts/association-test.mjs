import { packWorkspace } from "../src/lib/vlm-package.ts";
import { _electron as electron, expect } from "@playwright/test";
import { mkdtemp, writeFile, readFile, mkdir, rm } from "node:fs/promises";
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
  await p.getByRole("button", { name: "Merge notes", exact: true }).click();
  await expect(p.locator(".nb-note")).toHaveCount(5);
  await p.evaluate(() => window.vellumFlush());
  await expect
    .poll(
      async () =>
        Object.keys(JSON.parse(await readFile(dir + "/Vellum.workspace.json", "utf8")).board.tasks)
          .length,
    )
    .toBe(5);
  await expect(p.getByRole("button", { name: "Choose folder", exact: true })).toHaveCount(0);
  console.log(
    "PASS Electron ZIP .vlm launch: explicit merge/replace prompt, no silent replacement; package imported into current chosen primary JSON workspace on disk.",
  );
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
