/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cancelScrollMotion, moveScroll } from "@/lib/scroll-motion";
let element: HTMLDivElement, frames: Map<number, FrameRequestCallback>, id: number, clock: number;
function advance(count = 1) {
  for (let i = 0; i < count; i++) {
    clock += 16;
    const jobs = [...frames.values()];
    frames.clear();
    for (const job of jobs) job(clock);
  }
}
beforeEach(() => {
  frames = new Map();
  id = 0;
  clock = performance.now();
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++id, fn);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (key: number) => frames.delete(key));
  element = document.createElement("div");
  document.body.append(element);
  Object.defineProperty(element, "clientHeight", { value: 600 });
  Object.defineProperty(element, "scrollHeight", { value: 6000 });
});
afterEach(() => {
  cancelScrollMotion(element);
  element.remove();
  delete document.documentElement.dataset["reduceMotion"];
  vi.unstubAllGlobals();
});
describe("continuous keyboard scroll motion", () => {
  it("accumulates repeated down arrows into one frame loop without going backwards or restarting", () => {
    const values: number[] = [];
    for (let i = 0; i < 25; i++) {
      moveScroll(element, 48, true);
      advance(2);
      values.push(element.scrollTop);
      expect(frames.size).toBeLessThanOrEqual(1);
    }
    advance(90);
    expect(values.every((v, i) => !i || v > values[i - 1]!)).toBe(true);
    expect(element.scrollTop).toBe(1200);
    expect(frames.size).toBe(0);
  });
  it("supports repeated Space-sized steps, clamps and reverses direction", () => {
    for (let i = 0; i < 20; i++) {
      moveScroll(element, 510, true);
      advance();
    }
    advance(90);
    const down = element.scrollTop;
    expect(down).toBeGreaterThan(510);
    expect(down).toBeLessThan(5400);
    moveScroll(element, -510, true);
    advance(90);
    expect(element.scrollTop).toBeCloseTo(down - 510, 0);
  });
  it("reverses immediately rather than finishing a queued downward animation", () => {
    moveScroll(element, 510, true);
    advance(3);
    const before = element.scrollTop;
    moveScroll(element, -48, true);
    advance(4);
    expect(element.scrollTop).toBeLessThan(before);
  });
  it("honors reduced motion and immediate Home/End", () => {
    document.documentElement.dataset["reduceMotion"] = "true";
    moveScroll(element, 510, true);
    expect(element.scrollTop).toBe(510);
    expect(frames.size).toBe(0);
    moveScroll(element, 9000, false, true);
    expect(element.scrollTop).toBe(5400);
  });
  it("cancels cleanly for manual scrolling, preserving inline styles", () => {
    element.style.scrollBehavior = "smooth";
    moveScroll(element, 900);
    advance();
    element.scrollTop = 10;
    advance();
    expect(frames.size).toBe(0);
    expect(element.scrollTop).toBe(10);
    expect(element.style.scrollBehavior).toBe("smooth");
  });
});
