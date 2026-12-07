/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { readWorkspace } from "./workspace-test-helpers.mjs";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const c = await b.newContext({
  viewport: { width: 1440, height: 1000 },
  serviceWorkers: "block",
  acceptDownloads: true,
});
const p = await c.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const root = process.env.VELLUM_TEST_URL || "http://localhost:3100";
await mkdir("test-results", { recursive: true });
const note = async (title, text) => {
  await p.getByRole("button", { name: "Create note", exact: true }).click();
  await p.getByRole("textbox", { name: "Note title", exact: true }).fill(title);
  await p.locator(".nb-content textarea").first().fill(text);
  await p.getByRole("button", { name: "Read", exact: true }).click();
};
const folder = async (name) => {
  await p.getByRole("button", { name: "New folder", exact: true }).click();
  await p.getByRole("textbox", { name: "Folder name" }).fill(name);
  await p.getByRole("textbox", { name: "Folder name" }).press("Enter");
  await expect(p.getByRole("dialog")).toHaveCount(0);
};
try {
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  await folder("Research");
  await note("Crimson notebook", "A field of possibilities.");
  await note("Project constellation", "An unfinished exploration.");
  await p.locator("#board-search").fill("constell");
  await expect(p.locator(".nb-note")).toHaveCount(1);
  await expect(p.locator(".nb-note-title")).toContainText("Project constellation");
  await p.locator("#board-search").fill("possib");
  await expect(p.locator(".nb-note")).toHaveCount(1);
  await p.locator("#board-search").fill("");
  await p.locator("#board-search").blur();
  assert.equal(await p.locator("#notebook-search").count(), 0);
  await p.getByRole("button", { name: "Sort notes", exact: true }).click();
  await p.getByRole("option", { name: "Title A–Z", exact: true }).click();
  await expect(p.locator(".nb-note-title strong")).toHaveText([
    "Crimson notebook",
    "Project constellation",
  ]);
  await p.getByRole("button", { name: "Sort notes", exact: true }).click();
  await p.keyboard.press("Home");
  await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Settings", exact: true }).click();
  await p.getByRole("switch", { name: "Dark mode", exact: true }).click();
  await p.getByRole("button", { name: "Color theme", exact: true }).click();
  await expect(p.locator(".palette-grid [role=option]")).toHaveCount(16);
  await p.getByRole("option", { name: "Crimson", exact: true }).click();
  await expect(p.locator("html")).toHaveAttribute("data-app-palette", "crimson");
  await p.getByRole("button", { name: "Color theme", exact: true }).click();
  await p.keyboard.press("Home");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Enter");
  await expect(p.locator("html")).toHaveAttribute("data-app-palette", "ocean");
  await p.getByRole("button", { name: "Color theme", exact: true }).click();
  await p.getByRole("option", { name: "Forest", exact: true }).click();
  const sounds = p.getByRole("button", { name: /Mute UI sounds|Enable UI sounds/ });
  await expect(sounds).toBeVisible();
  await p.screenshot({ path: "test-results/polish-settings.png" });
  await p.getByRole("button", { name: "Done", exact: true }).click();
  await expect(
    p.locator(".workspace-topbar").getByRole("button", { name: /Mute UI sounds|Enable UI sounds/ }),
  ).toHaveCount(0);
  await p.getByRole("button", { name: "Create note", exact: true }).click();
  await p.getByRole("textbox", { name: "Note title", exact: true }).fill("Links and commands");
  await p.locator(".nb-content textarea").first().press("/");
  await expect(p.getByRole("listbox", { name: "Slash commands" })).toBeVisible();
  await p.getByRole("option", { name: "Heading", exact: true }).click();
  await p.locator(".nb-content [data-block-type=heading] input").fill("An idea worth keeping");
  await p.locator(".notion-tail textarea").fill("");
  await p.locator(".notion-tail textarea").press("Control+Enter");
  await p.getByPlaceholder("Add a block — text, heading, images, table, chart, graph").fill("text");
  await p.keyboard.press("Enter");
  const field = p.locator(".nb-content textarea").first();
  await field.fill("See @Crim");
  await expect(p.getByRole("listbox", { name: "Mention a note" })).toBeVisible();
  await field.press("Enter");
  await expect(field).toHaveValue(/\[Crimson notebook\]\(#note=/);
  await p.getByRole("button", { name: "Read", exact: true }).click();
  await p.getByRole("link", { name: "↗ Crimson notebook", exact: true }).click();
  await expect(p.getByRole("dialog", { name: "Crimson notebook", exact: true })).toBeVisible();
  await p.keyboard.press("Escape");
  await p.getByRole("button", { name: "Export notes", exact: true }).click();
  const download = async (label, name) => {
    const wait = p.waitForEvent("download");
    await p.getByRole("button", { name: label, exact: true }).click();
    const d = await wait;
    assert.equal(d.suggestedFilename(), name);
    await d.saveAs("test-results/" + name);
    assert.ok((await readFile("test-results/" + name)).length > 10);
  };
  await download("Word (.docx)", "Links and commands.docx");
  await download("Markdown", "Links and commands.md");
  await download("HTML", "Links and commands.html");
  await download("Vellum note (.nlm)", "Links and commands.nlm");
  await download("Plain text", "Links and commands.txt");
  await p.getByRole("button", { name: "PDF · preview", exact: true }).click();
  await expect(p.locator(".export-print-sheet")).toContainText("An idea worth keeping");
  await p.emulateMedia({ media: "print" });
  assert.equal(
    await p.locator(".export-print-sheet").evaluate((el) => getComputedStyle(el).visibility),
    "visible",
  );
  await p.pdf({ path: "test-results/notes-export.pdf", format: "A4", printBackground: true });
  await p.emulateMedia({ media: "screen" });
  await p
    .getByRole("dialog", { name: "Export notes" })
    .getByRole("button", { name: "Close", exact: true })
    .last()
    .click();
  await p.getByRole("checkbox", { name: "Select note Crimson notebook", exact: true }).check();
  await p.getByRole("checkbox", { name: "Select note Project constellation", exact: true }).check();
  await expect(p.getByText("2 selected", { exact: true })).toBeVisible();
  await p.getByRole("button", { name: "Delete selected notes", exact: true }).click();
  await expect(p.locator(".nb-note")).toHaveCount(1);
  await folder("Personal");
  await note("Only personal", "Different folder, different canvas");
  await p
    .locator(".workspace-view-switch")
    .getByRole("button", { name: "Canvas", exact: true })
    .click();
  await expect(p.locator(".react-flow__node")).toHaveCount(1);
  await expect(p.locator(".react-flow__node")).toContainText("Only personal");
  await p.getByRole("button", { name: "Canvas folder", exact: true }).click();
  await p.getByRole("option", { name: "Research", exact: true }).click();
  await expect(p.locator(".react-flow__node")).toHaveCount(1);
  await expect(p.locator(".react-flow__node")).toContainText("Links and commands");
  await p.getByRole("button", { name: "Canvas folder", exact: true }).click();
  await p.getByRole("option", { name: "All notes", exact: true }).click();
  await expect(p.locator(".react-flow__node")).toHaveCount(2);
  await p
    .locator(".react-flow__node")
    .first()
    .click({ position: { x: 4, y: 4 } });
  await p
    .locator(".react-flow__node")
    .last()
    .click({ position: { x: 4, y: 4 }, modifiers: ["Shift"] });
  await expect(p.getByText("2 notes · 0 connections selected", { exact: true })).toBeVisible();
  await p.keyboard.press("Delete");
  await expect(p.locator(".react-flow__node")).toHaveCount(0);
  await p
    .locator(".workspace-view-switch")
    .getByRole("button", { name: "Notes", exact: true })
    .click();
  await p.getByRole("button", { name: "Actions for folder Research", exact: true }).click();
  await p.getByRole("menuitem", { name: "Delete folder…", exact: true }).click();
  await p.getByRole("button", { name: "Delete folder", exact: true }).click();
  await p.keyboard.press("Alt+t");
  await p.getByRole("dialog").locator("summary").filter({ hasText: "Research" }).click();
  await expect(p.locator(".folder-tree")).toContainText("Links and commands");
  await p.keyboard.press("Escape");
  await p.screenshot({ path: "test-results/polish-notes.png" });
  const board = await readWorkspace(p);
  assert.equal(Object.values(board.tasks).filter((t) => !t.deleted).length, 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS polish: folder Enter creation, partial title/content search, one search bar, keyboard sort/mode/palette grid, settings sounds, slash replacement, note mention navigation, DOCX/MD/HTML/JSON/TXT downloads, printable PDF, list multi-delete, folder-isolated canvases, Canvas multi-delete and expandable folder Trash.",
  );
} catch (e) {
  await p.screenshot({ path: "test-results/polish-failure.png" });
  console.log(await p.locator("[role=menu]").allTextContents());
  throw e;
} finally {
  await b.close();
}
