/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { writeWorkspace, readWorkspace } from "./workspace-test-helpers.mjs";
const b = await chromium.launch({ args: ["--no-sandbox"] }),
  root = process.env.VELLUM_TEST_URL || "http://localhost:3210";
let p;
try {
  p = await b.newPage({
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const board = structuredClone(DEMO_BOARD);
  board.folders = Array.from({ length: 50 }, (_, i) => ({
    id: "folder" + i,
    name: "Folder " + String(i).padStart(2, "0"),
  }));
  await writeWorkspace(p, board);
  await p.reload();
  await p.getByRole("button", { name: "Dismiss folder reminder" }).click();
  await p.locator(".nb-note-open").first().click();
  // Formatting stays in the active note, scrolls its own options and returns focus.
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  const field = p.locator("[data-block-type=text] textarea").first();
  await field.fill("Selection stays here");
  await field.press("Control+Space");
  let menu = p.getByRole("listbox", { name: "Formatting autocomplete" });
  await expect(menu).toBeVisible();
  const before = await p
    .locator(".nb-note.is-active,.nb-note[aria-current=true],.nb-note.is-selected")
    .count();
  const title = await p.getByRole("textbox", { name: "Note title", exact: true }).inputValue();
  for (let i = 0; i < 7; i++) await p.keyboard.press("ArrowDown");
  await expect(
    menu.getByRole("option", { name: "Link original file", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  assert.ok((await menu.evaluate((e) => e.scrollTop)) > 0);
  await p.keyboard.press("ArrowUp");
  await expect(menu.getByRole("option", { name: "Checklist", exact: true })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  assert.equal(
    await p.getByRole("textbox", { name: "Note title", exact: true }).inputValue(),
    title,
  );
  await p.keyboard.press("Home");
  await p.keyboard.press("Enter");
  await expect(field).toHaveValue("Selection stays here**text**");
  await expect(field).toBeFocused();
  // Settings: no Mode dropdown; same-height tabs, inline shortcuts, search everywhere.
  await p.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = p.getByRole("dialog", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await expect.poll(async () => Math.round((await settings.boundingBox()).height)).toBe(720);
  const search = settings.getByRole("searchbox", { name: "Search settings" });
  await settings.getByRole("button", { name: "Theme", exact: true }).click();
  await expect(settings.getByRole("button", { name: "Mode", exact: true })).toHaveCount(0);
  const mode = settings.getByRole("switch", { name: "Dark mode", exact: true });
  await expect(mode).toHaveAttribute("aria-checked", "false");
  await mode.click();
  await expect(mode).toHaveAttribute("aria-checked", "true");
  const icon = await mode.locator(".settings-mode-thumb").boundingBox(),
    switchBox = await mode.boundingBox();
  assert.ok(icon.x >= switchBox.x && icon.x + icon.width <= switchBox.x + switchBox.width);
  assert.ok(Math.abs(icon.y + icon.height / 2 - switchBox.y - switchBox.height / 2) < 1);
  await settings.getByRole("button", { name: "Keyboard shortcuts", exact: true }).click();
  await expect(
    settings.getByRole("button", {
      name: "Change shortcut: New folder (notes layout)",
      exact: true,
    }),
  ).toBeVisible();
  await expect(p.getByRole("dialog")).toHaveCount(1);
  await settings
    .getByRole("button", { name: "Change shortcut: New folder (notes layout)", exact: true })
    .click();
  await p.keyboard.press("Control+Shift+J");
  await expect(
    settings.getByRole("button", {
      name: "Change shortcut: New folder (notes layout)",
      exact: true,
    }),
  ).toHaveText("Ctrl+Shift+J");
  await settings.getByRole("button", { name: "Save shortcuts", exact: true }).click();
  assert.equal((await readWorkspace(p, "kanban:cfg:v2")).shortcuts.newFolder, "Ctrl+Shift+J");
  for (const [q, role, name] of [
    ["volume", "slider", "Interaction sound volume"],
    ["folder", "heading", "Notes folder"],
    ["updates", "heading", "Info & Update"],
    ["New folder", "button", "Change shortcut: New folder (notes layout)"],
  ]) {
    await search.fill(q);
    await expect(settings.getByRole(role, { name, exact: true })).toBeVisible();
    assert.equal(Math.round((await settings.boundingBox()).height), 720);
  }
  await search.fill("nonexistent-xyz");
  await expect(settings.locator(".settings-empty")).toBeVisible();
  await settings.getByRole("button", { name: "Clear settings search" }).click();
  await settings.getByRole("button", { name: "Theme", exact: true }).click();
  // Palette remains a 4x4 bounded portal; scroll never drags its parent.
  const palette = settings.getByRole("button", { name: "Color theme", exact: true });
  await palette.click();
  let grid = p.getByRole("listbox", { name: "Color themes" });
  await expect(grid).toBeVisible();
  await expect(grid).toHaveCSS("opacity", "1");
  await expect(grid.getByRole("option").first()).toBeFocused();
  await p.keyboard.press("End");
  await expect(grid.getByRole("option").last()).toBeFocused();
  await p.keyboard.press("Home");
  await expect(grid.getByRole("option").first()).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(settings).toBeVisible();
  await expect(palette).toBeFocused();
  await settings.getByRole("button", { name: "Done", exact: true }).click();
  // Long common dropdown: one-step active tracking and scrolling through all 50 options.
  await p.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(p.locator(".react-flow__node")).toHaveCount(5);
  const picker = p.getByRole("button", { name: "Canvas folder", exact: true });
  await picker.click();
  menu = p.getByRole("listbox", { name: "Canvas folder", exact: true });
  await expect(menu).toBeVisible();
  for (let i = 0; i < 35; i++) await p.keyboard.press("ArrowDown");
  await expect(menu.locator("[data-active=true]")).toHaveText("Folder 33");
  assert.ok((await menu.evaluate((e) => e.scrollTop)) > 200);
  const active = await menu.locator("[data-active=true]").boundingBox(),
    mb = await menu.boundingBox();
  assert.ok(active.y >= mb.y && active.y + active.height <= mb.y + mb.height + 1);
  await p.keyboard.press("Home");
  assert.ok((await menu.evaluate((e) => e.scrollTop)) <= 8);
  await p.keyboard.press("End");
  await expect(menu.locator("[data-active=true]")).toHaveText("Folder 49");
  await p.keyboard.press("Escape");
  await expect(picker).toBeFocused();
  // Topbar filter arrows no longer navigate notes; the popup itself owns focus.
  await p.getByRole("button", { name: "Priority", exact: true }).click();
  const filter = p.getByRole("menu", { name: "Priority filter options" });
  await expect(filter).toBeVisible();
  await p.keyboard.press("ArrowDown");
  await expect(filter.getByRole("button").first()).toBeFocused();
  await p.keyboard.press("End");
  await expect(filter.getByRole("button").last()).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(filter).toHaveCount(0);
  // Tiny screen: menu positioning, own scroll, and dismissal when anchor leaves the scroller.
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
    { width: 360, height: 640 },
  ]) {
    await p.setViewportSize(viewport);
    await p.getByRole("button", { name: "Settings", exact: true }).click();
    const s = p.getByRole("dialog", { name: "Settings", exact: true });
    await s.getByRole("button", { name: "Theme", exact: true }).click();
    const trigger = s.getByRole("button", { name: "Color theme", exact: true });
    await trigger.click();
    grid = p.getByRole("listbox", { name: "Color themes" });
    await expect(grid).toBeVisible();
    await expect(grid).toHaveCSS("opacity", "1");
    let r = await grid.boundingBox();
    assert.ok(
      r.x >= 0 &&
        r.y >= 0 &&
        r.x + r.width <= viewport.width + 1 &&
        r.y + r.height <= viewport.height + 1,
      JSON.stringify(r),
    );
    await expect(grid.getByRole("option", { name: "Slate", exact: true })).toBeFocused();
    await p.keyboard.press("End");
    await expect(grid.getByRole("option").last()).toBeFocused();
    const last = await grid.getByRole("option").last().boundingBox();
    r = await grid.boundingBox();
    assert.ok(last.y >= r.y && last.y + last.height <= r.y + r.height + 1);
    await p.keyboard.press("Escape");
    await trigger.click();
    await trigger.evaluate((el) => {
      let n = el.parentElement;
      while (n) {
        if (n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) {
          n.scrollTop = n.scrollHeight;
          n.dispatchEvent(new Event("scroll"));
          break;
        }
        n = n.parentElement;
      }
    });
    await expect(grid).toHaveCount(0);
    await s.getByRole("button", { name: "Done", exact: true }).click();
  }
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.getByRole("button", { name: "Help & formatting", exact: true }).click();
  const help = p.getByRole("dialog", { name: "Vellum help", exact: true });
  await help.getByPlaceholder("Search help, functions and shortcuts…").fill("primary");
  await expect(help).toContainText("uncompressed .nlm");
  await expect(help).not.toContainText("Restoring replaces everything");
  assert.deepEqual(errors, []);
  console.log(
    "PASS 2.6: arrow-by-arrow dropdown scroll, bounded anchored portals, scroll-out dismissal, formatting-key isolation and insertion, inline shortcut recording/save, settings cross-section search/no-results, aligned mode switch, mobile/landscape palette bounds and refreshed Help.",
  );
} catch (e) {
  if (p) await p.screenshot({ path: "test-results/v26-failure.png" });
  throw e;
} finally {
  await b.close();
}
