// Captures the website screenshots from the real app, with made-up sample notes.
// Run `npm run build && npm start`, then `npm run screenshots` in a second terminal.
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const root = process.env.VELLUM_TEST_URL || "http://localhost:3000";
await mkdir("public/screenshots", { recursive: true });

/** Puts sample data straight into the app's own browser storage. */
const writeWorkspace = (page, value, key = "kanban:v6") =>
  page.evaluate(
    async ({ key, value }) => {
      await window.vellumFlush?.();
      return new Promise((resolve, reject) => {
        const open = indexedDB.open("vellum-workspace", 1);
        open.onsuccess = () => {
          const tx = open.result.transaction("workspace", "readwrite");
          tx.objectStore("workspace").put(value, key);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        open.onerror = () => reject(open.error);
      });
    },
    { key, value },
  );
const tag = (name, color, textColor) => ({ name, color, textColor });
const garden = tag("GARDEN", "#e1eee5", "#376d50"),
  study = tag("STUDY", "#e4ecf7", "#476c9d"),
  travel = tag("TRAVEL", "#f5e8d7", "#936439");
const table = (id, name, columns, rows) => ({
  id,
  type: "table",
  name,
  columns: columns.map(([name, type], i) => ({ id: `${id}c${i}`, name, type, options: [] })),
  rows: rows.map((row, r) => ({
    id: `${id}r${r}`,
    cells: Object.fromEntries(row.map((v, i) => [`${id}c${i}`, v])),
  })),
  variables: [],
});
const text = (id, value) => ({ id, type: "text", text: value });
const heading = (id, value) => ({ id, type: "heading", text: value });
const note = (id, title, folderId, status, priority, pos, tags, blocks) => ({
  id,
  title,
  folderId,
  status,
  priority,
  pos,
  tags,
  blocks,
  due: "",
  deleted: false,
  deletedAt: null,
  width: 290,
  height: 235,
});
const series = (id, expr, color) => ({
  id,
  expr,
  color,
  visible: true,
  kind: "function",
  showIntegral: false,
  integralFrom: "0",
  integralTo: "1",
  tableId: null,
  xColumnId: null,
  yColumnId: null,
});
const notes = [
  note(
    "garden",
    "Balcony garden journal",
    "home",
    "inprogress",
    "medium",
    { x: 0, y: 0 },
    [garden],
    [
      heading("g1", "Eight weeks of small green things"),
      text(
        "g2",
        "Morning sun on the east side, shade after two.\n\n- Water the mint daily\n- Turn the pots every Sunday\n- **Next:** try curry leaf from a cutting",
      ),
      table(
        "gt",
        "Height check",
        [
          ["Plant", "text"],
          ["Week 4 (cm)", "number"],
          ["Week 8 (cm)", "number"],
        ],
        [
          ["Tomato", "18", "46"],
          ["Chilli", "11", "27"],
          ["Mint", "9", "21"],
          ["Marigold", "7", "24"],
        ],
      ),
      {
        id: "gc",
        type: "chart",
        kind: "bar",
        title: "Height after eight weeks",
        tableId: "gt",
        labelColumnId: "gtc0",
        valueColumnId: "gtc2",
      },
    ],
  ),
  note(
    "motion",
    "Projectile motion",
    "study",
    "inprogress",
    "high",
    { x: 360, y: -60 },
    [study],
    [
      heading("m1", "How far will it fly?"),
      text("m2", "Change the launch speed and watch the path. No air resistance, 45 degrees."),
      {
        id: "mg",
        type: "graph",
        title: "Height against distance",
        series: [series("s1", "x - 9.8*x^2/(v^2)", "#258675")],
        variables: [{ id: "v", name: "v", value: 14, min: 8, max: 20, step: 1 }],
        xMin: 0,
        xMax: 22,
        yMin: -1,
        yMax: 7,
        showGrid: true,
        viewHeight: 380,
      },
    ],
  ),
  note(
    "hampi",
    "A weekend in Hampi",
    "trips",
    "todo",
    "medium",
    { x: 720, y: 40 },
    [travel],
    [
      heading("h1", "Stones, rivers and an early start"),
      text("h2", "Sunrise from Matanga Hill, then the Vittala temple before it gets warm."),
      table(
        "ht",
        "Rough budget",
        [
          ["Item", "text"],
          ["Rupees", "number"],
        ],
        [
          ["Train", "1400"],
          ["Stay", "2200"],
          ["Food", "900"],
        ],
      ),
    ],
  ),
  note(
    "stack",
    "Stacks in one page",
    "study",
    "done",
    "low",
    { x: 100, y: 340 },
    [study],
    [
      text("k1", "Last in, first out. Push and pop both take constant time."),
      {
        id: "k2",
        type: "code",
        language: "python",
        code: "stack = []\nstack.append(3)\nstack.append(7)\nprint(stack.pop())  # 7",
      },
    ],
  ),
  note(
    "books",
    "Monsoon reading list",
    "home",
    "todo",
    "low",
    { x: 500, y: 360 },
    [garden],
    [
      text(
        "b1",
        "Rain outside, one chapter at a time.\n\n- A field guide to Deccan birds\n- Short stories, one a night\n- That book about soil",
      ),
    ],
  ),
];
const link = (id, source, target, side = ["right", "left"]) => ({
  id,
  source,
  target,
  sourceHandle: "s-" + side[0],
  targetHandle: "t-" + side[1],
});
const board = {
  columnOrder: ["todo", "inprogress", "done"],
  columns: { todo: ["hampi", "books"], inprogress: ["garden", "motion"], done: ["stack"] },
  tasks: Object.fromEntries(notes.map((n) => [n.id, n])),
  edges: [
    link("e1", "garden", "motion"),
    link("e2", "motion", "hampi"),
    link("e3", "garden", "stack", ["bottom", "top"]),
    link("e4", "motion", "books", ["bottom", "top"]),
  ],
  folders: [
    { id: "study", name: "Semester five" },
    { id: "home", name: "At home" },
    { id: "trips", name: "Trips" },
  ],
};
// What a chat AI might send back; pasted through Manual AI, exactly as a person would.
const reply = JSON.stringify({
  message: "I made a short revision sheet from your projectile note. Check it, then apply.",
  operations: [
    {
      op: "new_note",
      title: "Revision: projectile motion",
      blocks: [
        { type: "heading", text: "Three things to remember" },
        {
          type: "text",
          text: "- Horizontal speed stays the same\n- Gravity only changes the vertical speed\n- 45° gives the longest range on level ground",
        },
        {
          type: "table",
          name: "Range at 45 degrees",
          columns: ["Speed (m/s)", "Range (m)"],
          rows: [
            ["10", "10.2"],
            ["14", "20.0"],
            ["18", "33.1"],
          ],
        },
      ],
    },
  ],
});

const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const mode of ["light", "dark"]) {
    const config = { layout: "notes", theme: mode, colorTheme: "forest", reduceMotion: true };
    const open = async (mobile) => {
      const page = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        serviceWorkers: "block",
        reducedMotion: "reduce",
        isMobile: mobile,
        hasTouch: mobile,
      });
      await page.goto(root + "/app");
      await expect(page.locator(".notebook")).toBeVisible();
      await writeWorkspace(page, board);
      await writeWorkspace(page, config, "kanban:cfg:v2");
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-app-palette", "forest");
      await page.getByRole("button", { name: "Dismiss folder reminder" }).click();
      await expect(page.locator(".nb-note")).toHaveCount(5);
      return page;
    };
    const shot = async (page, name, clip) => {
      await page.waitForTimeout(700);
      await page.screenshot({
        path: `public/screenshots/${name}${mode === "dark" ? "-dark" : ""}.png`,
        ...(clip ? { clip } : {}),
      });
    };
    const read = (page, title) =>
      page.locator(".nb-note").filter({ hasText: title }).locator(".nb-note-open").click();
    const aiPreview = async (page, name) => {
      await page
        .getByRole("button", { name: /AI Mode/ })
        .first()
        .click();
      const panel = page.locator(".ai-panel");
      const grip = await panel.getByLabel("Resize AI panel").boundingBox();
      if (grip && page.viewportSize().width > 1000) {
        await page.mouse.move(grip.x + grip.width / 2, 450);
        await page.mouse.down();
        await page.mouse.move(880, 450, { steps: 8 });
        await page.mouse.up();
      }
      await panel.getByRole("button", { name: "Paste reply" }).click();
      await panel.getByRole("textbox", { name: "Reply from your AI" }).fill(reply);
      await panel.getByRole("button", { name: "Use this reply" }).click();
      await expect(panel.getByRole("button", { name: /^Apply/ })).toBeVisible();
      await panel
        .getByText("I made a short revision sheet from your projectile note.", { exact: false })
        .last()
        .evaluate((el) => el.scrollIntoView({ block: "start" }));
      await shot(page, name);
    };

    const page = await open(false);
    await read(page, "Balcony garden journal");
    await shot(page, "notebook");
    await page.getByRole("button", { name: "Canvas", exact: true }).click();
    await expect(page.locator(".react-flow__node")).toHaveCount(5);
    await shot(page, "canvas");
    await page.getByRole("button", { name: "Balcony garden journal", exact: true }).click();
    const chart = page.locator("[data-chart-kind]");
    await expect(chart.locator(".recharts-bar-rectangle")).toHaveCount(4);
    await chart.evaluate((el) => el.scrollIntoView({ block: "end" }));
    await shot(page, "notes");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Projectile motion", exact: true }).click();
    const graph = page.getByRole("dialog").locator("figure").filter({ hasText: "Height against" });
    await graph.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await shot(page, "graphs");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Notes", exact: true }).first().click();
    await read(page, "Projectile motion");
    await aiPreview(page, "ai-preview");

    // Ask AI about one note.
    await page.close();
    const asking = await open(false);
    await read(asking, "Balcony garden journal");
    await asking.getByRole("button", { name: "Edit", exact: true }).first().click();
    const field = asking.locator(".nb-content textarea").nth(1);
    await field.click();
    await field.press("Control+End");
    await field.pressSequentially("\n/ai");
    await asking.keyboard.press("Enter");
    const box = asking.getByRole("textbox", { name: "What should AI do here?" });
    await box.fill("Turn my height checks into a short care plan for next week");
    await box.scrollIntoViewIfNeeded();
    await shot(asking, "ai-ask", { x: 360, y: 225, width: 720, height: 450 });
    await asking.close();

    const phone = await open(true);
    await shot(phone, "notebook-mobile");
    await read(phone, "Balcony garden journal");
    await phone
      .locator(".nb-content table")
      .first()
      .evaluate((el) => el.scrollIntoView());
    await shot(phone, "notes-mobile");
    await phone.locator(".nb-editor-toolbar .nb-mobile-back").click();
    await read(phone, "Projectile motion");
    await phone
      .locator(".nb-content figure")
      .first()
      .evaluate((el) => el.scrollIntoView());
    await shot(phone, "graphs-mobile");
    await phone.getByRole("button", { name: "Canvas", exact: true }).click();
    await expect(phone.locator(".react-flow__node")).toHaveCount(5);
    await phone.locator(".react-flow__controls-fitview").click();
    await shot(phone, "canvas-mobile");
    await phone.close();

    const phoneAi = await open(true);
    await read(phoneAi, "Projectile motion");
    await aiPreview(phoneAi, "ai-mobile");
    await phoneAi.close();
    console.log(`Captured ${mode} screenshots.`);
  }
} finally {
  await browser.close();
}
