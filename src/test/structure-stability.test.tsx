import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { Block } from "@/types/board";
import { makeDiagram, diagramSvg, STRUCTURE_PALETTES } from "@/lib/structured";
import { normalizeBlocks, blocksToText } from "@/lib/blocks";
import { BlockStackView } from "@/components/blocks/BlockStack";
import { AppSafetyBoundary } from "@/components/board/AppSafetyBoundary";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("structure safety and pointers", () => {
  it("shows both queue pointers when the queue has just one element", () => {
    const b = makeDiagram("queue");
    b.values = ["42"];
    const svg = diagramSvg(b);
    expect(svg).toContain('data-pointer="front"');
    expect(svg).toContain('data-pointer="rear"');
    expect(svg).toContain("dequeue");
    expect(svg).toContain("enqueue");
    render(<BlockStackView blocks={[b]} />);
    expect(screen.getByText("One item: front and rear point to the same cell.")).toBeTruthy();
  });
  it("renders empty queue and empty stack pointer states", () => {
    const q = makeDiagram("queue"),
      s = makeDiagram("stack");
    q.values = [];
    s.values = [];
    expect(diagramSvg(q)).toContain("FRONT = REAR = ∅");
    expect(diagramSvg(s)).toContain("TOP = −1");
  });
  it("shows stack top and linked-list head and tail pointers", () => {
    expect(diagramSvg(makeDiagram("stack"))).toContain("TOP [2]");
    const svg = diagramSvg(makeDiagram("linked-list"));
    expect(svg).toContain('data-pointer="head"');
    expect(svg).toContain('data-pointer="tail"');
    expect(svg).toContain("Tail.next → null");
  });
  it("keeps read-only output inert, while retaining interactive canvas ports", () => {
    const b = makeDiagram("algorithm");
    const saved = diagramSvg(b),
      editing = diagramSvg(b, { zoom: 1, x: 0, y: 0 });
    expect(saved).not.toContain('role="button"');
    expect(saved).not.toContain("data-port=");
    expect(editing).toContain("data-port=");
    expect(editing).toContain('role="button"');
  });
  it("preserves malformed local block data without crashing normalization or search", () => {
    const bad = {
      ...makeDiagram("array"),
      appearance: { fill: "invalid" },
      values: ["Original value"],
    };
    const original = JSON.stringify(bad);
    const blocks = normalizeBlocks([bad]);
    expect(JSON.stringify(blocks[0])).toBe(original);
    expect(blocksToText(blocks)).toContain("Original value");
    expect(() => normalizeBlocks([bad], "", true)).toThrow();
    expect(JSON.stringify(bad)).toBe(original);
  });
  it("isolates a bad structure and repairs it without losing neighboring notes", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = {
      ...makeDiagram("queue", "broken"),
      appearance: { fill: "bad" },
      values: ["Untouched"],
    } as unknown as Block;
    function Fixture() {
      const [blocks, setBlocks] = useState<Block[]>([
        { id: "before", type: "text", text: "Before block" },
        bad,
        { id: "after", type: "text", text: "After block" },
      ]);
      return <BlockStackView blocks={blocks} onChange={setBlocks} />;
    }
    render(<Fixture />);
    expect(screen.getByText("Before block")).toBeTruthy();
    expect(screen.getByText("After block")).toBeTruthy();
    expect(screen.getByText("This structure needs attention")).toBeTruthy();
    fireEvent.click(screen.getByText("Repair raw data"));
    const input = screen.getByLabelText("Structure recovery JSON");
    expect(input).toHaveValue(JSON.stringify(bad, null, 2));
    const valid = makeDiagram("queue", "broken");
    valid.values = ["Untouched"];
    fireEvent.change(input, { target: { value: JSON.stringify(valid) } });
    fireEvent.click(screen.getByText("Validate and apply"));
    expect(screen.queryByText("This structure needs attention")).toBeNull();
    expect(screen.getByText("Before block")).toBeTruthy();
    expect(screen.getByText("After block")).toBeTruthy();
    expect(bad).toHaveProperty("appearance.fill", "bad");
  });
  it("does not blank the app or mutate blocks on repeated SVG double-clicks", () => {
    const b = makeDiagram("queue"),
      change = vi.fn();
    const original = JSON.stringify(b);
    render(<BlockStackView blocks={[b]} onChange={change} />);
    const text = document.querySelector(".diagram-viewport text")!;
    for (let i = 0; i < 10; i++) fireEvent.doubleClick(text);
    expect(document.querySelector(".diagram-block")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    expect(JSON.stringify(b)).toBe(original);
  });
  it("provides last-resort reload UI without clearing note storage", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    localStorage.setItem("safety-note", "Keep me");
    function Broken(): never {
      throw Error("Test rendering failure");
    }
    render(
      <AppSafetyBoundary>
        <Broken />
      </AppSafetyBoundary>,
    );
    expect(screen.getByText("Reload Vellum")).toBeTruthy();
    expect(localStorage.getItem("safety-note")).toBe("Keep me");
  });
  it("uses accessible recommended text/background contrast", () => {
    const lum = (hex: string) => {
      const cs = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return cs[0]! * 0.2126 + cs[1]! * 0.7152 + cs[2]! * 0.0722;
    };
    for (const p of Object.values(STRUCTURE_PALETTES)) {
      const one = lum(p.fill),
        two = lum(p.text);
      expect((Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
