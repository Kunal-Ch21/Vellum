/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import http from "node:http";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const server = http
  .createServer((q, r) => {
    r.setHeader("Content-Type", "text/html");
    r.end(
      `<!doctype html><iframe src="${process.env.VELLUM_TEST_URL || "http://localhost:3100"}/" style="width:98vw;height:94vh;border:0"></iframe>`,
    );
  })
  .listen(0, "127.0.0.1");
await new Promise((r) => server.on("listening", r));
const b = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const p = await b.newPage({ serviceWorkers: "block", viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`http://127.0.0.1:${server.address().port}`);
  const f = p.frameLocator("iframe");
  await expect(f.getByRole("heading", { level: 1 })).toHaveText("Big ideas.A little room.");
  await f.locator(".site-theme").click();
  await expect(f.locator("html")).toHaveAttribute("data-theme-engine", "sheet");
  await expect(f.locator("html")).toHaveAttribute("data-site-theme", "dark");
  const frame = p
    .frames()
    .find((f) =>
      f.url().startsWith((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/"),
    );
  await frame.evaluate(() => {
    const a = document
      .getAnimations()
      .find((a) => a.effect?.target?.classList?.contains("liquid-theme-sheet"));
    a.pause();
    a.currentTime = 400;
  });
  await mkdir("test-results", { recursive: true });
  await p.screenshot({ path: "test-results/embedded-liquid-mid.png" });
  await frame.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.effect?.target?.classList?.contains("liquid-theme-sheet"))
      .forEach((a) => a.finish()),
  );
  await expect(f.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring", {
    timeout: 6000,
  });
  await expect(f.locator(".liquid-theme-sheet")).toHaveCount(0);
  await f.locator(".site-theme").click();
  await expect(f.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring", {
    timeout: 6000,
  });
  await expect(f.locator("html")).toHaveAttribute("data-site-theme", "light");
  await f.locator(".site-theme").click();
  await p.setViewportSize({ width: 1100, height: 800 });
  await expect(f.locator("html")).not.toHaveAttribute("data-theme-flow", "pouring", {
    timeout: 3000,
  });
  await expect(f.locator(".site-theme")).toBeEnabled();
  await f.locator(".site-theme").click();
  await frame.evaluate(() => location.assign("/app"));
  await expect(f.locator(".notebook")).toBeVisible();
  await expect(f.locator(".liquid-theme-sheet")).toHaveCount(0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: cross-origin embedded liquid reveal, curved mid-frame, light/dark, resize cancellation, route exit cleanup; no renderer crash.",
  );
} finally {
  await b.close();
  server.close();
}
