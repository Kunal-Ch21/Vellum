/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ serviceWorkers: "block", viewport: { width: 1440, height: 1000 } });
const root = process.env.VELLUM_TEST_URL || "http://localhost:3200";
await p.addInitScript(() => {
  window.vellumFiles = {
    invoke: async (action, data) => {
      if (action === "openAssociated") return null;
      if (action === "commitFolder" || action === "cancelFolder") return true;
      if (action === "readTree")
        return JSON.parse(localStorage.getItem("test-tree") || '{"files":[],"directories":[]}');
      if (action === "writeTree") {
        if (localStorage.getItem("test-missing")) throw Error("Folder unavailable");
        const tree = JSON.parse(
          localStorage.getItem("test-tree") || '{"files":[],"directories":[]}',
        );
        for (const f of data.writes) {
          tree.files = tree.files.filter((x) => x.path !== f.path);
          tree.files.push({ path: f.path, text: f.text });
        }
        for (const f of data.remove) tree.files = tree.files.filter((x) => x.path !== f.path);
        tree.directories = data.directories.filter((x) => !x.startsWith("."));
        localStorage.setItem("test-tree", JSON.stringify(tree));
        return true;
      }
      if (action === "status")
        return {
          folder: localStorage.getItem("test-folder"),
          available: !!localStorage.getItem("test-folder") && !localStorage.getItem("test-missing"),
        };
      if (action === "choose") {
        localStorage.setItem("test-folder", "Chosen notes");
        localStorage.removeItem("test-missing");
        return {
          folder: "Chosen notes",
          existing: JSON.parse(localStorage.getItem("test-payload") || "null"),
        };
      }
      if (action === "read") return JSON.parse(localStorage.getItem("test-payload") || "null");
      if (action === "write") {
        if (localStorage.getItem("test-missing")) throw Error("Folder unavailable");
        localStorage.setItem("test-payload", JSON.stringify(data));
        return true;
      }
      throw Error("Unsupported");
    },
  };
});
try {
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  await p.getByRole("button", { name: "Create note", exact: true }).click();
  await p.getByRole("textbox", { name: "Note title", exact: true }).fill("Folder primary");
  await p.locator("[data-block-type=text] textarea").first().fill("Keep this safe");
  await p.evaluate(() => window.vellumFlush());
  await Promise.all([
    p.waitForEvent("load"),
    p.getByRole("button", { name: "Choose folder", exact: true }).click(),
  ]);
  await expect(p.locator(".notebook")).toBeVisible();
  await expect
    .poll(() => p.evaluate(() => JSON.parse(localStorage.getItem("test-tree")).files))
    .not.toBeNull();
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem("test-tree")));
  assert.ok(saved.files.some((f) => f.path === "Folder primary.nlm"));
  // Deliberately replace only the recovery cache: the folder must win on reload.
  await p.waitForFunction(() => typeof window.vellumFlush === "function");
  await p.evaluate(async () => {
    await window.vellumFlush();
    await new Promise((resolve) => {
      const r = indexedDB.open("vellum-workspace", 1);
      r.onsuccess = () => {
        const tx = r.result.transaction("workspace", "readwrite");
        tx.objectStore("workspace").put(
          {
            tasks: {},
            columns: { todo: [], inprogress: [], done: [] },
            columnOrder: ["todo", "inprogress", "done"],
          },
          "kanban:v6",
        );
        tx.oncomplete = () => {
          r.result.close();
          resolve();
        };
      };
    });
  });
  await p.reload();
  await expect(p.locator(".nb-note-title strong")).toHaveText(["Folder primary"]);
  await p.evaluate(() => localStorage.setItem("test-missing", "1"));
  await p.reload();
  await expect(p.getByRole("button", { name: "Choose folder", exact: true })).toBeVisible();
  await expect(p.locator(".nb-note-title strong")).toHaveText(["Folder primary"]);
  console.log(
    "PASS chosen-folder migration: existing note written, folder wins over stale IndexedDB cache, inaccessible folder retains recovery notes and prompts reconnect.",
  );
} finally {
  await b.close();
}
