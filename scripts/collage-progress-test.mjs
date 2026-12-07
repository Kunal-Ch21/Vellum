/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ viewport: { width: 1440, height: 1100 }, serviceWorkers: "block" });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  await p.goto(process.env.VELLUM_TEST_URL || "http://localhost:3210");
  const c = p.getByRole("region", { name: "App screenshot collage", exact: true });
  await c.scrollIntoViewIfNeeded();
  const progress = () => c.evaluate((e) => Number(e.style.getPropertyValue("--slide-progress")));
  await c.getByRole("button", { name: "Pause slideshow" }).click();
  const stopped = await progress();
  await p.waitForTimeout(500);
  assert.equal(await progress(), stopped);
  await c.getByRole("button", { name: "Play slideshow" }).click();
  // Keep pointer and focus on Play: this used to prevent any playback.
  await expect(c).toHaveAttribute("data-playing", "true");
  const start = performance.now(),
    label = await c.locator("[data-active=true][role=group]").getAttribute("aria-label");
  await p.waitForTimeout(800);
  const partial = await progress();
  assert.ok(partial > 0.16 && partial < 0.5, String(partial));
  const matrix = await c
    .locator(".collage-progress i[data-active=true]")
    .evaluate((e) => getComputedStyle(e, "::after").transform);
  assert.ok(matrix.startsWith("matrix("), matrix);
  await c.getByRole("button", { name: "Pause slideshow" }).click();
  const frozen = await progress();
  await p.waitForTimeout(650);
  assert.equal(await progress(), frozen);
  await c.getByRole("button", { name: "Play slideshow" }).click();
  await expect(c.locator("[data-active=true][role=group]")).not.toHaveAttribute(
    "aria-label",
    label,
    { timeout: 4500 },
  );
  assert.ok(performance.now() - start < 5400, "four-second duration plus intentional pause");
  assert.ok((await progress()) < 0.15, "progress resets with slide");
  await c.getByRole("button", { name: "Next collage image" }).click();
  assert.ok((await progress()) < 0.12);
  await p
    .locator(".preview-device-bar")
    .getByRole("button", { name: "Mobile", exact: true })
    .click();
  assert.ok((await progress()) < 0.15, "device switch resets clock");
  await p.mouse.move(0, 0);
  await p.waitForTimeout(300);
  await c.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
  await expect(p.getByRole("dialog", { name: "Vellum screenshot gallery" })).toBeVisible();
  const inGallery = await progress();
  await p.waitForTimeout(600);
  assert.equal(await progress(), inGallery);
  await p.keyboard.press("Escape");
  await expect(p.getByRole("link", { name: "Source origin" })).toHaveAttribute(
    "href",
    "https://github.com/Kunal-Ch21/Vellum",
  );
  await p.emulateMedia({ reducedMotion: "reduce" });
  await expect(c).toHaveAttribute("data-playing", "false");
  assert.deepEqual(errors, []);
  console.log(
    "PASS four-second real-time progress fill synchronized to slide advance, pause retains elapsed time, Play works with pointer/focus on control, manual/device reset, gallery suspension, reduced motion and canonical Source origin link.",
  );
} finally {
  await b.close();
}
