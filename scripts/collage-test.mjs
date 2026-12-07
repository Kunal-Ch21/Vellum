/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({
  viewport: { width: 1440, height: 1100 },
  serviceWorkers: "block",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const url = process.env.VELLUM_TEST_URL || "http://localhost:3210";
try {
  await page.goto(url);
  const collage = page.getByRole("region", { name: "App screenshot collage", exact: true });
  await collage.scrollIntoViewIfNeeded();
  await collage.getByRole("button", { name: "Pause slideshow", exact: true }).click();
  assert.equal(await page.locator(".screenshot-tabs").count(), 0);
  assert.equal(await page.locator(".product-window").count(), 0);
  await expect(collage.locator(".collage-slide")).toHaveCount(4);
  await Promise.all(
    await collage.locator("img").evaluateAll((imgs) => imgs.map((img) => img.decode())),
  );
  await page.screenshot({ path: "test-results/collage-desktop.png" });
  const right = collage.locator('.collage-slide[data-position="1"] button');
  const rb = await right.boundingBox();
  await page.mouse.click(Math.min(1380, rb.x + rb.width * 0.8), rb.y + rb.height * 0.5);
  await expect(collage.locator(".collage-slide[data-active=true]")).toHaveAttribute(
    "aria-label",
    /2 of 4/,
  );
  await collage.getByRole("button", { name: "Previous collage image" }).click();
  await page.waitForTimeout(1100);
  const initial = await collage
    .locator(".collage-slide[data-active=true]")
    .getAttribute("aria-label");
  await collage.getByRole("button", { name: "Next collage image" }).click();
  await expect(collage.locator(".collage-slide[data-active=true]")).not.toHaveAttribute(
    "aria-label",
    initial,
  );
  await page.waitForTimeout(1150);
  const transform = await collage
    .locator(".collage-slide[data-active=true]")
    .evaluate((e) => getComputedStyle(e).transform);
  assert.ok(transform.startsWith("matrix(1, 0, 0, 1,"), transform);
  await collage.getByRole("button", { name: "Previous collage image" }).click();
  await page.waitForTimeout(1100);
  const front = collage.locator(".collage-slide[data-active=true]");
  const before = await front.locator(".collage-device").boundingBox();
  const switcher = page.locator(".preview-device-bar");
  await switcher.getByRole("button", { name: "Mobile", exact: true }).click();
  await page.waitForTimeout(320);
  const during = await front.locator(".collage-device").boundingBox();
  assert.ok(
    during.width < before.width && during.width > 260,
    `interpolated width ${during.width} / ${before.width}`,
  );
  await page.screenshot({ path: "test-results/collage-morph.png" });
  await page.waitForTimeout(900);
  await expect(collage).toHaveAttribute("data-preview-device", "mobile");
  await expect(front.locator(".capture-mobile")).toHaveCSS("opacity", "1");
  await expect(front.locator(".capture-desktop")).toHaveCSS("opacity", "0");
  const after = await front.locator(".collage-device").boundingBox();
  assert.ok(after.height > after.width * 2);
  await page.screenshot({ path: "test-results/collage-phones.png" });
  // Four DOM nodes survive device switches; no keyed image/frame remount.
  await front.evaluate((e) => (e.dataset.identity = "persistent"));
  await switcher.getByRole("button", { name: "Desktop", exact: true }).click();
  await page.waitForTimeout(1100);
  assert.equal(await front.getAttribute("data-identity"), "persistent");
  await collage.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Vellum screenshot gallery" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(
    collage.getByRole("button", { name: "Enlarge app screenshot", exact: true }),
  ).toBeFocused();
  for (const [w, h] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [360, 640],
    [844, 390],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await collage.scrollIntoViewIfNeeded();
    for (const device of ["Mobile", "Desktop"]) {
      await switcher.getByRole("button", { name: device, exact: true }).click();
      await page.waitForTimeout(1100);
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `no page overflow ${w} ${device}`,
      );
      const active = collage.locator(".collage-slide[data-active=true]");
      let box = await active.boundingBox();
      assert.ok(
        box.x >= 0 && box.x + box.width <= w + 1,
        `front frame fully in bounds ${w} ${device}`,
      );
      if (w === 390)
        await page.screenshot({
          path: `test-results/collage-phone-screen-${device.toLowerCase()}.png`,
        });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await collage.scrollIntoViewIfNeeded();
  await collage.getByRole("button", { name: "Next collage image" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(collage.locator(".collage-slide[data-active=true]")).toHaveAttribute(
    "aria-label",
    /2 of 4/,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(collage.getByRole("button", { name: "Pause slideshow" })).toHaveCount(0);
  assert.ok(
    parseFloat(
      await collage
        .locator(".collage-device")
        .first()
        .evaluate((e) => getComputedStyle(e).transitionDuration),
    ) < 0.001,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(url);
  await collage.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  const firstAuto = await collage
    .locator(".collage-slide[data-active=true]")
    .getAttribute("aria-label");
  await expect(collage.locator(".collage-slide[data-active=true]")).not.toHaveAttribute(
    "aria-label",
    firstAuto,
    { timeout: 7500 },
  );
  await collage.hover();
  const hovered = await collage
    .locator(".collage-slide[data-active=true]")
    .getAttribute("aria-label");
  await page.waitForTimeout(5800);
  await expect(collage.locator(".collage-slide[data-active=true]")).toHaveAttribute(
    "aria-label",
    hovered,
  );
  await collage.getByRole("button", { name: "Pause slideshow" }).click();
  await page.locator("h1").click();
  await collage.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(5800);
  await expect(collage.locator(".collage-slide[data-active=true]")).toHaveAttribute(
    "aria-label",
    hovered,
  );
  const stage = collage.locator(".collage-stage");
  await stage.dispatchEvent("pointerdown", { clientX: 300, clientY: 200 });
  await stage.dispatchEvent("pointerup", { clientX: 200, clientY: 205 });
  await expect(collage.locator(".collage-slide[data-active=true]")).not.toHaveAttribute(
    "aria-label",
    hovered,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS one 4-image collage/no duplicate gallery or text tabs, sliding/straightening, real mid-transition frame morph and crossfade, persistent DOM, fullscreen focus return, both device modes at six viewports, keyboard, reduced motion, no page errors.",
  );
} finally {
  await browser.close();
}
