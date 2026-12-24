import { beforeEach, describe, expect, it } from "vitest";
import { loadStats, range, recordUse, removeStats, series } from "./stats";

const now = new Date("2026-12-24T12:00");

describe("API statistics", () => {
  beforeEach(() => localStorage.clear());

  it("adds requests up per day and API", () => {
    recordUse({ id: "a", name: "A" }, 10, 0.5, now);
    recordUse({ id: "a", name: "A" }, 5, 0.5, now);
    recordUse({ id: "b", name: "B" }, 1, 0, now);
    expect(loadStats()).toHaveLength(2);
    expect(loadStats()[0]).toMatchObject({ requests: 2, tokens: 15, cost: 1 });
    removeStats(range("all", "", "", now), "a");
    expect(loadStats().map((r) => r.id)).toEqual(["b"]);
  });

  it("groups by day, or by month for long spans", () => {
    expect(series([], range("week", "", "", now), "requests", now)).toHaveLength(7);
    expect(series([], range("year", "", "", now), "requests", now).length).toBeLessThanOrEqual(13);
  });
});
