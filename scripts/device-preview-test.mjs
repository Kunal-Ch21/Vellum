/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const b = await chromium.launch({ args: ["--no-sandbox"] });
const root = process.env.VELLUM_TEST_URL || "http://localhost:3210";
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      serviceWorkers: "block",
      reducedMotion: "reduce",
    });
    await p.goto(root + "/");
    await expect(p.locator(".preview-device-bar")).toBeVisible();
    for (const device of ["Mobile", "Desktop"]) {
      await p
        .locator(".preview-device-bar")
        .getByRole("button", { name: device, exact: true })
        .click();
      await expect(p.locator(" .screenshot-collage")).toHaveAttribute(
        "data-preview-device",
        device.toLowerCase(),
      );
      for (const [name, file] of [
        ["Notes & folders", "notebook"],
        ["Rich notes & tables", "notes"],
        ["Graphs & possibilities", "graphs"],
      ]) {
        const target = p
          .locator(".collage-slide")
          .filter({ has: p.locator(`img[src="/screenshots/${file}.png"]`) });
        while ((await target.getAttribute("data-active")) !== "true")
          await p.getByRole("button", { name: "Next collage image", exact: true }).click();
        const img = target.locator(device === "Mobile" ? ".capture-mobile" : ".capture-desktop");
        await expect(img).toHaveAttribute(
          "src",
          `/screenshots/${file}${device === "Mobile" ? "-mobile" : ""}.png`,
        );
        await expect
          .poll(() => img.evaluate((el) => el.complete && el.naturalWidth))
          .toBe(device === "Mobile" ? 390 : 1440);
      }
      await p.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
      const d = p.getByRole("dialog", { name: "Vellum screenshot gallery" });
      await expect(d).toBeVisible();
      await d
        .getByRole("button", { name: device === "Mobile" ? "Desktop" : "Mobile", exact: true })
        .click();
      await expect(d.locator(".gallery-stage>img")).toHaveAttribute(
        "src",
        device === "Mobile" ? "/screenshots/graphs.png" : "/screenshots/graphs-mobile.png",
      );
      await d.getByRole("button", { name: "Next screenshot", exact: true }).click();
      await expect(d.locator(".gallery-count")).toHaveText("1 / 4");
      const box = await d.boundingBox(),
        stage = await d.locator(".gallery-stage").boundingBox();
      assert.ok(
        box.x >= 0 &&
          box.y >= 0 &&
          box.x + box.width <= width + 1 &&
          box.y + box.height <= height + 1,
      );
      assert.ok(stage.height > 30);
      await d.getByRole("button", { name: "Close enlarged screenshot", exact: true }).click();
    }
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await p.close();
  }
  console.log(
    "PASS Desktop/Mobile switch, real Notes/Canvas captures, full-size gallery device changes and navigation, responsive bounds at desktop, phone and landscape widths.",
  );
} finally {
  await b.close();
}
