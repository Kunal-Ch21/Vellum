/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 950 },
  serviceWorkers: "block",
  acceptDownloads: true,
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const root = process.env.VELLUM_TEST_URL || "http://localhost:3100";
await mkdir("test-results", { recursive: true });
const readBoard = () =>
  page.evaluate(async () => {
    await window.vellumFlush();
    return new Promise((resolve, reject) => {
      const o = indexedDB.open("vellum-workspace", 1);
      o.onsuccess = () => {
        const db = o.result,
          r = db.transaction("workspace").objectStore("workspace").get("kanban:v6");
        r.onsuccess = () => {
          resolve(r.result);
          db.close();
        };
        r.onerror = () => reject(r.error);
      };
    });
  });
async function note(title, text = "A little room for **ideas**.") {
  await page.getByRole("button", { name: "Create note", exact: true }).click();
  await page.getByRole("textbox", { name: "Note title", exact: true }).fill(title);
  await page.locator(".nb-content textarea").first().fill(text);
  await page.getByRole("button", { name: "Read", exact: true }).click();
}
async function folder(name) {
  await page.getByRole("button", { name: "New folder", exact: true }).click();
  await page.getByRole("textbox", { name: "Folder name" }).fill(name);
  await page.getByRole("button", { name: "Save folder", exact: true }).click();
}
async function action(title, name) {
  await page.getByRole("button", { name: `Actions for note ${title}`, exact: true }).click();
  await page.getByRole("menuitem", { name, exact: true }).click();
}
try {
  await page.goto(root + "/app");
  await expect(page.locator(".notebook")).toBeVisible();
  await folder("Ideas");
  await folder("Personal");
  await page.getByRole("button", { name: "Actions for folder Personal", exact: true }).click();
  await page.getByRole("menuitem", { name: "Move folder up", exact: true }).click();
  assert.equal((await readBoard()).folders[0].name, "Personal");
  await page.getByRole("button", { name: "Actions for folder Personal", exact: true }).click();
  await page.getByRole("menuitem", { name: "Rename folder", exact: true }).click();
  await page.getByRole("textbox", { name: "Folder name" }).fill("Journal");
  await page.getByRole("button", { name: "Save folder", exact: true }).click();
  await note("First thought");
  await note("Second thought");
  await expect(page.locator(".nb-content strong")).toHaveText("ideas");
  assert.equal(
    await page.locator(".nb-content textarea").count(),
    0,
    "read mode must not expose editable textareas",
  );
  await action("Second thought", "Move down");
  assert.equal((await page.locator(".nb-note-title strong").allTextContents())[0], "First thought");
  await page.getByRole("button", { name: "Raw", exact: true }).click();
  await expect(page.locator(".nb-source-read")).toContainText("**ideas**");
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Raw text", exact: true })
    .fill("## Edited in raw mode\n\nStill **formatted**.");
  await page.getByRole("button", { name: "Read", exact: true }).click();
  await page.getByRole("button", { name: "Formatted", exact: true }).click();
  await expect(page.locator(".nb-content strong")).toHaveText("formatted");
  await action("Second thought", "Move to folder…");
  await page.getByRole("dialog").getByRole("button", { name: "Ideas", exact: true }).click();
  await page.locator(".nb-sidebar").getByRole("button", { name: /Ideas/ }).first().click();
  await expect(page.locator(".nb-note-title strong")).toHaveText(["Second thought"]);
  await page.getByRole("button", { name: "Actions for folder Ideas", exact: true }).click();
  await page.getByRole("menuitem", { name: "Delete folder…", exact: true }).click();
  await page.getByRole("button", { name: "Delete folder", exact: true }).click();
  await page
    .locator(".nb-sidebar")
    .getByRole("button", { name: /Unfiled/ })
    .click();
  await expect(page.locator(".nb-note-title strong")).toHaveText(["Second thought"]);
  await page.locator(".nb-sidebar-bottom").getByRole("button", { name: /Trash/ }).click();
  await page.getByRole("button", { name: "Restore folder", exact: true }).click();
  await page.keyboard.press("Escape");
  await page
    .locator(".nb-sidebar")
    .getByRole("button", { name: /All notes/ })
    .click();
  await page.getByRole("button", { name: "Delete note First thought", exact: true }).click();
  await expect(page.locator(".nb-note-title strong")).toHaveText(["Second thought"]);
  await page.locator(".nb-sidebar-bottom").getByRole("button", { name: /Trash/ }).click();
  await page.getByRole("checkbox", { name: "Select all", exact: true }).check();
  await page.getByRole("button", { name: "Restore (1)", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".nb-note")).toHaveCount(2);
  // Real DnD reorders notes and folders, beyond menu-only controls.
  await page
    .locator(".nb-note")
    .filter({ hasText: "First thought" })
    .dragTo(page.locator(".nb-note").filter({ hasText: "Second thought" }), {
      targetPosition: { x: 40, y: 70 },
    });
  const order = await readBoard();
  assert.equal(order.tasks[order.noteOrder[0]].title, "Second thought");
  await page.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(2);
  await page.mouse.click(1000, 720, { button: "right" });
  await expect(page.getByRole("menu", { name: "Your canvas", exact: true })).toBeVisible();
  await page.getByRole("menuitem", { name: "New note here", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Placed on canvas");
  await page.getByRole("button", { name: "Create note", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  assert.equal(
    await page.locator(".react-flow__pane").evaluate((el) => getComputedStyle(el).cursor),
    "grab",
  );
  await page.keyboard.press("Alt+w");
  await expect(page.locator(".notebook")).toBeVisible();
  await page.keyboard.press("Control+Shift+n");
  await expect(page.getByRole("textbox", { name: "Note title", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Note title", exact: true }).fill("Keyboard note");
  await page.keyboard.press("Alt+r");
  await expect(page.locator(".nb-editor h2")).toHaveText("Keyboard note");
  await page.keyboard.press("Alt+e");
  await expect(page.getByRole("textbox", { name: "Note title", exact: true })).toBeVisible();
  await page.keyboard.press("Alt+r");
  await page.keyboard.press("Control+s");
  await readBoard();
  await page.reload();
  await expect(page.locator(".nb-note")).toHaveCount(4);
  assert.equal(await page.evaluate(() => localStorage.getItem("kanban:v6")), null);
  // Mobile navigation, hover-independent actions, and bounds at narrow/landscape widths.
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [760, 550],
    [768, 900],
    [1024, 800],
    [1440, 950],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `document overflow ${width}`,
    );
    const overlaps = await page.locator(".workspace-view-switch").evaluate((el) => {
      const a = el.querySelector("button:last-of-type").getBoundingClientRect();
      return [...el.nextElementSibling.querySelectorAll("button")].some((button) => {
        const b = button.getBoundingClientRect();
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      });
    });
    assert.equal(overlaps, false, `toolbar overlap ${width}`);
    if (width <= 760) {
      await expect(page.locator(".nb-note-actions").first()).toHaveCSS("opacity", "1");
      await page.locator(".nb-note-open").first().click();
      await expect(page.locator(".nb-editor")).toBeVisible();
      await page.screenshot({ path: `test-results/notes-phone-${width}.png` });
      await page.locator(".nb-editor .nb-mobile-back").click();
      await page.locator(".nb-list-heading .nb-mobile-back").click();
      await expect(page.locator(".nb-sidebar")).toBeVisible();
      await page
        .locator(".nb-sidebar")
        .getByRole("button", { name: /All notes/ })
        .click();
    }
  }
  await page.locator(".nb-note-open").first().click();
  await page.screenshot({ path: "test-results/notes-desktop-final.png" });
  await page.getByTitle("Settings", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Notes folder", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  // Larger than localStorage: real seven-MiB content save + navigation + reload.
  const largeTask = {
    id: "large",
    title: "Beyond five megabytes",
    blocks: [{ id: "big-text", type: "text", text: "x".repeat(7 * 1024 * 1024) }],
    priority: "medium",
    status: "todo",
    tags: [],
    due: "",
    deleted: false,
    deletedAt: null,
  };
  const payload = {
    version: "v6",
    board: {
      tasks: { large: largeTask },
      columns: { todo: ["large"], inprogress: [], done: [] },
      columnOrder: ["todo", "inprogress", "done"],
    },
  };
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "large-backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(payload)),
    });
  await page
    .locator(".nb-sidebar")
    .getByRole("button", { name: /All notes/ })
    .click();
  await expect(
    page.locator(".nb-note-title strong").filter({ hasText: "Beyond five megabytes" }),
  ).toBeVisible();
  await readBoard();
  await page.reload();
  await expect(
    page.locator(".nb-note-title strong").filter({ hasText: "Beyond five megabytes" }),
  ).toBeVisible();
  const large = await readBoard();
  assert.equal(
    Object.values(large.tasks).find((t) => t.title === "Beyond five megabytes").blocks[0].text
      .length,
    7 * 1024 * 1024,
  );
  // Legacy migration in a separate clean context, retaining all typed blocks/connections.
  const legacyContext = await browser.newContext({ serviceWorkers: "block" }),
    legacy = await legacyContext.newPage();
  await legacy.addInitScript((board) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("kanban:v6", JSON.stringify(board));
      sessionStorage.setItem("seeded", "yes");
    }
  }, DEMO_BOARD);
  await legacy.goto(root + "/app");
  await expect(legacy.locator(".nb-note")).toHaveCount(5);
  await legacy.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(legacy.locator(".react-flow__node")).toHaveCount(5);
  assert.equal(await legacy.evaluate(() => localStorage.getItem("kanban:v6")), null);
  await legacyContext.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: notes default, folders create/rename/reorder/delete/restore, note reorder via menus and drag, folder moves, note Trash restore, read/edit and formatted/raw, canvas toggle/context menu, keyboard actions, six viewports/mobile navigation/visible actions, IndexedDB persistence, real >7 MiB content and legacy migration.",
  );
} catch (e) {
  await page.screenshot({ path: "test-results/notebook-failure.png" });
  throw e;
} finally {
  await browser.close();
}
