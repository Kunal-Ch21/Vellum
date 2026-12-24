// Captures the website screenshots from the real app, with made-up sample notes.
// Run `npm run build && npm start`, then `npm run screenshots` in a second terminal.
import { chromium, expect } from "@playwright/test";
import { mkdir, rm, writeFile } from "node:fs/promises";

const root = process.env.VELLUM_TEST_URL || "http://localhost:3000";
await rm("public/screenshots", { recursive: true, force: true });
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
const water =
  "The water cycle. Sun heats water in seas and lakes, it evaporates, rises, cools and condenses into clouds, then falls as rain or snow. Some soaks into the ground, some runs off into rivers and goes back to the sea. Of all fresh water, ice holds about 69 percent, groundwater 30, rivers and lakes 1. Remember to revise evaporation vs transpiration, draw the diagram, practise 2 questions.";
notes.push(
  note(
    "water",
    "Water cycle, rough notes",
    "study",
    "todo",
    "medium",
    { x: 900, y: 340 },
    [study],
    [text("w1", water)],
  ),
);
const board = {
  columnOrder: ["todo", "inprogress", "done"],
  columns: { todo: ["hampi", "books", "water"], inprogress: ["garden", "motion"], done: ["stack"] },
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
// Sample replies, served by a stand-in for "your AI service". The app treats them like any reply.
const redesign = {
  message: "I turned your rough paragraph into a revision page. Check it, then apply.",
  operations: [
    {
      op: "update",
      id: "n1.b1",
      blocks: [
        { type: "heading", text: "Four stages, one loop" },
        {
          type: "table",
          name: "The stages",
          columns: ["Stage", "What happens"],
          rows: [
            ["Evaporation", "The sun turns water into vapour"],
            ["Condensation", "Vapour cools into clouds"],
            ["Precipitation", "Rain or snow falls"],
            ["Collection", "Rivers and ground carry it back"],
          ],
        },
        {
          type: "chart",
          kind: "donut",
          title: "Where fresh water is (%)",
          columns: ["Store", "Share"],
          rows: [
            ["Ice", 69],
            ["Groundwater", 30],
            ["Rivers and lakes", 1],
          ],
        },
        {
          type: "checklist",
          title: "Before the test",
          items: ["Evaporation vs transpiration", "Draw the diagram", "Practise two questions"],
        },
      ],
    },
  ],
};
const flow = {
  message: "Here is your watering routine as a flowchart.",
  operations: [
    {
      op: "add",
      note: "n1",
      blocks: [
        {
          type: "flowchart",
          title: "Should I water today?",
          steps: [
            "Touch the soil",
            "Is it dry an inch down?",
            "Water slowly",
            "Note it in the journal",
          ],
        },
      ],
    },
  ],
};

/** Stands in for the desktop app's AI connection so no real service or key is needed. */
async function connectSampleAi(page) {
  await page.addInitScript(
    ({ redesign, flow }) => {
      localStorage.setItem(
        "vellum:ai-providers",
        JSON.stringify([
          {
            id: "sample",
            name: "Your AI",
            baseUrl: "https://ai.example.com/v1",
            model: "connected",
            inputPrice: 0,
            outputPrice: 0,
          },
        ]),
      );
      localStorage.setItem("vellum:ai-chosen", "sample");
      localStorage.setItem("vellum:ai-width", "600");
      window.vellumAi = {
        invoke: async (action, data) => {
          if (action !== "chat") return "";
          await new Promise((done) => setTimeout(done, 3000));
          const reply = data.body.includes("flowchart for watering") ? flow : redesign;
          return {
            status: 200,
            body: JSON.stringify({
              choices: [{ finish_reason: "stop", message: { content: JSON.stringify(reply) } }],
            }),
          };
        },
      };
    },
    { redesign, flow },
  );
}

/** Close-up images: each shows one thing and nothing around it. */
async function focusShots(open, save) {
  const view = { width: 1440, height: 1500 };
  const element = async (locator, name) => {
    await locator.page().mouse.move(0, 0);
    await locator.page().waitForTimeout(600);
    await save(await locator.screenshot(), name);
  };
  const read = (page, title) =>
    page.locator(".nb-note").filter({ hasText: title }).locator(".nb-note-open").click();
  const ask = async (page, request) => {
    await page
      .getByRole("button", { name: /AI Mode/ })
      .first()
      .click();
    const panel = page.locator(".ai-panel");
    await panel.locator("textarea").last().fill(request);
    return panel;
  };

  const page = await open(false, view, connectSampleAi);
  await read(page, "Water cycle");
  const body = page.locator(".nb-content").first();
  const panel = await ask(
    page,
    "Make this a clean revision page with a table, chart and checklist",
  );
  await element(panel.locator("textarea").last().locator("xpath=.."), "story-ask");
  await panel.locator("textarea").last().press("Enter");
  await page.waitForTimeout(1500);
  await element(panel.locator(".ai-steps").last(), "story-think");
  const apply = panel.getByRole("button", { name: /^Apply/ });
  await expect(apply).toBeVisible({ timeout: 15000 });
  const table = panel.locator(".ai-block").nth(1);
  await table.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const box = await panel.boundingBox();
  const top = await panel.locator(".ai-block").first().boundingBox();
  await save(
    await page.screenshot({
      clip: { x: box.x + 4, y: top.y - 36, width: box.width - 8, height: 560 },
    }),
    "story-preview",
  );
  await apply.click();
  await page.getByRole("button", { name: "Close AI Mode" }).click();
  await page.waitForTimeout(800);
  await element(body, "focus-after");
  await element(page.locator("[data-chart-kind]").first(), "focus-donut");
  await page.close();

  const garden = await open(false, view, connectSampleAi);
  await read(garden, "Balcony garden journal");
  await element(garden.locator("[data-chart-kind]").first(), "focus-chart");
  const flowPanel = await ask(garden, "Add a flowchart for watering");
  await flowPanel.locator("textarea").last().press("Enter");
  await flowPanel.getByRole("button", { name: /^Apply/ }).click({ timeout: 15000 });
  await flowPanel.getByRole("button", { name: "Close AI Mode" }).click();
  await element(garden.locator(".nb-content figure").last(), "focus-flow");
  await read(garden, "Projectile motion");
  await element(garden.locator(".nb-content figure").first(), "focus-graph");
  await read(garden, "Stacks in one page");
  await element(garden.locator(".nb-content pre").first().locator("xpath=.."), "focus-code");
  await garden
    .getByRole("button", { name: /AI Mode/ })
    .first()
    .click();
  await garden.locator(".ai-panel").getByRole("button", { name: "Tools", exact: true }).click();
  await element(garden.locator(".ai-panel"), "focus-tools");
  await garden.getByRole("button", { name: "Close AI Mode" }).click();
  await garden.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(garden.locator(".react-flow__node").first()).toBeVisible();
  await garden.waitForTimeout(900);
  const boxes = await Promise.all(
    (await garden.locator(".react-flow__node").all()).map((n) => n.boundingBox()),
  );
  const x = Math.min(...boxes.map((b) => b.x)) - 30,
    y = Math.min(...boxes.map((b) => b.y)) - 30;
  await save(
    await garden.screenshot({
      clip: {
        x,
        y,
        width: Math.max(...boxes.map((b) => b.x + b.width)) + 30 - x,
        height: Math.max(...boxes.map((b) => b.y + b.height)) + 30 - y,
      },
    }),
    "focus-canvas",
  );
  await garden.close();
}

const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const mode of ["light", "dark"]) {
    const config = { layout: "notes", theme: mode, colorTheme: "forest", reduceMotion: true };
    const open = async (mobile, view, prepare) => {
      const page = await browser.newPage({
        viewport: view ?? (mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }),
        deviceScaleFactor: view ? 2 : 1,
        serviceWorkers: "block",
        reducedMotion: "reduce",
        isMobile: mobile,
        hasTouch: mobile,
      });
      await prepare?.(page);
      await page.goto(root + "/app");
      await expect(page.locator(".notebook")).toBeVisible();
      await writeWorkspace(page, board);
      await writeWorkspace(page, config, "kanban:cfg:v2");
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-app-palette", "forest");
      await page.getByRole("button", { name: "Dismiss folder reminder" }).click();
      await expect(page.locator(".nb-note")).toHaveCount(6);
      return page;
    };
    const save = (png, name) =>
      writeFile(`public/screenshots/${name}${mode === "dark" ? "-dark" : ""}.png`, png);
    const shot = async (page, name, clip) => {
      await page.waitForTimeout(700);
      await save(await page.screenshot(clip ? { clip } : {}), name);
    };
    const read = (page, title) =>
      page.locator(".nb-note").filter({ hasText: title }).locator(".nb-note-open").click();
    const page = await open(false);
    await read(page, "Balcony garden journal");
    await shot(page, "notebook");
    await page.getByRole("button", { name: "Canvas", exact: true }).click();
    await expect(page.locator(".react-flow__node")).toHaveCount(6);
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
    await page.close();

    await focusShots(open, save, mode);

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
    await expect(phone.locator(".react-flow__node")).toHaveCount(6);
    await phone.locator(".react-flow__controls-fitview").click();
    await shot(phone, "canvas-mobile");
    await phone.close();

    console.log(`Captured ${mode} screenshots.`);
  }
} finally {
  await browser.close();
}
