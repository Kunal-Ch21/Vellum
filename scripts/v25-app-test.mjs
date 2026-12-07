/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { writeWorkspace, decodeVlm } from "./workspace-test-helpers.mjs";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { unzipSync } from "fflate";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const root = process.env.VELLUM_TEST_URL || "http://localhost:3210";
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const board = structuredClone(DEMO_BOARD);
  board.folders = [{ id: "research", name: "Shared research" }];
  board.tasks.reading.folderId = "research";
  await writeWorkspace(p, board);
  await p.reload();
  await expect(p.locator(".nb-note")).toHaveCount(5);
  await p.getByRole("button", { name: "Dismiss folder reminder" }).click();
  await p
    .locator(".nb-note")
    .filter({ hasText: "Notes from the reading corner" })
    .locator(".nb-note-open")
    .click();
  const toggle = p.getByRole("button", { name: "Hide notes list", exact: true });
  assert.equal(await toggle.evaluate((el) => el.parentElement.className), "nb-editor-toolbar");
  await toggle.click();
  await expect(p.locator(".nb-list")).not.toBeVisible();
  await expect(p.getByRole("button", { name: "Show notes list", exact: true })).toHaveCount(1);
  await p.getByRole("button", { name: "Show notes list", exact: true }).click();
  await expect(p.locator(".nb-list")).toBeVisible();
  await p.getByRole("button", { name: "Expand note", exact: true }).click();
  const d = p.getByRole("dialog");
  await expect(d).toBeVisible();
  let r = await d.boundingBox();
  assert.ok(
    Math.abs(r.x) < 1 &&
      Math.abs(r.y) < 1 &&
      Math.abs(r.width - 1440) < 1 &&
      Math.abs(r.height - 1000) < 1,
    JSON.stringify(r),
  );
  await p.getByRole("button", { name: "Close", exact: true }).first().click();
  await p.locator(".nb-bulk").getByRole("button", { name: "Select all", exact: true }).click();
  await expect(p.getByRole("button", { name: "Clear selection", exact: true })).toHaveText(
    "Clear selection",
  );
  await expect(p.getByRole("button", { name: "Delete selected notes", exact: true })).toHaveText(
    "",
  );
  await p.getByRole("button", { name: "Clear selection", exact: true }).click();
  await expect(
    p.locator(".nb-bulk").getByRole("button", { name: "Select all", exact: true }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = p.getByRole("dialog", { name: "Settings", exact: true });
  await expect.poll(async () => Math.round((await settings.boundingBox()).height)).toBe(720);
  const h = (await settings.boundingBox()).height;
  for (const tab of ["Theme", "Keyboard shortcuts", "Info & Update", "All"]) {
    await settings.getByRole("button", { name: tab, exact: true }).click();
    assert.ok(Math.abs((await settings.boundingBox()).height - h) < 1, tab);
  }
  await settings.getByRole("button", { name: "Theme", exact: true }).click();
  const volume = settings.getByRole("slider", { name: "Interaction sound volume" });
  await volume.fill("55");
  await expect(settings.locator("output")).toHaveText("55%");
  await settings.getByRole("button", { name: "Preview sound", exact: true }).click();
  assert.equal(await p.evaluate(() => localStorage.getItem("vellum-ui-volume")), "0.55");
  await settings.getByRole("button", { name: "Done", exact: true }).click();
  const ev = p.waitForEvent("download");
  await p.getByTitle("Download board data", { exact: true }).click();
  const download = await ev,
    bytes = await readFile(await download.path());
  assert.equal(bytes[0], 80);
  assert.equal(bytes[1], 75);
  assert.ok(Object.keys(unzipSync(bytes)).some((n) => n.includes("Shared%20research")));
  const unpacked = decodeVlm(bytes);
  assert.equal(Object.keys(unpacked.board.tasks).length, 5);
  assert.equal(unpacked.board.folders[0].name, "Shared research");
  await p.locator("input[type=file]").first().setInputFiles({
    name: "shared.vlm",
    mimeType: "application/vnd.vellum.workspace",
    buffer: bytes,
  });
  await expect(p.locator(".nb-note")).toHaveCount(10);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => window.vellumFlush());
  await p.reload();
  await expect(p.locator(".nb-note")).toHaveCount(10);
  await p.locator(".nb-note").first().locator(".nb-note-open").click();
  await p.getByRole("button", { name: "Expand note", exact: true }).click();
  await expect
    .poll(async () => Math.round((await p.getByRole("dialog").boundingBox()).width))
    .toBe(390);
  r = await p.getByRole("dialog").boundingBox();
  assert.ok(
    Math.abs(r.x) < 1 &&
      Math.abs(r.y) < 1 &&
      Math.abs(r.width - 390) < 1 &&
      Math.abs(r.height - 844) < 1,
    JSON.stringify(r),
  );
  console.log(
    "PASS v2.5: truly full-viewport notes desktop/mobile, anchored replacing pane button, original Clear selection + delete icon, stable Settings tabs, saved sound volume, compressed ZIP package export and actual folder/note merge import.",
  );
} catch (e) {
  console.error(e);
  throw e;
} finally {
  await b.close();
}
