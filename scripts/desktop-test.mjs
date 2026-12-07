/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import{decodeVlm}from"./workspace-test-helpers.mjs";
import { _electron as electron, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
const dir = path.resolve(".desktop-test");
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
let app;
async function launch() {
  app = await electron.launch({ args: ["--no-sandbox", `--user-data-dir=${dir}`, "desktop"] });
  return await app.firstWindow();
}
try {
  let page = await launch();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(page.locator(".desktop-titlebar")).toBeVisible();
  await expect(page.locator(".notebook")).toBeVisible();
  await expect(page.locator(".workspace-topbar [data-app-brand]")).toBeHidden();
  await page.evaluate(() => {
    window.__uiEvents = [];
    window.addEventListener("vellum:ui-sound", (e) => window.__uiEvents.push(e.detail.kind));
  });
  assert.equal(await app.evaluate(({ Menu }) => Menu.getApplicationMenu()), null);
  assert.deepEqual(
    await app.evaluate(({ BrowserWindow }) => {
      const o = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
      return {
        nodeIntegration: o.nodeIntegration,
        contextIsolation: o.contextIsolation,
        sandbox: o.sandbox,
      };
    }),
    { nodeIntegration: false, contextIsolation: true, sandbox: true },
  );
  assert.deepEqual(await page.evaluate(() => Object.keys(window.vellumWindow).sort()), [
    "close",
    "isMaximized",
    "maximize",
    "minimize",
    "onState",
  ]);
  await page.getByRole("button", { name: "Maximize window", exact: true }).click();
  assert.equal(
    await page.evaluate(() => window.vellumWindow.isMaximized()),
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMaximized()),
  );
  await page.getByRole("button", { name: "Create note", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Note title", exact: true })
    .fill("Desktop persistence test");
  await page.locator(".nb-content textarea").first().fill("A real native notebook.");
  await page.evaluate(() => window.vellumFlush());
  const backupPath = path.join(dir, "desktop-backup.vlm");
  await app.evaluate(({ session }, file) => {
    session.defaultSession.once("will-download", (_event, item) => item.setSavePath(file));
  }, backupPath);
  await page.getByTitle("Download board data", { exact: true }).click();
  await expect
    .poll(async () => {
      try {
        return decodeVlm(await readFile(backupPath)).version;
      } catch {
        return null;
      }
    })
    .toBe("v6");
  assert.ok(
    (await page.evaluate(() => window.__uiEvents)).length > 0,
    "native UI synthesizes interaction/event earcons",
  );
  const wordPath = path.join(dir, "native-note.docx");
  await app.evaluate(({ session }, file) => {
    session.defaultSession.once("will-download", (_event, item) => item.setSavePath(file));
  }, wordPath);
  await page.getByRole("button", { name: "Export notes", exact: true }).click();
  await page.getByRole("button", { name: "Word (.docx)", exact: true }).click();
  await expect
    .poll(async () => {
      try {
        return (await readFile(wordPath)).subarray(0, 2).toString();
      } catch {
        return "";
      }
    })
    .toBe("PK");
  await page
    .getByRole("dialog", { name: "Export notes" })
    .getByRole("button", { name: "Close", exact: true })
    .last()
    .click();
  await page.screenshot({ path: "test-results/native-desktop-custom-chrome.png" });
  // Real renderer close button exercises save-before-close IPC rather than killing the process.
  const exited = app.waitForEvent("close");
  await page.getByRole("button", { name: "Close window", exact: true }).click();
  await exited;
  app = null;
  page = await launch();
  await expect(page.locator(".nb-note-title strong")).toHaveText(["Desktop persistence test"]);
  await page.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(1);
  await page.evaluate(() => window.vellumFlush());
  assert.deepEqual(errors, []);
  console.log(
    "PASS Linux Electron: custom frameless titlebar, no native menu, secure scoped preload, maximize IPC/state consistency (Xvfb has no window manager), create/save, native backup download, custom close with save barrier, IndexedDB persistence across process restart and notes/canvas switch. Windows device testing still required.",
  );
} finally {
  if (app) await app.close();
  await rm(dir, { recursive: true, force: true });
}
