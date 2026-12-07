/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const root = process.env.VELLUM_TEST_URL || "http://localhost:3210";
const b = await chromium.launch({ args: ["--no-sandbox"] });
try {
  for (const width of [390, 768, 1440]) {
    const p = await b.newPage({
      viewport: { width, height: 900 },
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    await p.goto(root + "/");
    await expect(p.locator(".vellum-site")).toBeVisible();
    for (const dark of [false, true]) {
      if (dark) await p.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
      const m = await p.evaluate(() => ({
        bodyTop: document.body.getBoundingClientRect().top,
        siteTop: document.querySelector(".vellum-site").getBoundingClientRect().top,
        scrollbar: getComputedStyle(document.documentElement).scrollbarWidth,
        webkit: getComputedStyle(document.documentElement, "::-webkit-scrollbar").display,
        overflow: document.documentElement.scrollWidth > innerWidth,
      }));
      assert.equal(m.bodyTop, 0);
      assert.equal(m.siteTop, 0);
      assert.equal(m.scrollbar, "none");
      assert.equal(m.webkit, "none");
      assert.equal(m.overflow, false);
      await p.mouse.wheel(0, 650);
      await expect.poll(() => p.evaluate(() => scrollY)).toBeGreaterThan(0);
      await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    }
    await p.goto(root + "/app");
    await expect(p.locator(".notebook")).toBeVisible();
    assert.notEqual(
      await p.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth),
      "none",
    );
    await p.close();
  }
  console.log(
    "PASS website top gap removed, root scrollbar hidden in light/dark at 390/768/1440px, wheel scrolling preserved, app scrollbar styles unaffected.",
  );
} finally {
  await b.close();
}
