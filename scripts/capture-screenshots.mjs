/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { readWorkspace, writeWorkspace } from "./workspace-test-helpers.mjs";
import { DEMO_BOARD } from "../src/lib/demo-board.ts";
import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const root = process.env.VELLUM_TEST_URL || "http://localhost:3000";
await mkdir("public/screenshots", { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const mode of ["light", "dark"]) {
    const capturePath = (name) => `public/screenshots/${name}${mode === "dark" ? "-dark" : ""}.png`;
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
          {
            ...t,
            folderId: id === "reading" ? "research" : id === "weekend" ? "personal" : "ideas",
          },
        ]),
      ),
    });
    await writeWorkspace(
      page,
      { layout: "notes", theme: mode, colorTheme: "forest", reduceMotion: true },
      "kanban:cfg:v2",
    );
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-app-palette", "forest");
    await page.getByRole("button", { name: "Dismiss folder reminder" }).click();
    await expect(page.locator(".nb-note")).toHaveCount(5);
    await page
      .locator(".nb-note")
      .filter({ hasText: "Notes from the reading corner" })
      .locator(".nb-note-open")
      .click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: capturePath("notebook") });
    await page.getByRole("button", { name: "Canvas", exact: true }).click();
    await expect(page.locator(".react-flow__node")).toHaveCount(5);
    await page.waitForTimeout(900);
    await page.screenshot({ path: capturePath("canvas") });
    await page.getByRole("button", { name: "Notes from the reading corner", exact: true }).click();
    await expect(page.locator("[data-chart-kind] .recharts-bar-rectangle")).toHaveCount(4);
    await page.waitForTimeout(300);
    await page.locator("[data-chart-kind]").evaluate((el) => el.scrollIntoView({ block: "end" }));
    await page.screenshot({ path: capturePath("notes") });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "What does curiosity look like?", exact: true }).click();
    const desktopGraph = page
      .getByRole("dialog")
      .locator("figure")
      .filter({ hasText: "Waves of curiosity" });
    await expect(desktopGraph.locator("svg").first()).toBeVisible();
    await desktopGraph.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: capturePath("graphs") });
    const mobile = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      reducedMotion: "reduce",
      isMobile: true,
      hasTouch: true,
    });
    await mobile.goto(root + "/app");
    await expect(mobile.locator(".notebook")).toBeVisible();
    await writeWorkspace(mobile, await readWorkspace(page));
    await writeWorkspace(
      mobile,
      { layout: "notes", theme: mode, colorTheme: "forest", reduceMotion: true },
      "kanban:cfg:v2",
    );
    await mobile.reload();
    await expect(mobile.locator("html")).toHaveAttribute("data-app-palette", "forest");
    await mobile.getByRole("button", { name: "Dismiss folder reminder" }).click();
    await expect(mobile.locator(".nb-note")).toHaveCount(5);
    await mobile.screenshot({ path: capturePath("notebook-mobile") });
    await mobile
      .locator(".nb-note")
      .filter({ hasText: "Notes from the reading corner" })
      .locator(".nb-note-open")
      .click();
    await expect(mobile.locator(".nb-editor")).toBeVisible();
    await expect(mobile.locator(".nb-content table").first()).toBeVisible();
    await mobile
      .locator(".nb-content table")
      .first()
      .evaluate((el) => el.scrollIntoView({ block: "start" }));
    await mobile.waitForTimeout(250);
    await mobile.screenshot({ path: capturePath("notes-mobile") });
    await mobile.locator(".nb-editor-toolbar .nb-mobile-back").click();
    await mobile
      .locator(".nb-note")
      .filter({ hasText: "What does curiosity look like?" })
      .locator(".nb-note-open")
      .click();
    const mobileGraph = mobile
      .locator(".nb-content figure")
      .filter({ hasText: "Waves of curiosity" });
    await expect(mobileGraph.locator("svg").first()).toBeVisible();
    await mobileGraph.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await mobile.waitForTimeout(250);
    await mobile.screenshot({ path: capturePath("graphs-mobile") });
    await mobile.getByRole("button", { name: "Canvas", exact: true }).click();
    await expect(mobile.locator(".react-flow__node")).toHaveCount(5);
    await mobile.locator(".react-flow__controls-fitview").click();
    await mobile.waitForTimeout(500);
    await mobile.screenshot({ path: capturePath("canvas-mobile") });
    await page.close();
    await mobile.close();
    console.log(
      `Captured ${mode} Forest-green desktop (1440×900) and mobile-responsive (390×844) screenshots using isolated sample data.`,
    );
  }
} finally {
  await browser.close();
}
