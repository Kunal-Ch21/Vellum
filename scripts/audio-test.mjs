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
  serviceWorkers: "block",
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  window.__sounds = [];
  addEventListener("vellum:ui-sound", (e) => window.__sounds.push(e.detail.kind));
});
await mkdir("test-results", { recursive: true });
try {
  await page.goto(process.env.VELLUM_TEST_URL || "http://localhost:3100");
  await expect(page.getByRole("button", { name: "Mute UI sounds", exact: true })).toBeVisible();
  assert.deepEqual(await page.evaluate(() => window.__sounds), []);
  await page.getByRole("button", { name: "Illuminate Notes icon" }).click();
  await expect.poll(() => page.evaluate(() => window.__sounds.at(-1))).toBe("glow");
  await page.getByRole("button", { name: "Mute UI sounds", exact: true }).click();
  const count = await page.evaluate(() => window.__sounds.length);
  await page.getByRole("button", { name: "Illuminate Data icon" }).click();
  assert.equal(await page.evaluate(() => window.__sounds.length), count);
  await page.reload();
  await expect(page.getByRole("button", { name: "Enable UI sounds", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Enable UI sounds", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__sounds.length)).toBe(1);
  await page.goto((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/404");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A little off the page.");
  const audio = page.locator("audio");
  assert.equal(await audio.evaluate((a) => a.paused), true);
  assert.equal(await audio.evaluate((a) => a.preload), "none");
  assert.ok(
    await page
      .locator(".portal-vinyl")
      .evaluate((el) => getComputedStyle(el).animationName === "vinyl-turn"),
  );
  await page.getByRole("button", { name: "Play Between the Margins", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Pause Between the Margins", exact: true }),
  ).toBeVisible();
  await expect.poll(() => audio.evaluate((a) => a.currentTime)).toBeGreaterThan(0.05);
  assert.ok(Math.abs((await audio.evaluate((a) => a.duration)) - 26.6667) < 0.2);
  assert.equal(await audio.evaluate((a) => a.loop), true);
  await page.getByRole("slider", { name: "Soundtrack volume" }).fill("0.2");
  assert.equal(await audio.evaluate((a) => a.volume), 0.2);
  await page.getByRole("button", { name: "Mute soundtrack", exact: true }).click();
  assert.equal(await audio.evaluate((a) => a.muted), true);
  await page.getByRole("button", { name: "Unmute soundtrack", exact: true }).click();
  assert.equal(await audio.evaluate((a) => a.muted), false);
  await page.getByRole("button", { name: "Mute UI sounds", exact: true }).click();
  assert.equal(
    await audio.evaluate((a) => a.paused),
    false,
    "UI mute and soundtrack controls must be independent",
  );
  await page.getByRole("button", { name: "Pause soundtrack", exact: true }).click();
  assert.equal(await audio.evaluate((a) => a.paused), true);
  await page.getByRole("button", { name: "Send a signal", exact: true }).click();
  await expect(page.locator(".signal-response")).toContainText("Signal received");
  await page.getByRole("button", { name: "Send a spark from the north constellation" }).click();
  await expect(page.locator(".signal-response")).toContainText("Still here");
  await page.screenshot({ path: "test-results/404-new-desktop.png", fullPage: true });
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `overflow ${width}`,
    );
    if (width === 390)
      await page.screenshot({ path: "test-results/404-new-mobile.png", fullPage: true });
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".portal-vinyl")).toHaveCSS("animation-name", "none");
  await page.getByRole("button", { name: "Play soundtrack", exact: true }).click();
  await expect.poll(() => audio.evaluate((a) => a.paused)).toBe(false);
  await page.goto((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/app");
  await expect(page.locator(".notebook")).toBeVisible();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("button", { name: "Enable UI sounds", exact: true })).toBeVisible();
  const result = await page.request.get(
    (process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/some-lost-page",
  );
  assert.equal(result.status(), 404);
  const license = await page.request.get(
    (process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/audio/LICENSE.txt",
  );
  assert.match(await license.text(), /CC0-1.0/);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: user-triggered UI synthesis, mute/persistence, no music autoplay, real Ogg decoding/progress/loop, volume/music mute, independent UI mute, play/pause, sparks/signals, rotating portal, reduced motion, five widths, route cleanup, real HTTP 404 and CC0 license.",
  );
} finally {
  await browser.close();
}
