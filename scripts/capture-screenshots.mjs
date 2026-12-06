import { writeWorkspace } from "./workspace-test-helpers.mjs";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const root = process.env.VELLUM_TEST_URL || "http://localhost:3000";
await mkdir("public/screenshots", { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  await page.goto(root + "/app");
  await expect(page.locator(".notebook")).toBeVisible();
  await writeWorkspace(page, {
    ...DEMO_BOARD,
    folders: [
      { id: "ideas", name: "Ideas & possibilities" },
      { id: "research", name: "The reading room" },
      { id: "personal", name: "Everyday" },
    ],
    tasks: Object.fromEntries(
      Object.entries(DEMO_BOARD.tasks).map(([id, t]) => [
        id,
        { ...t, folderId: id === "reading" ? "research" : id === "weekend" ? "personal" : "ideas" },
      ]),
    ),
  });
  await page.reload();
  await expect(page.locator(".nb-note")).toHaveCount(5);
  await page
    .locator(".nb-note")
    .filter({ hasText: "Notes from the reading corner" })
    .locator(".nb-note-open")
    .click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: "public/screenshots/notebook.png" });
  await page.getByRole("button", { name: "Canvas", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await page.waitForTimeout(900);
  await page.screenshot({ path: "public/screenshots/canvas.png" });
  await page.getByRole("button", { name: "Notes from the reading corner", exact: true }).click();
  await expect(page.locator("[data-chart-kind] .recharts-bar-rectangle")).toHaveCount(4);
  await page.waitForTimeout(300);
  await page.locator("[data-chart-kind]").evaluate((el) => el.scrollIntoView({ block: "end" }));
  await page.screenshot({ path: "public/screenshots/notes.png" });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "What does curiosity look like?", exact: true }).click();
  await expect(page.locator(".task-print-sheet svg").first()).toBeVisible();
  await page.waitForTimeout(300);
  await page.screenshot({ path: "public/screenshots/graphs.png" });
  console.log("Captured three actual app screenshots using the isolated sample board.");
} finally {
  await browser.close();
}
