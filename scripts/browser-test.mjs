/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { decodeVlm, readWorkspace, writeWorkspace } from "./workspace-test-helpers.mjs";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
const root = process.env.VELLUM_TEST_URL || "http://localhost:3000";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
  acceptDownloads: true,
});
const page = await context.newPage(),
  errors = [];
page.on("pageerror", (error) => errors.push(error.message));
await mkdir("test-results", { recursive: true });
async function navigate(...args) {
  await page.evaluate(() => window.vellumFlush?.()).catch(() => {});
  return page.goto(...args);
}

try {
  await navigate(root);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Big ideas.A little room.");
  await page.getByRole("button", { name: "Illuminate Notes icon" }).click();
  await expect(page.getByRole("button", { name: "Illuminate Notes icon" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".constellation-art")).toHaveCSS("transform", "none");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-site-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-site-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Next collage image", exact: true }).click();
    await expect
      .poll(() =>
        page
          .locator(".collage-slide[data-active=true] .capture-desktop")
          .evaluate((el) => el.complete && el.naturalWidth > 0),
      )
      .toBe(true);
  }
  await page.getByRole("button", { name: "Where do my notes live?" }).click();
  await expect(page.locator(".faq-list")).toContainText("export a .vlm backup", {
    ignoreCase: true,
  });
  await page.getByRole("button", { name: "Start the interactive demo" }).click();
  const frame = page.frameLocator('iframe[title="Interactive Vellum demo"]');
  await expect(frame.locator(".react-flow__node")).toHaveCount(5);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("kanban:v6"))).toBe(null);
  await frame.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await expect(frame.getByRole("dialog")).toBeVisible();
  await frame.getByRole("button", { name: "Close", exact: true }).last().click();
  await page.getByRole("button", { name: "Reset sample board" }).click();
  await expect(frame.locator(".react-flow__node")).toHaveCount(5);
  await navigate(root + "/app");
  await expect(page.locator(".notebook")).toBeVisible();
  await page.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(0);
  await page.getByTitle("Add new note", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder("What needs doing?").fill("A real private note");
  await dialog.getByRole("button", { name: "Create note", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "A real private note", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(() => window.vellumFlush());
  await page.reload();
  await expect(page.locator(".react-flow__node")).toHaveCount(1);
  // Full feature regression belongs in /app, not the restricted playground.
  const privateBoard = await readWorkspace(page);
  await writeWorkspace(page, DEMO_BOARD);
  await navigate(root + "/app");
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Tab");
  assert.ok(await page.getByRole("dialog").evaluate((el) => el.contains(document.activeElement)));
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.getByRole("dialog").evaluate((el) => el.contains(document.activeElement)));
  await page.getByRole("button", { name: "Edit note", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Edit note", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "A little room for big ideas", exact: true }).dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Edit note", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.click(1300, 780);
  const node = page.locator(".react-flow__node").filter({
    has: page.getByRole("button", { name: "Make something just because", exact: true }),
  });
  await node.hover();
  const handle = node.getByRole("button", { name: "Resize Make something just because" });
  await handle.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.waitForTimeout(450);
  let saved = await readWorkspace(page);
  assert.equal(saved.tasks.weekend.width, 310);
  await handle.focus();
  await page.keyboard.press("Shift+ArrowDown");
  await page.waitForTimeout(450);
  saved = await readWorkspace(page);
  assert.equal(saved.tasks.weekend.height, 255);
  await page.getByRole("button", { name: "Find nearest note", exact: true }).click();
  await expect(page.locator(".react-flow__node.selected")).toHaveCount(1);
  await page.getByRole("button", { name: "Go to start coordinates", exact: true }).click();
  await page.waitForTimeout(550);
  await page.locator(".react-flow__controls-fitview").click();
  await page.waitForTimeout(550);
  let downloadEvent = page.waitForEvent("download");
  await page.getByTitle("Download board data", { exact: true }).click();
  let download = await downloadEvent;
  const backup = decodeVlm(await readFile(await download.path()));
  assert.equal(backup.version, "v6");
  assert.equal(Object.keys(backup.board.tasks).length, 5);
  assert.equal(backup.board.edges.length, 4);
  await writeWorkspace(page, privateBoard);
  await navigate(root + "/app");
  await expect(page.locator(".react-flow__node")).toHaveCount(1);
  // The file picker is tested through its actual input, without an OS dialog.
  const inputs = page.locator("input[type=file]");
  await inputs.first().setInputFiles({
    name: "sample-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.locator(".react-flow__node")).toHaveCount(6);
  await page.evaluate(() => window.vellumFlush?.());
  await navigate(root + "/app");
  await expect(page.locator(".react-flow__node")).toHaveCount(6);
  await page
    .locator(".react-flow__node")
    .filter({ has: page.getByRole("button", { name: "Make something just because", exact: true }) })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await page.getByTitle("Trash", { exact: true }).click();
  await page.getByRole("dialog").getByRole("checkbox", { name: "Select all", exact: true }).check();
  await page.getByRole("button", { name: "Restore (1)", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".react-flow__node")).toHaveCount(6);
  await navigate(root + "/404");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A little off the page.");
  await page.getByRole("button", { name: "Send a signal", exact: true }).click();
  await expect(page.locator(".signal-response")).toContainText("Signal received");
  await page.screenshot({ path: "test-results/404-desktop.png" });
  await navigate(root + "/not-a-real-page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A little off the page.");
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await navigate(root);
    await expect(page.locator(".site-header")).toBeVisible();
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `overflow at ${width}`,
    );
    if (width === 390) {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
      await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
      await page.keyboard.press("Escape");
      await page.screenshot({ path: "test-results/home-mobile.png", fullPage: true });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.vellumFlush?.());
  await navigate(root + "/app");
  await expect(page.locator(".react-flow__node")).toHaveCount(6);
  await page.getByTitle("Add new note", { exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const bounds = await page.getByRole("dialog").boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391);
  await page.screenshot({ path: "test-results/app-mobile.png" });
  await page.keyboard.press("Escape");
  await navigate(root);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "test-results/home-desktop.png", fullPage: true });
  const manifestResponse = await page.request.get(root + "/downloads/releases.json");
  if (manifestResponse.ok()) {
    const manifest = await manifestResponse.json();
    for (const release of manifest.releases) {
      const response = await page.request.get(new URL(release.file, root).href);
      assert.equal(response.status(), 200);
      const bytes = await response.body();
      assert.equal(bytes.length, release.bytes);
      const { createHash } = await import("node:crypto");
      assert.equal(createHash("sha256").update(bytes).digest("hex"), release.sha256);
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: website interactions, screenshot assets, themes, live isolated demo/reset, clean private app, create/edit/persist, focus containment, double-click menu, keyboard resize, canvas navigation, v6 backup, merge import, Trash recovery, custom 404, five responsive widths, mobile dialog, and release file integrity. No page errors.",
  );
} catch (error) {
  await page.screenshot({ path: "test-results/failure.png", fullPage: true });
  console.error("Page errors:", errors);
  throw error;
} finally {
  await browser.close();
}
