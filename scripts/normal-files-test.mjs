/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { noteText } from "../src/lib/nlm-note.ts";
import { packWorkspace } from "../src/lib/vlm-package.ts";
import { writeWorkspace, readWorkspace } from "./workspace-test-helpers.mjs";
import { readFile } from "node:fs/promises";
const b = await chromium.launch({ args: ["--no-sandbox"] }),
  p = await b.newPage({
    serviceWorkers: "block",
    acceptDownloads: true,
    viewport: { width: 1440, height: 1000 },
  }),
  root = process.env.VELLUM_TEST_URL || "http://localhost:3210";
const disk = () =>
  p.evaluate(async () => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("Chosen notes"),
      out = {};
    const scan = async (d, prefix = "") => {
      for await (const e of d.values()) {
        const path = prefix + e.name;
        if (e.kind === "directory") {
          if (path !== ".vellum/recovery") await scan(e, path + "/");
        } else if (path.endsWith(".nlm") || path === ".vellum/workspace.json")
          out[path] = await (await e.getFile()).text();
      }
    };
    await scan(root);
    return out;
  });
try {
  await p.addInitScript(() => {
    window.showDirectoryPicker = async () =>
      await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("Chosen notes", { create: true });
  });
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const board = structuredClone(DEMO_BOARD);
  board.folders = [{ id: "target", name: "Current folder" }];
  board.tasks.reading.folderId = "target";
  await writeWorkspace(p, board);
  await writeWorkspace(p, { layout: "notes", activeFolder: "target" }, "kanban:cfg:v2");
  await p.reload();
  await Promise.all([
    p.waitForEvent("load"),
    p.getByRole("button", { name: "Choose folder", exact: true }).click(),
  ]);
  await expect(p.locator(".notebook")).toBeVisible();
  await p.evaluate(() => window.vellumFlush());
  let files = await disk();
  assert.ok(Object.keys(files).some((f) => f.startsWith("Current folder/") && f.endsWith(".nlm")));
  assert.ok(Object.keys(files).some((f) => !f.includes("/") && f.endsWith(".nlm")));
  assert.equal(JSON.parse(files[".vellum/workspace.json"]).board.tasks, undefined);
  const source = {
    ...structuredClone(DEMO_BOARD),
    folders: [{ id: "old", name: "Inside source" }],
    tasks: {},
  };
  const n = {
    ...structuredClone(Object.values(DEMO_BOARD.tasks)[0]),
    id: "imported",
    title: "Incoming rich note",
    folderId: "old",
  };
  source.tasks[n.id] = n;
  source.edges = [];
  source.columns = { todo: [], inprogress: [], done: [] };
  source.columns[n.status] = [n.id];
  const archive = Buffer.from(await packWorkspace({ board: source, config: {} }).arrayBuffer());
  const input = p.locator("input[type=file]").first();
  assert.equal(await input.getAttribute("multiple"), "");
  await input.setInputFiles([
    {
      name: "first.nlm",
      mimeType: "application/vnd.vellum.note",
      buffer: Buffer.from(noteText(n)),
    },
    {
      name: "second.nlm",
      mimeType: "application/vnd.vellum.note",
      buffer: Buffer.from(noteText(n)),
    },
    { name: "Collection.vlm", mimeType: "application/vnd.vellum.workspace", buffer: archive },
    { name: "Collection.vlm", mimeType: "application/vnd.vellum.workspace", buffer: archive },
  ]);
  await expect
    .poll(async () => Object.keys((await readWorkspace(p)).tasks).length)
    .toBe(Object.keys(board.tasks).length + 4);
  const added = await readWorkspace(p);
  assert.deepEqual(added.tasks.reading.blocks, board.tasks.reading.blocks);
  assert.equal(Object.values(added.tasks).filter((t) => t.folderId === "target").length, 3);
  assert.deepEqual(
    added.folders.map((f) => f.name),
    ["Current folder", "Collection", "Collection (2)"],
  );
  for (const f of added.folders.slice(1))
    assert.equal(Object.values(added.tasks).filter((t) => t.folderId === f.id).length, 1);
  assert.equal(await p.getByRole("button", { name: "Merge notes", exact: true }).count(), 0);
  assert.equal(await p.getByRole("button", { name: "Replace notes", exact: true }).count(), 0);
  await p.evaluate(() => window.vellumFlush());
  files = await disk();
  assert.equal(Object.keys(files).filter((f) => f.endsWith(".nlm")).length, 9);
  assert.ok(files["Collection/Incoming rich note.nlm"]);
  assert.ok(files["Collection (2)/Incoming rich note.nlm"]);
  assert.ok(files["Current folder/Incoming rich note.nlm"]);
  assert.ok(files["Current folder/Incoming rich note (2).nlm"]);
  await p.reload();
  await expect(p.locator(".nb-note-title strong")).toHaveCount(3);
  // A single-note native export is plain .nlm, not a compressed workspace.
  await p.locator(".nb-note-open").first().click();
  await p.getByRole("button", { name: "Export notes", exact: true }).click();
  const download = p.waitForEvent("download");
  await p.getByRole("button", { name: "Vellum note (.nlm)", exact: true }).click();
  const d = await download;
  assert.ok(d.suggestedFilename().endsWith(".nlm"));
  const exported = JSON.parse(await readFile(await d.path(), "utf8"));
  assert.equal(exported.format, "vellum-note");
  assert.ok(exported.note.blocks.length);
  await p.keyboard.press("Escape");
  // External edits are never overwritten by an already-open editor.
  const changedPath = Object.keys(files).find(
    (f) => f.endsWith(".nlm") && JSON.parse(files[f]).note.id === exported.note.id,
  );
  await p.evaluate(async (path) => {
    const r = await (await navigator.storage.getDirectory()).getDirectoryHandle("Chosen notes"),
      dir = await r.getDirectoryHandle("Current folder"),
      h = await dir.getFileHandle(path.split("/")[1]),
      note = JSON.parse(await (await h.getFile()).text());
    note.note.title = "Edited outside Vellum";
    const w = await h.createWritable();
    await w.write(JSON.stringify(note, null, 2) + "\n");
    await w.close();
  }, changedPath);
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  await p.getByRole("textbox", { name: "Note title", exact: true }).fill("Pending local recovery");
  const failure = await p.evaluate(async () => {
    try {
      await window.vellumFlush();
      return "";
    } catch (e) {
      return e.message;
    }
  });
  assert.match(failure, /changed outside/);
  assert.equal(JSON.parse((await disk())[changedPath]).note.title, "Edited outside Vellum");
  // Loading a fresh app adopts external files and preserves a differing recovery cache.

  await p.reload();
  await expect(p.locator(".nb-note-title strong")).toContainText(["Edited outside Vellum"]);
  const recovered = await p.evaluate(async () => {
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle("Chosen notes");
    for await (const e of root.values())
      if (e.kind === "file" && e.name.startsWith("Vellum-before-switch-")) {
        const data = JSON.parse(await (await e.getFile()).text());
        if (Object.values(data.board.tasks).some((n) => n.title === "Pending local recovery"))
          return true;
      }
    return false;
  });
  assert.equal(recovered, true);
  console.log(
    "PASS real browser directory API (OPFS handles): normal .nlm files/root/named folders, metadata-only index, four-file additive import in current folder + separate nonnested package folders, duplicate name/identity protection, reload, .nlm export and external edit adoption.",
  );
} catch (e) {
  console.log(await p.locator("body").innerText());
  await p.screenshot({ path: "test-results/normal-files-failure.png" });
  throw e;
} finally {
  await b.close();
}
