import { describe, expect, it } from "vitest";
import { allowedSearch, sameShot, searchWords } from "@/lib/ai/images";

describe("picture search words", () => {
  it("keeps only the subject", () => {
    expect(searchWords("add an image of whale")).toBe("whale");
    expect(searchWords("red sea images")).toBe("red sea");
    expect(searchWords("5 photos of the Taj Mahal")).toBe("Taj Mahal");
    expect(searchWords("blue whale")).toBe("blue whale");
  });
  it("is always safe", () => {
    expect(allowedSearch("nude photos")).toBe(false);
    expect(allowedSearch("Essex county")).toBe(true);
  });
});

describe("one picture, once", () => {
  it("ignores size and edited copies", () => {
    expect(sameShot("https://x/960px-Taj_Mahal_%28Edited%29.jpeg?a=1")).toBe(
      sameShot("https://x/500px-Taj_Mahal.jpeg"),
    );
  });
});
