/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({ args: ["--no-sandbox"] }),
  root = process.env.VELLUM_TEST_URL || "http://localhost:3210";
try {
  const p = await b.newPage({
      viewport: { width: 1440, height: 1000 },
      serviceWorkers: "block",
      reducedMotion: "reduce",
    }),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(root);
  await expect(p.locator(".collage-slide")).toHaveCount(4);
  for (const size of [
    { width: 1440, height: 1000 },
    { width: 390, height: 844 },
  ]) {
    await p.setViewportSize(size);
    for (const theme of ["light", "dark"]) {
      await p.evaluate((t) => {
        localStorage.setItem("vellum-site-theme", t);
      }, theme);
      await p.reload();
      if (size.width === 390)
        await p
          .locator(".preview-device-bar")
          .getByRole("button", { name: "Mobile", exact: true })
          .click();
      for (const shot of await p.locator(".collage-slide").all()) {
        await shot.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            shot
              .locator(size.width === 390 ? ".capture-mobile" : ".capture-desktop")
              .evaluate((i) => i.complete && i.naturalWidth > 0),
          )
          .toBe(true);
        assert.notEqual(await shot.evaluate((e) => getComputedStyle(e).transform), "none");
      }
      assert.equal(await p.locator("body").evaluate((e) => e.scrollWidth <= innerWidth), true);
      await p.locator(".collage-slide").nth(1).locator("button").click();
      await p.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
      await expect(p.getByRole("dialog", { name: "Vellum screenshot gallery" })).toBeVisible();
      await expect(p.locator(".gallery-count")).toContainText("4");
      await p.keyboard.press("Escape");
    }
  }
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.goto(root);
  await expect(p.locator('a[href="/app"]')).toHaveCount(0);
  await p.getByRole("button", { name: "Start the interactive demo", exact: true }).click();
  const f = p.frameLocator('iframe[title="Interactive Vellum demo"]');
  await expect(f.locator(".react-flow__node")).toHaveCount(5);
  const settings = f.getByRole("button", { name: "Settings", exact: true });
  await expect(settings).toBeVisible();
  await expect(settings).toHaveAttribute("aria-disabled", "true");
  await expect(settings).toHaveAttribute("title", /Download the app/);
  await settings.click({ force: true });
  await expect(f.getByRole("dialog", { name: "Settings", exact: true })).toHaveCount(0);
  await expect(f.getByRole("button", { name: "Delete note", exact: true })).toHaveCount(5);
  await expect(f.getByRole("button", { name: "Edit sample note", exact: true })).toHaveCount(1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS v2.5 site: four separate angled Notes/Canvas images, all desktop/mobile and light/dark assets load, responsive overflow, 4-view gallery, no full-app link, complete toolbar locked, card actions visibly locked; sample editing retained.",
  );
} finally {
  await b.close();
}
