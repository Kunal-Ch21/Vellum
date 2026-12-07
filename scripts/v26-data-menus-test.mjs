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
try {
  const p = await b.newPage({
    viewport: { width: 1000, height: 850 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const board = structuredClone(DEMO_BOARD);
  const note = board.tasks.reading;
  const tags = Array.from({ length: 40 }, (_, i) => ({
    name: "Tag " + String(i).padStart(2, "0"),
    color: "#547557",
    textColor: "#ffffff",
  }));
  board.tasks.welcome.tags = tags;
  await writeWorkspace(p, board);
  await writeWorkspace(
    p,
    { ...(await readWorkspace(p, "kanban:cfg:v2")), allTags: tags },
    "kanban:cfg:v2",
  );
  await p.reload();
  await p.locator(".nb-note").filter({ hasText: note.title }).locator(".nb-note-open").click();
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  const column = p.getByRole("button", { name: "Column options", exact: true }).first();
  await column.click();
  const cm = p.getByRole("menu", { name: "Column options menu" });
  await expect(cm).toHaveCSS("opacity", "1");
  await p.keyboard.press("ArrowDown");
  await expect(cm.getByRole("button").first()).toBeFocused();
  await p.keyboard.press("End");
  await expect(cm.getByRole("button", { name: "Delete column", exact: true })).toBeFocused();
  await p.keyboard.press("Escape");
  await expect(column).toBeFocused();
  const formula = p.getByPlaceholder("Value, or =SUM(A1:A5) / =B2*rate").first();
  await formula.fill("=s");
  const suggestions = p.getByRole("listbox", { name: "Function suggestions" });
  await expect(suggestions).toHaveCSS("opacity", "1");
  for (let i = 0; i < 6; i++) await formula.press("ArrowDown");
  await expect(suggestions.getByRole("option").nth(6)).toHaveAttribute("aria-selected", "true");
  assert.ok((await suggestions.evaluate((e) => e.scrollTop)) > 0);
  await formula.press("Enter");
  await expect(formula).toHaveValue(/^=[A-Z]+\(/);
  await p.getByRole("button", { name: "Open note editor", exact: true }).click();
  await p
    .getByRole("dialog", { name: "Edit note", exact: true })
    .getByRole("button", { name: "Add tag", exact: true })
    .click();
  const tagMenu = p.getByRole("group", { name: "Tag options" });
  await expect(tagMenu).toHaveCSS("opacity", "1");
  for (let i = 0; i < 30; i++) await p.keyboard.press("ArrowDown");
  const selected = tagMenu.getByRole("button", { name: "Tag 29", exact: true });
  await expect(selected).toBeFocused();
  const box = await selected.boundingBox(),
    outer = await tagMenu.boundingBox();
  assert.ok(box.y >= outer.y && box.y + box.height <= outer.y + outer.height + 1);
  await p.keyboard.press("Enter");
  await expect(tagMenu).toHaveCount(0);
  await expect(p.getByRole("button", { name: "Remove Tag 29", exact: true })).toBeVisible();
  console.log(
    "PASS 2.6 data menus: column-type menu keyboard/escape; formula suggestion internal scrolling and insertion; long nested tag list keyboard reveal and attachment.",
  );
} finally {
  await b.close();
}
