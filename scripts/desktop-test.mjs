import { _electron as electron, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
const dir = path.resolve(".desktop-test");
await mkdir(dir, { recursive: true });
let app;
try {
  app = await electron.launch({ args: ["--no-sandbox", `--user-data-dir=${dir}`, "desktop"] });
  let page = await app.firstWindow();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(page.getByTitle("Add new task")).toBeVisible();
  await page.getByTitle("Add new task").click();
  await page.getByPlaceholder("What needs doing?").fill("Desktop persistence test");
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await page.waitForTimeout(500);
  assert.deepEqual(
    await app.evaluate(({ BrowserWindow }) => {
      const options = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences();
      return {
        nodeIntegration: options.nodeIntegration,
        contextIsolation: options.contextIsolation,
        sandbox: options.sandbox,
      };
    }),
    { nodeIntegration: false, contextIsolation: true, sandbox: true },
  );
  const backupPath = path.join(dir, "desktop-backup.json");
  await app.evaluate(({ session }, file) => {
    session.defaultSession.once("will-download", (_event, item) => item.setSavePath(file));
  }, backupPath);
  await page.getByTitle("Download board data").click();
  await expect
    .poll(async () => {
      try {
        return JSON.parse(await readFile(backupPath, "utf8")).version;
      } catch {
        return null;
      }
    })
    .toBe("v6");
  await app.close();
  app = await electron.launch({ args: ["--no-sandbox", `--user-data-dir=${dir}`, "desktop"] });
  page = await app.firstWindow();
  await expect(
    page.getByRole("button", { name: "Desktop persistence test", exact: true }),
  ).toBeVisible();
  assert.deepEqual(errors, []);
  console.log(
    "PASS Linux Electron shell: bundled app, secure webPreferences, create/save, actual native backup download, persistence across process restart. Windows installer itself still requires Windows testing.",
  );
} finally {
  if (app) await app.close();
  await rm(dir, { recursive: true, force: true });
}
