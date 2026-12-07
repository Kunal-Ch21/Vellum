/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { readWorkspace, writeWorkspace } from "./workspace-test-helpers.mjs";
const root = process.env.VELLUM_TEST_URL || "http://localhost:3210",
  b = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 1000 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(root + "/app");
  await expect(p.locator(".notebook")).toBeVisible();
  await writeWorkspace(
    p,
    { theme: "dark", colorTheme: "crimson", layout: "notes" },
    "kanban:cfg:v2",
  );
  const privateConfig = await readWorkspace(p, "kanban:cfg:v2");
  await p.goto(root + "/");
  await expect(p.locator(".vellum-site")).toBeVisible();
  await p.getByRole("button", { name: "Start the interactive demo", exact: true }).click();
  const f = p.frameLocator('iframe[title="Interactive Vellum demo"]');
  await expect(f.locator(".react-flow__node")).toHaveCount(5);
  await expect(f.locator("html")).toHaveAttribute("data-app-palette", "forest");
  await expect(f.locator(".guided-demo-strip")).toContainText("Light");
  const frame = p.frames().find((x) => new URL(x.url()).pathname === "/demo");
  await frame.evaluate(() => (window.testDemoIdentity = "same-frame"));
  await f.getByRole("button", { name: "A little room for big ideas", exact: true }).click();
  await f.getByRole("button", { name: "Edit sample note", exact: true }).click();
  await f
    .getByRole("textbox", { name: "Sample note", exact: true })
    .fill("Keep this sample edit through theme switches.");
  await f.getByRole("button", { name: "Save sample note", exact: true }).click();
  for (const theme of ["dark", "light"]) {
    await p.getByRole("button", { name: `Switch to ${theme} theme`, exact: true }).click();
    await expect(p.locator("html")).toHaveAttribute("data-site-theme", theme);
    await expect(f.locator(".guided-demo-strip")).toHaveAttribute("data-demo-theme", theme);
    assert.equal(await frame.evaluate(() => window.testDemoIdentity), "same-frame");
    await expect
      .poll(() =>
        frame.evaluate(() =>
          JSON.stringify(JSON.parse(localStorage.getItem("vellum-demo:kanban:v6"))),
        ),
      )
      .toContain("Keep this sample edit");
    for (const device of ["Mobile", "Desktop"]) {
      await p
        .locator(".preview-device-bar")
        .getByRole("button", { name: device, exact: true })
        .click();
      await expect(
        p.locator(`.collage-slide[data-active=true] .capture-${device.toLowerCase()}`),
      ).toHaveAttribute(
        "src",
        `/screenshots/notebook${device === "Mobile" ? "-mobile" : ""}${theme === "dark" ? "-dark" : ""}.png`,
      );
      await expect
        .poll(() =>
          p
            .locator(`.collage-slide[data-active=true] .capture-${device.toLowerCase()}`)
            .evaluate((el) => el.complete && el.naturalWidth),
        )
        .toBe(device === "Mobile" ? 390 : 1440);
    }
    await p.getByRole("button", { name: "Enlarge app screenshot", exact: true }).click();
    await expect(p.locator(".gallery-stage>img")).toHaveAttribute(
      "src",
      `/screenshots/notebook${theme === "dark" ? "-dark" : ""}.png`,
    );
    await p.getByRole("button", { name: "Close enlarged screenshot", exact: true }).click();
  }
  await frame.evaluate(() =>
    window.postMessage({ type: "vellum:demo-theme", theme: "dark" }, location.origin),
  );
  await expect(f.locator(".guided-demo-strip")).toHaveAttribute("data-demo-theme", "light");
  assert.deepEqual(await readWorkspace(p, "kanban:cfg:v2"), privateConfig);
  await p.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
  await p.getByRole("button", { name: "Reset sample board", exact: true }).click();
  await expect(f.locator(".guided-demo-strip")).toHaveAttribute("data-demo-theme", "dark");
  await expect(f.locator(".react-flow__node")).toHaveCount(5);
  await p.reload();
  await expect(p.locator(".collage-slide[data-active=true] .capture-desktop")).toHaveAttribute(
    "src",
    "/screenshots/notebook-dark.png",
  );
  await expect(p.locator(".demo-cover>img")).toHaveAttribute("src", "/screenshots/canvas-dark.png");
  await p.goto(root + "/demo");
  await expect(p.locator(".guided-demo-strip")).toHaveAttribute("data-demo-theme", "dark");
  assert.deepEqual(errors, []);
  console.log(
    "PASS website-theme screenshots across devices/gallery/cover, live Forest demo sync without reload or lost edits, reset/reload/standalone theme, private-config isolation and rejected child-sent theme message.",
  );
} finally {
  await b.close();
}
