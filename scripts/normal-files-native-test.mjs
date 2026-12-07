/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { _electron as electron, expect } from "@playwright/test";
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { noteText } from "../src/lib/nlm-note.ts";
const dir = await mkdtemp(path.join(os.tmpdir(), "vellum-normal-native-")),
  notes = dir + "/notes",
  profile = dir + "/profile";
let app;
const count = async () => {
  let total = 0;
  for (const e of await readdir(notes, { withFileTypes: true })) {
    if (e.isFile() && e.name.endsWith(".nlm")) total++;
    else if (e.isDirectory() && !e.name.startsWith("."))
      total += (await readdir(notes + "/" + e.name)).filter((f) => f.endsWith(".nlm")).length;
  }
  return total;
};
const launch = async (file) => {
  app = await electron.launch({
    args: ["--no-sandbox", `--user-data-dir=${profile}`, "desktop", ...(file ? [file] : [])],
  });
  const p = await app.firstWindow();
  await expect(p.locator(".notebook")).toBeVisible();
  return p;
};
try {
  await mkdir(notes);
  await mkdir(profile);
  const board = structuredClone(DEMO_BOARD);
  board.folders = [{ id: "target", name: "Research" }];
  board.tasks.reading.folderId = "target";
  const legacy = JSON.stringify(
    { version: "v6", board, config: { layout: "notes", activeFolder: "target" } },
    null,
    2,
  );
  await writeFile(notes + "/Vellum.workspace.json", legacy);
  await writeFile(
    profile + "/workspace-location.json",
    JSON.stringify({ folder: notes, files: {} }),
  );
  const original = Object.values(board.tasks)[0],
    copy = { ...structuredClone(original), title: "Imported copy" };
  const incoming = dir + "/one.nlm";
  await writeFile(incoming, noteText(copy));
  let p = await launch(incoming);
  await expect(p.getByRole("dialog", { name: "Open Vellum workspace", exact: true })).toBeVisible();
  await p.getByRole("button", { name: "Import notes", exact: true }).click();
  await expect(p.locator(".nb-note-title strong")).toHaveCount(2);
  await p.evaluate(() => window.vellumFlush());
  assert.equal(await count(), 6);
  assert.equal(await readFile(notes + "/Vellum.workspace.json", "utf8"), legacy);
  assert.equal(
    JSON.parse(await readFile(notes + "/Research/Imported copy.nlm", "utf8")).note.folderId,
    "target",
  );
  const meta = JSON.parse(await readFile(notes + "/.vellum/workspace.json", "utf8"));
  assert.equal(meta.board.tasks, undefined);
  const rootNames = (await readdir(notes)).filter((f) => f.endsWith(".nlm"));
  assert.equal(rootNames.length, 4);
  assert.deepEqual(
    JSON.parse(
      await readFile(
        notes +
          "/" +
          rootNames.find((f) => JSON.parse(noteText(original)).note.title + ".nlm" === f),
        "utf8",
      ),
    ).note.blocks,
    original.blocks,
  );
  await app.close();
  app = null;
  p = await launch();
  await expect(p.locator(".nb-note-title strong")).toHaveCount(2);
  assert.equal(await count(), 6);
  await app.close();
  app = null;
  const target = notes + "/Research/Imported copy.nlm",
    external = JSON.parse(await readFile(target, "utf8"));
  external.note.title = "Edited in Explorer";
  await writeFile(target, JSON.stringify(external, null, 2) + "\n");
  p = await launch();
  await expect(p.locator(".nb-note-title strong")).toContainText(["Edited in Explorer"]);
  assert.ok((await readdir(notes)).some((f) => f.startsWith("Vellum-before-switch-")));
  assert.equal(await readFile(notes + "/Vellum.workspace.json", "utf8"), legacy);
  console.log(
    "PASS real Electron normal-files workspace: lossless legacy migration, root + named-folder .nlm files, .nlm OS-argument association imports additively into active folder, collision remapping, metadata-only index, restart and external-edit adoption with recovery cache preservation.",
  );
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
