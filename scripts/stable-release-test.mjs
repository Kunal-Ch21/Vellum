/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readWorkspace, writeWorkspace } from "./workspace-test-helpers.mjs";
const b = await chromium.launch({ args: ["--no-sandbox"] }),
  p = await b.newPage({
    viewport: { width: 1600, height: 1050 },
    serviceWorkers: "block",
    acceptDownloads: true,
  }),
  url = process.env.VELLUM_TEST_URL || "http://localhost:3210";
try {
  await p.goto(url + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  const welcome = await p.locator(".nb-editor-empty h2").innerText();
  await p.reload();
  await expect(p.locator(".notebook")).toBeVisible();
  assert.notEqual(await p.locator(".nb-editor-empty h2").innerText(), welcome);
  const task = (id) => ({
    id,
    title: "Note " + id,
    status: "todo",
    priority: "medium",
    tags: id === "b" ? [{ name: "Release", color: "#6d42c7", textColor: "#ffffff" }] : [],
    due: "",
    deleted: false,
    deletedAt: null,
    blocks: [
      { id: "text-" + id, type: "text", text: "First block " + id },
      { id: "next-" + id, type: "text", text: "Second block " + id },
    ],
  });
  await writeWorkspace(p, {
    tasks: { a: task("a"), b: task("b") },
    columns: { todo: ["a", "b"], inprogress: [], done: [] },
    columnOrder: ["todo", "inprogress", "done"],
    folders: [],
    edges: [],
  });
  await writeWorkspace(
    p,
    { layout: "notes", allTags: [{ name: "Release", color: "#6d42c7", textColor: "#ffffff" }] },
    "kanban:cfg:v2",
  );
  await p.reload();
  await p.getByRole("button", { name: "Dismiss folder reminder" }).click();
  await p.locator(".nb-note-open").filter({ hasText: "Note a" }).click();
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(p.getByLabel("Note due date", { exact: true })).toBeVisible();
  await p.getByRole("button", { name: "Note status", exact: true }).click();
  const opts = p.getByRole("listbox", { name: "Note status", exact: true });
  await expect(opts).toHaveCSS("opacity", "1");
  await opts.getByRole("option", { name: "Done", exact: true }).hover();
  await expect(opts.getByRole("option", { name: "Done", exact: true })).toHaveAttribute(
    "data-active",
    "true",
  );
  const bg = await opts
    .getByRole("option", { name: "Done", exact: true })
    .evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.notEqual(bg, "rgba(0, 0, 0, 0)");
  await opts.getByRole("option", { name: "Done", exact: true }).click();
  await p.getByRole("button", { name: "Note priority", exact: true }).click();
  await p.getByRole("option", { name: "High", exact: true }).click();
  await p.getByLabel("Note due date", { exact: true }).fill("2030-05-17");
  await p.getByRole("button", { name: "Add tag", exact: true }).click();
  await p
    .getByRole("group", { name: "Tag options" })
    .getByRole("button", { name: "Release", exact: true })
    .click();
  const fields = p.locator(".nb-content [data-block-type=text] textarea");
  await expect(fields).toHaveCount(2);
  assert.equal(await fields.first().evaluate((e) => getComputedStyle(e).resize), "none");
  const rows = p.locator(".nb-content [data-block-row]");
  assert.equal(await rows.first().evaluate((e) => getComputedStyle(e).borderTopWidth), "1px");
  assert.equal(await rows.nth(1).evaluate((e) => getComputedStyle(e).borderTopWidth), "1px");
  assert.equal(await p.getByText("MAKE ROOM FOR YOUR THOUGHTS", { exact: true }).count(), 0);
  await p.evaluate(() => window.vellumFlush());
  let saved = await readWorkspace(p);
  assert.equal(saved.tasks.a.status, "done");
  assert.equal(saved.tasks.a.priority, "high");
  assert.equal(saved.tasks.a.due, "2030-05-17");
  assert.equal(saved.tasks.a.tags[0].name, "Release");
  await p.screenshot({ path: "test-results/stable-notes-edit.png" });
  await p.getByRole("button", { name: "Raw", exact: true }).click();
  await p.locator(".nb-note-open").filter({ hasText: "Note b" }).click();
  await expect(p.getByRole("button", { name: "Edit", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(p.getByRole("button", { name: "Raw", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.reload();
  await p.locator(".nb-note-open").filter({ hasText: "Note a" }).click();
  await expect(p.getByRole("button", { name: "Edit", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(p.getByRole("button", { name: "Raw", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.getByRole("button", { name: "Read", exact: true }).click();
  await expect(p.getByLabel("Note due date", { exact: true })).toHaveCount(0);
  assert.ok(!(await p.locator(".nb-document").innerText()).includes("2030-05-17"));
  await p.getByRole("button", { name: "Edit", exact: true }).click();
  await p.getByRole("button", { name: "Formatted", exact: true }).click();
  assert.ok(
    await p
      .getByRole("button", { name: "Open note editor", exact: true })
      .locator("svg.lucide-square-pen")
      .count(),
  );
  await p.getByRole("button", { name: "Open note editor", exact: true }).click();
  const modal = p.getByRole("dialog", { name: "Edit note", exact: true });
  await expect(modal).toBeVisible();
  let main = await modal.locator(".note-editor-content").boundingBox(),
    side = await modal.locator(".note-editor-properties").boundingBox(),
    box = await modal.boundingBox();
  assert.ok(main.width > 1000);
  assert.ok(side.x > box.width - 320 && side.x + side.width < box.width - 10);
  assert.equal(
    await modal
      .locator("textarea")
      .first()
      .evaluate((e) => getComputedStyle(e).resize),
    "none",
  );
  await p.screenshot({ path: "test-results/stable-full-editor.png" });
  await modal.getByRole("button", { name: "Cancel", exact: true }).click();
  await p.getByRole("button", { name: "Settings", exact: true }).click();
  const settings = p.getByRole("dialog", { name: "Settings", exact: true });
  const search = settings.getByRole("searchbox", { name: "Search settings" });
  await search.fill("updates");
  await expect(settings.getByRole("heading", { name: "Info & Update", exact: true })).toBeVisible();
  let sr = await settings.locator(".settings-search").boundingBox(),
    layout = await settings.locator(".settings-layout").boundingBox();
  assert.ok(layout.y >= sr.y + sr.height);
  assert.equal(
    await settings.locator(".settings-search").evaluate((e) => getComputedStyle(e).position),
    "relative",
  );
  await p.screenshot({ path: "test-results/stable-settings.png" });
  await settings.getByRole("button", { name: "Done", exact: true }).click();
  await p.getByRole("button", { name: "Help & formatting", exact: true }).click();
  const help = p.getByRole("dialog", { name: "Vellum help" });
  await help.getByPlaceholder("Search help, functions and shortcuts…").fill("nothing-matches");
  const download = p.waitForEvent("download");
  await help.getByRole("button", { name: "Download full guide (.md)", exact: true }).click();
  const d = await download;
  assert.equal(d.suggestedFilename(), "Vellum-1.0.0-Guide.md");
  await d.saveAs("test-results/Vellum-1.0.0-Guide.md");
  const text = await readFile(await d.path(), "utf8");
  for (const term of [
    "Calculation functions",
    "INTEGRAL",
    "Your keyboard shortcuts",
    "Printing notes",
    "Native files and AI interoperability",
    "Read/Edit",
  ])
    assert.ok(text.includes(term));
  assert.ok(!text.includes("First block a"));
  await help.getByRole("button", { name: "Got it", exact: true }).click();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("button", { name: "Open note editor", exact: true }).click();
  await expect(modal).toBeVisible();
  assert.ok(
    await modal.locator(".note-editor-content").evaluate((e) => e.scrollWidth <= e.clientWidth + 2),
  );
  assert.ok(await modal.evaluate((e) => e.scrollWidth <= e.clientWidth + 2));
  await modal.evaluate((e) =>
    Promise.all(e.getAnimations().map((a) => a.finished.catch(() => {}))),
  );
  await p.screenshot({ path: "test-results/stable-mobile-editor.png" });
  await modal.getByRole("button", { name: "Cancel", exact: true }).click();
  await p.getByRole("button", { name: "Help & formatting", exact: true }).click();
  await expect(help).toBeVisible();
  assert.ok(await help.evaluate((e) => e.scrollWidth <= e.clientWidth + 2));
  await help.getByRole("button", { name: "Got it", exact: true }).click();
  console.log(
    "PASS stable 1.0: note metadata editing/saving and read-mode due hiding, persistent modes across notes/restarts, visible text-block borders/no resize grips, new editor icon, wide right-sidebar desktop and mobile stacking, Settings search geometry, hovered dropdown highlighting, full unfiltered Help download and launch-rotating welcome quotes.",
  );
} catch (e) {
  console.log(await p.locator("body").innerText());
  await p.screenshot({ path: "test-results/stable-failure.png" });
  throw e;
} finally {
  await b.close();
}
