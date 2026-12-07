/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { _electron as electron, expect } from "@playwright/test";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
const dir = await mkdtemp(path.join(os.tmpdir(), "vellum-native-"));
await writeFile(path.join(dir, "original.txt"), "This is the live original.");
let app;
try {
  app = await electron.launch({
    args: ["--no-sandbox", `--user-data-dir=${path.join(dir, "profile")}`, "desktop"],
  });
  const p = await app.firstWindow();
  await expect(p.locator(".notebook")).toBeVisible();
  await app.evaluate(({ dialog }, dir) => {
    dialog.showOpenDialog = async (options) => ({
      canceled: false,
      filePaths: [options.properties.includes("openDirectory") ? dir : dir + "/original.txt"],
    });
  }, dir);
  await p.getByRole("button", { name: "Create note", exact: true }).click();
  await p.getByRole("textbox", { name: "Note title", exact: true }).fill("Native folder");
  await p.locator("[data-block-type=text] textarea").first().fill("Saved outside browser data");
  await p.getByRole("button", { name: "Choose folder", exact: true }).click();
  await expect(p.locator(".nb-note-title strong")).toHaveText(["Native folder"]);
  await expect
    .poll(async () => {
      try {
        return !!JSON.parse(await readFile(path.join(dir, "Native folder.nlm"), "utf8")).note;
      } catch {
        return false;
      }
    })
    .toBe(true);
  await expect(p.getByRole("button", { name: "Choose folder", exact: true })).toHaveCount(0);
  await p.locator(".nb-note-open").click();
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  const field = p.locator("[data-block-type=text] textarea").first();
  await field.focus();
  await field.press("Control+End");
  await field.press("Control+Space");
  await p.getByRole("option", { name: "Link original file", exact: true }).click();
  await expect(field).toHaveValue(/#file=/);
  await p.getByRole("button", { name: "Read", exact: true }).click();
  await p.getByRole("link", { name: "original.txt", exact: true }).click();
  await expect(p.getByRole("dialog", { name: "original.txt", exact: true })).toContainText(
    "This is the live original.",
  );
  await p.keyboard.press("Escape");
  await writeFile(path.join(dir, "original.txt"), "Changed original, not a copy.");
  await p.getByRole("link", { name: "original.txt", exact: true }).click();
  await expect(p.getByRole("dialog", { name: "original.txt", exact: true })).toContainText(
    "Changed original, not a copy.",
  );
  await p.keyboard.press("Escape");
  await rm(path.join(dir, "original.txt"));
  await p.getByRole("link", { name: "original.txt", exact: true }).click();
  await expect(
    p.getByRole("button", { name: "Reconnect original file", exact: true }),
  ).toBeVisible();
  await writeFile(path.join(dir, "original.txt"), "Reconnected live original.");
  await p.getByRole("button", { name: "Reconnect original file", exact: true }).click();
  await expect(p.getByRole("dialog", { name: "original.txt", exact: true })).toContainText(
    "Reconnected live original.",
  );
  await p.keyboard.press("Escape");
  await p.evaluate(() => window.vellumFlush());
  await expect
    .poll(async () => JSON.parse(await readFile(path.join(dir, "Native folder.nlm"), "utf8")).note)
    .not.toBeNull();
  console.log(
    "PASS real Electron filesystem: chosen-folder migration, actual individual uncompressed .nlm disk writes, live-original link through restricted picker, popup reflects external edits with no duplicated file.",
  );
} catch (e) {
  if (app) console.log(await (await app.firstWindow()).locator("body").innerText());
  throw e;
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
