/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ serviceWorkers: "block" });
await p.addInitScript(() => {
  Object.defineProperty(window, "indexedDB", { value: undefined });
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
          folder: localStorage.getItem("disk-folder"),
          available: !!localStorage.getItem("disk-folder"),
        };
      if (action === "choose") {
        localStorage.setItem("disk-folder", "Native destination");
        return {
          folder: "Native destination",
          existing: JSON.parse(localStorage.getItem("disk-file") || "null"),
        };
      }
      if (action === "write") {
        localStorage.setItem("disk-file", JSON.stringify(data));
        return true;
      }
      if (action === "read") return JSON.parse(localStorage.getItem("disk-file") || "null");
      throw Error("Unexpected operation " + action);
    },
  };
});
try {
  await p.goto((process.env.VELLUM_TEST_URL || "http://localhost:3200") + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  await p.getByRole("button", { name: "Create note", exact: true }).click();
  await p
    .getByRole("textbox", { name: "Note title", exact: true })
    .fill("No IndexedDB needed for native folder");
  await Promise.all([
    p.waitForEvent("load"),
    p.getByRole("button", { name: "Choose folder", exact: true }).click(),
  ]);
  await expect(p.locator(".nb-note-title strong")).toHaveText([
    "No IndexedDB needed for native folder",
  ]);
  await p.locator(".nb-note-open").click();
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  await p.locator("[data-block-type=text] textarea").first().fill("Folder still primary");
  await expect(p.locator("[data-block-type=text] textarea").first()).toHaveValue(
    "Folder still primary",
  );
  await p.waitForTimeout(500);
  await p.evaluate(() => window.vellumFlush());
  await expect
    .poll(() =>
      p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("test-tree")).files)),
    )
    .toContain("Folder still primary");
  await p.evaluate(() => {
    localStorage.removeItem("kanban:v6");
    localStorage.removeItem("kanban:cfg:v2");
  });
  await p.reload();
  await expect(p.locator(".nb-note-title strong")).toHaveText([
    "No IndexedDB needed for native folder",
  ]);
  console.log(
    "PASS native-folder bridge survives entirely unavailable IndexedDB: migration, direct save, reload with cache cleared. Mock disk only, not a physical device.",
  );
} catch (e) {
  console.log(await p.locator("body").innerText());
  throw e;
} finally {
  await b.close();
}
