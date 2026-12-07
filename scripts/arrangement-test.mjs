/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readWorkspace, writeWorkspace } from "./workspace-test-helpers.mjs";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({
  viewport: { width: 1440, height: 1000 },
  serviceWorkers: "block",
  reducedMotion: "reduce",
  acceptDownloads: true,
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const root = process.env.VELLUM_TEST_URL || "http://localhost:3100";
const board = () => readWorkspace(p);
const base = structuredClone(DEMO_BOARD.tasks.welcome);
async function drag(from, to) {
  const a = await from.boundingBox(),
    z = await to.boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  await p.mouse.move(z.x + 25, z.y + z.height - 4, { steps: 20 });
  await p.mouse.up();
}
try {
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  await writeWorkspace(p, {
    tasks: Object.fromEntries(
      ["a", "b", "c"].map((id, i) => [
        id,
        {
          ...base,
          id,
          title: "Note " + id,
          folderId: "f",
          due: ["2027-03-12", "2027-01-01", ""][i],
          pos: { x: 120 + i * 430, y: 140 },
        },
      ]),
    ),
    columns: { todo: ["a", "b", "c"], inprogress: [], done: [] },
    columnOrder: ["todo", "inprogress", "done"],
    noteOrder: ["a", "b", "c"],
    folders: [
      { id: "f", name: "Research" },
      { id: "g", name: "Personal" },
    ],
    edges: [
      { id: "ab", source: "a", target: "b" },
      { id: "bc", source: "b", target: "c" },
    ],
  });
  await p.reload();
  await expect(p.locator(".nb-note")).toHaveCount(3);
  await expect(
    p.locator(".nb-list").getByRole("button", { name: "Hide folders", exact: true }),
  ).toBeVisible();
  await p.getByRole("button", { name: "Hide folders", exact: true }).click();
  await expect(p.getByRole("button", { name: "Show folders", exact: true })).toBeVisible();
  await p.getByRole("button", { name: "Show folders", exact: true }).click();
  const pane = p.getByRole("separator", { name: "Resize folders pane" });
  await pane.focus();
  await p.keyboard.press("ArrowRight");
  assert.equal(await pane.getAttribute("aria-valuenow"), "230");
  await pane.hover({position:{x:2,y:80}});
  const r = await pane.boundingBox();
  await p.mouse.move(r.x + 2, r.y + 80);
  await p.mouse.down();
  await p.mouse.move(r.x + 72, r.y + 80, { steps: 8 });
  await p.mouse.up();
  await expect(pane).toHaveAttribute("aria-valuenow", "300");
  await board();
  await p.reload();
  await expect(pane).toHaveAttribute("aria-valuenow", "300");
  await p.getByRole("button", { name: "Sort notes", exact: true }).click();
  await p.getByRole("option", { name: "Due date · soonest", exact: true }).click();
  await expect(p.locator(".nb-note-title strong")).toHaveText(["Note b", "Note a", "Note c"]);
  await p.getByRole("button", { name: "Sort notes", exact: true }).click();
  await p.getByRole("option", { name: "Manual order", exact: true }).click();
  await drag(
    p.getByRole("button", { name: "Drag folder Research", exact: true }),
    p.locator(".nb-folder-row[data-drag-id=g]"),
  );
  assert.deepEqual(
    (await board()).folders.map((f) => f.id),
    ["g", "f"],
  );
  await drag(
    p.getByRole("button", { name: "Drag note Note a", exact: true }),
    p.locator(".nb-note[data-drag-id=c]"),
  );
  assert.deepEqual((await board()).noteOrder, ["b", "c", "a"]);
  await p.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(p.locator(".react-flow__node")).toHaveCount(3);
  await expect(p.locator(".canvas-folder-picker")).toBeVisible();
  await p.waitForTimeout(400);

  const node = (id) => p.locator(".react-flow__node[data-id=" + id + "]");
  async function selectAB() {
    await p.keyboard.press("Escape");
    await node("a").click({ position: { x: 4, y: 4 } });
    await p.keyboard.down("Control");
    await node("b").click({ position: { x: 4, y: 4 } });
    await p.keyboard.up("Control");
    await expect(p.locator(".react-flow__node.selected")).toHaveCount(2);
  }
  async function link(from, to, reverse = false) {
    await node(from).locator("[data-handleid=t-right]").hover();
    const a = await node(from)
        .locator('[data-handleid="' + (reverse ? "t-right" : "s-right") + '"]')
        .boundingBox(),
      z = await node(to)
        .locator('[data-handleid="' + (reverse ? "s-left" : "t-left") + '"]')
        .boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 20 });
    await p.mouse.up();
  }
  await selectAB();
  await link("a", "c");
  await expect
    .poll(async () => (await board()).edges.some((e) => e.source === "a" && e.target === "c"))
    .toBe(true);
  await expect
    .poll(async () => (await board()).edges.some((e) => e.source === "b" && e.target === "c"))
    .toBe(true);
  await selectAB();
  await link("c", "a", true);
  await expect
    .poll(async () => (await board()).edges.some((e) => e.source === "c" && e.target === "a"))
    .toBe(true);
  await expect
    .poll(async () => (await board()).edges.some((e) => e.source === "c" && e.target === "b"))
    .toBe(true);
  // Undo both added groups before checking the original directed chain layout.
  await p.keyboard.press("Control+z");
  await p.keyboard.press("Control+z");
  await p.keyboard.press("Escape");
  await p.mouse.click(1000, 780, { button: "right" });
  await p.getByRole("menuitem", { name: "Layout", exact: true }).hover();
  await expect(
    p.getByRole("menu", { name: "Layout", exact: true }).getByRole("menuitem"),
  ).toHaveCount(3);
  await p.getByRole("menuitem", { name: "Tree · top to bottom", exact: true }).click();
  await expect
    .poll(async () => (await board()).tasks.b.pos.y > (await board()).tasks.a.pos.y)
    .toBe(true);
  const laid = await board();
  assert.ok(laid.tasks.c.pos.y > laid.tasks.b.pos.y);
  await p.keyboard.press("Control+z");
  await expect.poll(async () => (await board()).tasks.b.pos.y).toBe(140);
  await p.keyboard.press("Control+Shift+z");
  await expect.poll(async () => (await board()).tasks.b.pos.y).toBe(laid.tasks.b.pos.y);
  await p.mouse.click(1380, 780, { button: "right" });
  await p.getByRole("menuitem", { name: "Layout", exact: true }).click();
  const menu = await p.getByRole("menu", { name: "Layout", exact: true }).boundingBox();
  assert.ok(menu.x >= 0 && menu.x + menu.width <= 1440);
  await p.getByRole("menuitem", { name: "Horizontal tree", exact: true }).click();
  await expect
    .poll(async () => (await board()).tasks.c.pos.x > (await board()).tasks.b.pos.x)
    .toBe(true);
  await p.keyboard.press("Escape");
  assert.equal(await p.getByText("1 connection selected", { exact: true }).count(), 0);
  await p.getByRole("button", { name: "Notes", exact: true }).click();
  await p.getByRole("button", { name: "Actions for folder Personal", exact: true }).click();
  await p.getByRole("menuitem", { name: "Delete folder…", exact: true }).click();
  await p.getByRole("button", { name: "Delete folder", exact: true }).click();
  await p.locator(".nb-sidebar-bottom").getByRole("button", { name: /Trash/ }).click();
  await p.getByRole("button", { name: "Delete folder forever", exact: true }).click();
  await p.getByRole("button", { name: "Confirm delete folder", exact: true }).click();
  assert.ok(!(await board()).folders.some((f) => f.id === "g"));
  await p.keyboard.press("Escape");
  await expect(p.getByRole("dialog")).toHaveCount(0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS arrangements: in-list dynamic folders control, persisted keyboard/pointer pane widths, due ordering, pointer folder/note reordering, toolbar picker, two directed layouts and left-opening submenu bounds, movement undo/redo, no phantom edge selection, permanent folder deletion.",
  );
} finally {
  await b.close();
}
