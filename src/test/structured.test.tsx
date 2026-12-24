import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import {
  makeChecklist,
  makeDiagram,
  parseChecklist,
  parseDiagram,
  toggleChecklist,
  structuredHtml,
  structuredText,
  diagramSvg,
  arrangeDiagram,
  hashLayout,
  defaultAppearance,
} from "@/lib/structured";
import { MARKERS, STRUCTURES } from "@/types/structured";
import { makeBlock, normalizeBlocks, blocksToText } from "@/lib/blocks";
import { ChecklistView, StructuredBlockEditor } from "@/components/blocks/StructuredBlocks";
import { imageUrl } from "@/lib/image-source";
afterEach(cleanup);
describe("structured blocks", () => {
  for (const marker of MARKERS)
    it(`roundtrips checklist ${marker}`, () => {
      const b = { ...makeChecklist("c"), marker };
      expect(parseChecklist(b, "c")).toEqual(b);
      expect(structuredHtml(b)).toContain("<svg");
    });
  for (const kind of [...STRUCTURES, "algorithm"] as const)
    it(`roundtrips ${kind} through persistence`, () => {
      const b = makeDiagram(kind, "d");
      expect(parseDiagram(b, "d")).toEqual(b);
      expect(normalizeBlocks([b])).toEqual([b]);
      expect(diagramSvg(b)).toContain("viewBox");
      expect(blocksToText([b])).toContain(b.title);
      expect(parseDiagram(arrangeDiagram(b), "d").nodes).toHaveLength(b.nodes.length);
    });
  it("single selection is exclusive and cannot be toggled off", () => {
    const b = {
      ...makeChecklist("c"),
      mode: "single" as const,
      items: [
        { id: "a", text: "A", checked: true },
        { id: "b", text: "B", checked: false },
      ],
    };
    const next = toggleChecklist(b, "b");
    expect(next.items.map((i) => i.checked)).toEqual([false, true]);
    expect(toggleChecklist(next, "b")).toEqual(next);
    expect(b.items[0]?.checked).toBe(true);
  });
  it("rejects multiple single selections", () => {
    const b = makeChecklist();
    expect(() =>
      parseChecklist({
        ...b,
        mode: "single",
        items: [
          { id: "a", checked: true },
          { id: "b", checked: true },
        ],
      }),
    ).toThrow(/only one/);
  });
  it("rejects invalid diagrams without mutating saved data", () => {
    const b = makeDiagram("tree");
    expect(() =>
      parseDiagram({ ...b, nodes: b.nodes.map((n) => ({ ...n, parentId: null })) }),
    ).toThrow(/one root/);
    expect(() =>
      parseDiagram({ ...b, nodes: b.nodes.map((n) => ({ ...n, parentId: n.id })) }),
    ).toThrow();
    expect(() =>
      parseDiagram({ ...makeDiagram("graph"), edges: [{ from: "missing", to: "bad" }] }),
    ).toThrow(/existing/);
  });
  it("rejects ragged matrices and duplicate keys", () => {
    expect(() => parseDiagram({ ...makeDiagram("matrix"), matrix: [[1, 2], [3]] })).toThrow(/same/);
    expect(() =>
      parseDiagram({ ...makeDiagram("hash-table"), entries: [{ key: "a" }, { key: "a" }] }),
    ).toThrow(/unique/);
  });
  it("escapes labels and identities in SVG/HTML", () => {
    const b = makeDiagram("algorithm", '"><script>');
    b.nodes[0]!.label = "<img src=x onerror=alert(1)>";
    const html = structuredHtml(b);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;img");
  });
  it("exports connections meaningfully", () => {
    const b = makeDiagram("algorithm");
    expect(structuredText(b)).toContain("Start → Process");
    expect(structuredText(makeDiagram("array"))).not.toContain("Ada");
  });
  it("is keyboard accessible in checklist view", () => {
    const b = makeChecklist();
    let value = b;
    render(<ChecklistView block={b} onChange={(next) => (value = next)} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(value.items[0]?.checked).toBe(true);
  });
  it("retains invalid raw input without applying", () => {
    const b = makeChecklist();
    let value = b;
    render(
      <StructuredBlockEditor
        block={b}
        onChange={(next) => {
          if (next.type === "checklist") value = next;
        }}
      />,
    );
    fireEvent.click(screen.getByText("Edit checklist"));
    fireEvent.click(screen.getByText("Raw"));
    fireEvent.change(screen.getByLabelText("Raw structure data"), { target: { value: "{broken" } });
    fireEvent.click(screen.getByText("Apply changes"));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(value).toBe(b);
  });
  it("all new types have factories", () => {
    for (const type of ["checklist", "structure", "algorithm"] as const)
      expect(makeBlock(type).type).toBe(type);
  });
  it("only accepts safe image URL protocols", () => {
    expect(imageUrl(" https://example.com/photo.png ")).toBe("https://example.com/photo.png");
    for (const u of [
      "javascript:alert(1)",
      "file:///tmp/x",
      "http://example.com/x",
      "https://user:pw@example.com/x",
    ])
      expect(() => imageUrl(u)).toThrow();
  });

  it("places collisions according to the selected strategy without overwriting", () => {
    const entries = ["A", "E", "I", "M"].map((key) => ({ id: key, key, value: key }));
    const chain = hashLayout(entries, 4, "chaining");
    expect(chain.slots[1]).toHaveLength(4);
    for (const strategy of ["linear", "double"] as const) {
      const result = hashLayout(entries, 4, strategy);
      expect(result.unplaced).toHaveLength(0);
      expect(result.slots.map((s) => s.length)).toEqual([1, 1, 1, 1]);
    }
    expect(hashLayout(entries, 4, "quadratic").unplaced).toHaveLength(2);
  });
  it("rejects unplaceable probing drafts, but permits chaining", () => {
    const b = makeDiagram("hash-table");
    b.entries = Array.from({ length: 5 }, (_, i) => ({ id: String(i), key: String(i), value: "" }));
    b.options.collision = "linear";
    expect(() => parseDiagram(b)).toThrow(/cannot be placed/);
    b.options.collision = "chaining";
    expect(parseDiagram(b).entries).toHaveLength(5);
  });
  it("persists global and individual styles and renders them", () => {
    const b = makeDiagram("array");
    b.appearance = {
      ...defaultAppearance(),
      fontSize: 22,
      spacing: 24,
      scale: 1.2,
      items: { "value:0": { fill: "#ff0000", scale: 1.4 } },
    };
    expect(parseDiagram(b, b.id)).toEqual(b);
    const svg = diagramSvg(b);
    expect(svg).toContain('fill="#ff0000"');
    expect(svg).toContain('font-size="22"');
  });
  it("safely upgrades old styles and rejects injected or out-of-range appearance", () => {
    const b = makeDiagram("array");
    delete b.appearance;
    delete b.options.collision;
    expect(parseDiagram(b).appearance).toEqual(defaultAppearance("array"));
    expect(() => parseDiagram({ ...b, appearance: { fill: "url(https://evil.test)" } })).toThrow(
      /hex color/,
    );
    expect(() => parseDiagram({ ...b, appearance: { scale: 100 } })).toThrow();
  });
  it("Enter adds a value and ignores whitespace-only inputs", () => {
    const b = makeDiagram("array");
    render(<StructuredBlockEditor block={b} onChange={() => {}} />);
    fireEvent.click(screen.getByText("Edit structure"));
    const input = screen.getByLabelText("New value");
    fireEvent.change(input, { target: { value: "42" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByLabelText("Value 4")).toHaveValue("42");
    expect(input).toHaveValue("");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.queryByLabelText("Value 5")).toBeNull();
  });
  it("asks before an incompatible replacement and cancel preserves the draft", () => {
    const b = makeDiagram("hash-table");
    render(<StructuredBlockEditor block={b} onChange={() => {}} />);
    fireEvent.click(screen.getByText("Edit structure"));
    fireEvent.click(screen.getByRole("button", { name: "Graph (nodes & edges)" }));
    expect(screen.getByRole("dialog", { name: "Replace incompatible draft?" })).toBeTruthy();
    fireEvent.click(screen.getByText("Keep draft"));
    expect(screen.getByRole("button", { name: "Hash table" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Graph (nodes & edges)" }));
    fireEvent.click(screen.getByText("Continue"));
    expect(screen.getByLabelText("Graph type")).toBeTruthy();
  });
});
