/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(10000);
await mkdir("test-results", { recursive: true });
try {
  await page.goto(process.env.VELLUM_TEST_URL || "http://localhost:3100");
  await expect(page.locator(".ambient-field")).toHaveAttribute("data-active-tiles", "0");
  await page.mouse.move(7, 168);
  await expect
    .poll(() => page.locator(".ambient-field").getAttribute("data-active-tiles"))
    .not.toBe("0");
  const top = await page.locator(".ambient-field").evaluate((el) => el.getBoundingClientRect().top);
  assert.equal(top, 0);
  console.log("tiles passed");
  await page.getByRole("tab", { name: "02 Connect", exact: true }).click();
  await expect(page.getByRole("tabpanel", { name: "02 Connect", exact: true })).toContainText(
    "Two connected ideas",
  );
  await page.getByRole("tab", { name: "02 Connect", exact: true }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "03 Explore", exact: true })).toBeFocused();
  console.log("workflow passed");
  await page.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  console.log("lightbox passed");
  // Keep scripted iframe focus/scroll assertions deterministic after testing motion above.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Start the interactive demo" }).click();
  const iframe = page.locator('iframe[title="Interactive Vellum demo"]');
  const frame = page.frameLocator('iframe[title="Interactive Vellum demo"]');
  await expect(frame.locator(".react-flow__node")).toHaveCount(5);
  await iframe.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  assert.equal(await iframe.getAttribute("sandbox"), "allow-scripts allow-same-origin");
  console.log("demo loaded");
  await frame.locator(".guided-demo-strip").click();
  await expect(frame.locator(".react-flow__node")).toHaveCount(5);
  await expect(frame.locator(".site-header")).toHaveCount(0);
  for (const label of [
    "Settings",
    "Trash",
    "Download board data",
    "Upload board data",
    "Add new note",
  ]) {
    const button = frame.getByRole("button", { name: label, exact: true });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveAttribute("title", /Download the app/);
  }
  await expect(frame.getByRole("button", { name: "Delete note", exact: true })).toHaveCount(5);
  await frame.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await expect(frame.getByRole("dialog")).toBeVisible();
  await expect(frame.getByRole("button", { name: "Print note", exact: true })).toHaveCount(0);
  await frame
    .getByRole("dialog")
    .getByRole("button", { name: "Edit sample note", exact: true })
    .click();
  await frame
    .getByLabel("Sample note", { exact: true })
    .fill("A guided edit with a [website link](/).");
  await expect(frame.getByPlaceholder("What needs doing?")).toHaveCount(0);
  await expect(frame.getByText("Add a block", { exact: true })).toHaveCount(0);
  await frame.getByRole("button", { name: "Save sample note", exact: true }).click();
  await frame.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await frame.getByRole("link", { name: "website link" }).click();
  await expect(frame.getByRole("dialog")).toBeVisible();
  await expect(frame.locator(".site-header")).toHaveCount(0);
  await frame.getByRole("button", { name: "Close", exact: true }).last().click();
  console.log("editing links passed");
  const demoFrame = page
    .frames()
    .find((f) => new URL(f.url() || "about:blank").pathname === "/demo");
  await demoFrame.evaluate(() => location.assign("/"));
  await expect(frame.locator(".react-flow__node")).toHaveCount(5);
  await expect(frame.locator(".site-header")).toHaveCount(0);
  await frame.locator("body").press("Alt+n");
  await expect(frame.getByRole("dialog")).toHaveCount(0);
  await frame.locator("body").press("Alt+e");
  await expect(frame.getByRole("dialog")).toHaveCount(0);
  assert.equal(await page.evaluate(() => localStorage.getItem("kanban:v6")), null);
  await page.getByRole("button", { name: "Reset sample board", exact: true }).click();
  await expect(frame.locator(".react-flow__node")).toHaveCount(5);
  await frame.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await expect(frame.getByRole("dialog")).not.toContainText("A guided edit");
  await frame.getByRole("button", { name: "Close", exact: true }).last().click();
  console.log("demo guards passed");
  await page.locator("#download").scrollIntoViewIfNeeded();
  await page.mouse.move(7, 600);
  await expect
    .poll(() => page.locator(".ambient-field").getAttribute("data-active-tiles"))
    .not.toBe("0");
  assert.equal(
    await page.locator(".ambient-field").evaluate((el) => el.getBoundingClientRect().top),
    0,
  );
  await expect(page.getByRole("button", { name: "Back to top", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/interactive-lower-page.png" });
  await page.getByRole("button", { name: "Back to top", exact: true }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.screenshot({ path: "test-results/interactive-desktop.png" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() =>
      page
        .locator(".mark-seed")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
    )
    .toBe("none");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/demo");
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Edit sample note", exact: true })
    .click();
  const bounds = await page.getByRole("dialog").boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391);
  await page.screenshot({ path: "test-results/guided-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: site-wide hover tiles at top and downloads, guided demo non-navigation and self-healing embed, visible locked advanced/destructive actions, text-only edit, blocked Markdown link, shortcut guard, reset/storage isolation, workflow mouse+keyboard, screenshot lightbox/Escape, back-to-top, reduced motion, mobile demo.",
  );
} catch (error) {
  console.log("URL", page.url());
  console.log(
    "iframe bounds",
    await page
      .locator("iframe")
      .boundingBox()
      .catch(() => null),
  );
  await page.screenshot({ path: "test-results/interaction-failure.png" });
  throw error;
} finally {
  await browser.close();
}
