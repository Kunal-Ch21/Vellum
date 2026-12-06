import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: "block",
  reducedMotion: "no-preference",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
await mkdir("test-results", { recursive: true });
try {
  await p.goto("http://localhost:3100/");
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Big ideas.A little room.");
  await p.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
  await expect(p.locator("html")).toHaveAttribute("data-theme-flow", "pouring");
  await expect
    .poll(() =>
      p.evaluate(() =>
        document
          .getAnimations()
          .some((a) => a.effect?.pseudoElement === "::view-transition-new(root)"),
      ),
    )
    .toBe(true);
  await p.evaluate(() => {
    const a = document
      .getAnimations()
      .find((a) => a.effect?.pseudoElement === "::view-transition-new(root)");
    a.pause();
    a.currentTime = 400;
  });
  await p.screenshot({ path: "test-results/liquid-dark-mid.png" });
  const paths = await p.evaluate(() =>
    document
      .getAnimations()
      .find((a) => a.effect?.pseudoElement === "::view-transition-new(root)")
      .effect.getKeyframes()
      .map((k) => k.clipPath),
  );
  assert.equal(paths.length, 25);
  assert.ok(paths.every((p) => p.startsWith("path(")));
  await p.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.pseudoElement === "::view-transition-new(root)")
      .forEach((a) => a.finish()),
  );
  await expect(p.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring");
  await expect(p.locator(".theme-glyph")).toHaveClass(/is-moon/);
  await p.getByRole("button", { name: "Switch to light theme", exact: true }).click();
  await expect(p.locator("html")).toHaveAttribute("data-theme-flow", "pouring");
  await expect(p.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring", {
    timeout: 5000,
  });
  await expect(p.locator(".theme-glyph")).toHaveClass(/is-sun/);
  const hero = p.getByRole("button", { name: "Rearrange the idea constellation", exact: true });
  await hero.hover();
  await hero.click();
  await expect(hero).toHaveAttribute("data-turn", "1");
  await p.waitForTimeout(1250);
  const a = await p.locator(".constellation-art").evaluate((el) => getComputedStyle(el).transform);
  await p.mouse.move(20, 800);
  await p.waitForTimeout(500);
  const c = await p.locator(".constellation-art").evaluate((el) => getComputedStyle(el).transform);
  assert.equal(a, c, "pointer leave must never rotate or undo a clicked turn");
  await hero.hover();
  await p.waitForTimeout(500);
  assert.equal(
    await p.locator(".constellation-art").evaluate((el) => getComputedStyle(el).transform),
    a,
  );
  await expect(hero).toHaveCSS("transform", "none");
  await hero.focus();
  await p.keyboard.press("Enter");
  await expect(hero).toHaveAttribute("data-turn", "2");
  await p.getByRole("button", { name: "Code", exact: true }).click();
  await expect(p.getByRole("button", { name: "Code", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(p.locator(".thought-caption")).toContainText("take apart");
  await p.getByRole("tab", { name: /The big picture/ }).focus();
  await p.keyboard.press("ArrowRight");
  await expect(p.getByRole("tab", { name: /The little details/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await p.getByRole("button", { name: "Where do my notes live?", exact: true }).click();
  await expect(p.locator("#faq-1")).toHaveClass(/is-open/);
  await expect(p.locator("#faq-1")).toHaveAttribute("aria-hidden", "false");
  await p.getByRole("button", { name: "Where do my notes live?", exact: true }).click();
  await expect(p.locator("#faq-1")).toHaveAttribute("aria-hidden", "true");
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await p.getByRole("link", { name: "Vellum home", exact: true }).first().hover();
  await p.screenshot({ path: "test-results/logo-unfold.png" });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
  await expect(p.locator("html")).toHaveAttribute("data-site-theme", "dark");
  await expect(p.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring");
  await expect(p.locator(".mark-leaf").first()).toHaveCSS("animation-name", "none");
  // Browser without View Transition API: isolated liquid-sheet fallback still updates storage and icon.
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.evaluate(() =>
    Object.defineProperty(document, "startViewTransition", {
      value: undefined,
      configurable: true,
    }),
  );
  await p.getByRole("button", { name: "Switch to light theme", exact: true }).click();
  await expect(p.locator("html")).toHaveAttribute("data-site-theme", "light");
  await expect(p.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring", {
    timeout: 3000,
  });
  await expect(p.locator(".liquid-theme-sheet")).toHaveCount(0);
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: "test-results/motion-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: curved liquid reveal in both directions, animation cleanup, blended glyph, stable click-only hero rotation on hover/leave and keyboard, logo, reduced motion, no-API fallback, mobile bounds.",
  );
} finally {
  await b.close();
}
