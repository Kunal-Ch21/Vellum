/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { writeWorkspace } from "./workspace-test-helpers.mjs";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({
  serviceWorkers: "block",
  acceptDownloads: true,
  viewport: { width: 1440, height: 1000 },
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
await mkdir("test-results", { recursive: true });
try {
  await p.goto((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const blocks = Object.values(DEMO_BOARD.tasks).flatMap((t) => t.blocks),
    t = { ...DEMO_BOARD.tasks.welcome, id: "all", title: "Appearance", blocks };
  await writeWorkspace(p, {
    tasks: { all: t },
    folders: [],
    edges: [],
    columns: { todo: ["all"], inprogress: [], done: [] },
    columnOrder: ["todo", "inprogress", "done"],
  });
  await p.reload();
  await expect(p.locator(".nb-note")).toHaveCount(1);
  await p.locator(".nb-note").click();
  await p.getByRole("button", { name: "Settings", exact: true }).click();
  await p.getByRole("switch", { name: "Dark mode", exact: true }).click();
  await p.getByRole("button", { name: "Done", exact: true }).click();
  await p.getByRole("button", { name: "Export notes", exact: true }).click();
  for (const themed of [false, true]) {
    if (themed)
      await p
        .getByRole("checkbox", { name: "Keep current theme colors & backgrounds", exact: true })
        .check();
    for (const [label, ext] of [
      ["HTML", "html"],
      ["Word (.docx)", "docx"],
    ]) {
      const wait = p.waitForEvent("download");
      await p.getByRole("button", { name: label, exact: true }).click();
      const d = await wait,
        path = "test-results/appearance-" + (themed ? "theme" : "paper") + "." + ext;
      await d.saveAs(path);
      if (ext === "html") {
        const html = await readFile(path, "utf8");
        assert.ok(
          (html.match(/data:image\/png;base64/g) || []).length >= 2,
          "Both chart and graph must remain actual embedded images",
        );
        assert.equal(html.includes("body{background:"), themed);
      } else {
        const files = execFileSync("unzip", ["-Z1", path], { encoding: "utf8" });
        assert.ok(files.split("\n").filter((s) => s.startsWith("word/media/")).length >= 2);
      }
    }
    await p.getByRole("button", { name: "PDF · preview", exact: true }).click();
    await expect(p.locator(".export-print-sheet svg").first()).toBeVisible();
    const bg = await p
      .locator(".export-print-sheet")
      .evaluate((n) => getComputedStyle(n).backgroundColor);
    assert.equal(bg === "rgb(255, 255, 255)", !themed);
    await p.pdf({
      path: "test-results/appearance-" + (themed ? "theme" : "paper") + ".pdf",
      printBackground: true,
    });
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS export appearance: HTML and Word embed real chart/graph images in both paper and theme modes; printable PDF renders graphics and correctly switches white/dark background.",
  );
} finally {
  await b.close();
}
