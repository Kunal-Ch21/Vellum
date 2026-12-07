/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const p = await b.newPage({ serviceWorkers: "block", reducedMotion: "reduce" });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
await mkdir("test-results", { recursive: true });
try {
  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [844, 390],
    [360, 640],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/");
    await p.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
    const d = p.getByRole("dialog", { name: "Vellum screenshot gallery" });
    await expect(d).toBeVisible();
    const box = await d.boundingBox();
    assert.ok(
      Math.abs(box.x + box.width / 2 - width / 2) < 2,
      `horizontal centering at ${width}x${height}`,
    );
    assert.ok(
      Math.abs(box.y + box.height / 2 - height / 2) < 2,
      `vertical centering at ${width}x${height}`,
    );
    assert.ok(
      box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= width + 1 &&
        box.y + box.height <= height + 1,
    );
    const stage = await d.locator(".gallery-stage").boundingBox();
    const image = await d.locator(".gallery-stage>img").boundingBox();
    assert.ok(image.width <= stage.width + 1 && image.height <= stage.height + 1);
    assert.ok(Math.abs(image.x + image.width / 2 - stage.x - stage.width / 2) < 2);
    assert.ok(Math.abs(image.y + image.height / 2 - stage.y - stage.height / 2) < 2);
    for (const label of ["Next screenshot", "Previous screenshot", "Close enlarged screenshot"]) {
      const r = await d.getByRole("button", { name: label, exact: true }).boundingBox();
      assert.ok(
        r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height,
        `${label} reachable`,
      );
    }
    await d.getByRole("button", { name: "Next screenshot", exact: true }).click();
    await expect(d.locator(".gallery-count")).toHaveText("2 / 4");
    await d.press("ArrowRight");
    await expect(d.locator(".gallery-count")).toHaveText("3 / 4");
    await d.getByRole("button", { name: "View canvas screenshot" }).click();
    await expect(d.locator(".gallery-count")).toHaveText("1 / 4");
    await d.getByRole("button", { name: "Previous screenshot", exact: true }).click();
    await expect(d.locator(".gallery-count")).toHaveText("4 / 4");
    if (width === 1440 || width === 390 || width === 844)
      await p.screenshot({ path: `test-results/gallery-${width}.png` });
    await p.keyboard.press("Escape");
    await expect(d).not.toBeVisible();
    await expect(p.locator("html")).not.toHaveClass(/gallery-open/);
    await expect(p.locator(".collage-device").first()).toBeFocused();
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto((process.env.VELLUM_TEST_URL || "http://localhost:3100") + "/");
  for (const name of ["Notes", "Data", "Tasks", "Code", "Vellum"]) {
    const node = p.getByRole("button", { name: `Illuminate ${name} icon`, exact: true });
    await node.click();
    await expect(node).toHaveClass(/is-selected/);
    await p.mouse.move(20, 800);
    await expect(node).toHaveAttribute("aria-pressed", "true");
    await expect(p.locator(".constellation-art")).toHaveCSS("transform", "none");
  }
  await p.screenshot({ path: "test-results/glowing-constellation.png" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: centered gallery and image fit at 7 desktop/mobile/landscape sizes; reachable controls, next/previous/thumbnail/keyboard navigation, Escape/focus/scroll unlock; all 5 icon glows, no rotation.",
  );
} finally {
  await b.close();
}
