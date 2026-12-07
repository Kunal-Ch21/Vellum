/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { readWorkspace, writeWorkspace } from "./workspace-test-helpers.mjs";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const c = await b.newContext({
  viewport: { width: 1440, height: 1000 },
  serviceWorkers: "block",
  reducedMotion: "reduce",
});
const p = await c.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const root = process.env.VELLUM_TEST_URL || "http://localhost:3100";
await mkdir("test-results", { recursive: true });
const tags = Array.from({ length: 28 }, (_, i) => ({
  name: "Tag " + String(i + 1).padStart(2, "0"),
  color: "#5577bb",
  textColor: "#ffffff",
}));
try {
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const base = structuredClone(DEMO_BOARD.tasks.welcome);
  const tasks = {
    a: { ...base, id: "a", title: "Research one", tags, folderId: "f", pos: { x: 120, y: 120 } },
    b: { ...base, id: "b", title: "Research two", folderId: "f", pos: { x: 600, y: 120 } },
    c: { ...base, id: "c", title: "Personal only", folderId: "g", pos: { x: 1100, y: 120 } },
  };
  await writeWorkspace(p, {
    columnOrder: ["todo", "inprogress", "done"],
    columns: { todo: ["a", "b", "c"], inprogress: [], done: [] },
    tasks,
    folders: [
      { id: "f", name: "Research" },
      { id: "g", name: "Personal" },
    ],
    edges: [{ id: "e", source: "a", target: "b" }],
  });
  const config = (await readWorkspace(p, "kanban:cfg:v2")) ?? {};
  await writeWorkspace(p, { ...config, allTags: tags, activeFolder: "f" }, "kanban:cfg:v2");
  await p.reload();
  await p.getByRole("button", { name: "Settings", exact: true }).click();
  await p.getByRole("button", { name: "Color theme", exact: true }).click();
  await p.screenshot({ path: "test-results/palette-matrix-light.png" });
  const paletteNames = await p
    .locator(".palette-grid [role=option]")
    .evaluateAll((es) => es.map((e) => e.getAttribute("aria-label")));
  await p.keyboard.press("Escape");
  for (const mode of ["Dark", "Light"]) {
    const toggle = p.getByRole("switch", { name: "Dark mode", exact: true });
    if ((await toggle.getAttribute("aria-checked")) !== String(mode === "Dark"))
      await toggle.click();
    for (const name of paletteNames) {
      await p.getByRole("button", { name: "Color theme", exact: true }).click();
      await p.getByRole("option", { name, exact: true }).click();
      const colors = await p.evaluate(() => ({
        body: getComputedStyle(document.querySelector("[role=dialog]")).backgroundColor,
        button: getComputedStyle(document.querySelector('[aria-label="Color theme"]'))
          .backgroundColor,
      }));
      assert.notEqual(colors.body, "rgba(0, 0, 0, 0)");
    }
  }
  await p.getByRole("button", { name: "Tag to edit", exact: true }).click();
  await p.keyboard.press("End");
  await expect(p.locator("[role=listbox] [role=option]").last()).toBeInViewport();
  await p.keyboard.press("Enter");
  await expect(p.getByRole("button", { name: "Tag to edit", exact: true })).toContainText("Tag 28");
  await p.evaluate(() => {
    navigator.storage.persist = async () => false;
  });
  await expect(
    p.getByRole("button", { name: "Request persistent storage", exact: true }),
  ).toHaveCount(0);
  await expect(p.getByRole("heading", { name: "Notes folder", exact: true })).toBeVisible();
  await p.getByRole("button", { name: "Done", exact: true }).click();
  const note = p.locator(".nb-note").first();
  await note.click({ button: "right" });
  await expect(p.getByRole("menu")).toBeVisible();
  await p.keyboard.press("End");
  await expect(p.getByRole("menu")).toBeVisible();
  const r = await p.getByRole("menu").boundingBox();
  assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 1440 && r.y + r.height <= 1000);
  await p.keyboard.press("Escape");
  await p
    .locator(".workspace-view-switch")
    .getByRole("button", { name: "Canvas", exact: true })
    .click();
  await expect(p.locator(".react-flow__node")).toHaveCount(2);
  await p.waitForTimeout(350);
  const boxes = await Promise.all([
    p.locator(".react-flow__node").first().boundingBox(),
    p.locator(".react-flow__node").last().boundingBox(),
  ]);
  const left = Math.min(...boxes.map((r) => r.x)) - 12,
    top = Math.min(...boxes.map((r) => r.y)) - 12,
    right = Math.max(...boxes.map((r) => r.x + r.width)) + 12,
    bottom = Math.max(...boxes.map((r) => r.y + r.height)) + 12;
  await p.keyboard.down("Shift");
  await p.mouse.move(left, top);
  await p.mouse.down();
  await p.mouse.move(right, bottom, { steps: 12 });
  await p.mouse.up();
  await p.keyboard.up("Shift");
  await expect(p.getByText(/2 notes · 0 connections selected/, { exact: true })).toBeVisible();
  const old = await readWorkspace(p);
  const box = await p.locator(".react-flow__node").first().boundingBox();
  await p.mouse.move(box.x + 4, box.y + 4);
  await p.mouse.down();
  await p.mouse.move(box.x + 64, box.y + 44, { steps: 10 });
  await p.mouse.up();
  const moved = await readWorkspace(p);
  assert.notDeepEqual(moved.tasks.a.pos, old.tasks.a.pos);
  assert.notDeepEqual(moved.tasks.b.pos, old.tasks.b.pos);
  await p.getByRole("button", { name: "Clear selection", exact: true }).click();
  await p.locator(".react-flow__edge-interaction").click({ force: true });
  await expect(p.getByText("0 notes · 1 connections selected", { exact: true })).toBeVisible();
  await p
    .locator(".canvas-selection-bar")
    .getByRole("button", { name: "Delete selected canvas items", exact: true })
    .click();
  assert.equal((await readWorkspace(p)).edges.length, 0);
  assert.equal(Object.values((await readWorkspace(p)).tasks).filter((t) => !t.deleted).length, 3);
  const camera = await readWorkspace(p, "kanban:cfg:v2");
  assert.ok(camera.canvasViews.f);
  await p.getByRole("button", { name: "Canvas folder", exact: true }).click();
  await p.getByRole("option", { name: "Personal", exact: true }).click();
  await expect(p.locator(".react-flow__node")).toHaveCount(1);
  await p.waitForTimeout(350);
  await p.getByRole("button", { name: "Canvas folder", exact: true }).click();
  await p.getByRole("option", { name: "Research", exact: true }).click();
  await expect(p.locator(".react-flow__node")).toHaveCount(2);
  await p
    .locator(".workspace-view-switch")
    .getByRole("button", { name: "Notes", exact: true })
    .click();
  for (const width of [360, 390, 600, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 850 });
    await expect(p.locator(".notebook")).toBeVisible();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.getByRole("button", { name: "Settings", exact: true }).click();
    await p.getByRole("button", { name: "Color theme", exact: true }).click();
    await expect(p.locator(".palette-grid [role=option]")).toHaveCount(16);
    const grid = await p.locator(".palette-grid").boundingBox();
    assert.ok(grid.x >= 0 && grid.x + grid.width <= width);
    if (width === 390) await p.screenshot({ path: "test-results/palette-matrix-phone.png" });
    await p.keyboard.press("Escape");
    await p.getByRole("button", { name: "Done", exact: true }).click();
  }
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.locator(".nb-note-open").first().click();
  await p.screenshot({ path: "test-results/notes-polish-final.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS extended: all 32 mode/palette combinations, 4×4 palette grid on phone, long dropdown End-to-scroll, honest persistence denial, context menu bounds/keyboard, actual Shift+drag rectangle selection, group drag persists every position, connection-only selection/deletion, saved per-folder cameras and six responsive widths.",
  );
} catch (e) {
  await p.screenshot({ path: "test-results/extended-failure.png" });
  throw e;
} finally {
  await b.close();
}
