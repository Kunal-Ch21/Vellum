import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RELEASES, VERSION } from "@/lib/version";

const read = (file: string) => readFileSync(file, "utf8");
describe("releases.json is the single place a version is named", () => {
  it("lists newest first, with a build number for the current release", () => {
    expect(Number.isSafeInteger(RELEASES[0]!.build)).toBe(true);
    const order = RELEASES.map((r) => r.version);
    expect(order).toEqual([...order].sort((a, b) => b.localeCompare(a, "en", { numeric: true })));
  });
  it("is what the packages, desktop updater and Android build use", () => {
    for (const file of ["package.json", "desktop/package.json", "package-lock.json"])
      expect(JSON.parse(read(file)).version).toBe(VERSION);
    expect(JSON.parse(read("desktop/package.json")).vellumBuild).toBe(RELEASES[0]!.build);
    expect(read("android/app/build.gradle")).toContain("versionName vellum.version");
    expect(JSON.parse(read("package.json")).build.appId).toBe("com.kcstudio.vellum");
  });
});
