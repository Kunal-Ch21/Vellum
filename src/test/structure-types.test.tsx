import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { makeDiagram, parseDiagram, diagramSvg, diagramNodeGeometry } from "@/lib/structured";
import { transformStructure } from "@/lib/structure-transform";
import {
  queueState,
  queueOperation,
  chooseQueueRange,
  setQueueType,
  removeQueueCell,
  priorityOrder,
} from "@/lib/queue";
import { StructuredBlockEditor } from "@/components/blocks/StructuredBlocks";
import type { DiagramBlock, StructureKind } from "@/types/structured";
afterEach(cleanup);
function convert(b: DiagramBlock, target: StructureKind | "algorithm") {
  const result = transformStructure(b, target);
  if (!result.compatible) throw Error(result.message);
  return result.block;
}
describe("safe graph editing and conversions", () => {
  it("reproduces the former graph boundary failure and keeps new drag geometry parseable", () => {
    const b = makeDiagram("graph");
    expect(() =>
      parseDiagram({ ...b, nodes: [{ ...b.nodes[0], x: 36 }, ...b.nodes.slice(1)] }),
    ).toThrow();
    for (const kind of ["graph", "tree", "algorithm"] as const)
      for (const scale of [0.6, 1, 1.5])
        for (const itemScale of [0.6, 1.5])
          for (const x of [-10000, 10000])
            for (const y of [-10000, 10000]) {
              const b = makeDiagram(kind);
              b.appearance!.scale = scale;
              b.appearance!.items[b.nodes[0]!.id] = { scale: itemScale };
              const n = { ...b.nodes[0]!, x, y },
                g = diagramNodeGeometry(b, n);
              expect(() =>
                parseDiagram({ ...b, nodes: [{ ...n, x: g.x, y: g.y }, ...b.nodes.slice(1)] }),
              ).not.toThrow();
            }
  });
  it("preserves values, title and per-item colors across compatible types", () => {
    const b = makeDiagram("array");
    b.values = ["A", "B", "C"];
    b.title = "My data";
    b.appearance!.items["value:1"] = { fill: "#ff1122" };
    let result = b;
    for (const kind of [
      "stack",
      "queue",
      "linked-list",
      "matrix",
      "graph",
      "algorithm",
      "tree",
      "graph",
      "array",
    ] as const) {
      result = convert(result, kind);
      expect(result.id).toBe(b.id);
      expect(result.title).toBe("My data");
      expect(() => parseDiagram(result)).not.toThrow();
    }
    expect(result.values).toEqual(b.values);
    expect(result.appearance!.items["value:1"]!.fill).toBe("#ff1122");
    expect(b.kind).toBe("array");
  });
  it("turns tree parent links into real graph edges without losing nodes", () => {
    const b = makeDiagram("tree"),
      g = convert(b, "graph");
    expect(g.nodes.map((n) => n.id)).toEqual(b.nodes.map((n) => n.id));
    expect(g.edges).toHaveLength(2);
    expect(convert(g, "tree").nodes.map((n) => n.parentId)).toEqual(b.nodes.map((n) => n.parentId));
  });
  it("rejects cyclic/labelled/branching graphs for incompatible targets", () => {
    const b = makeDiagram("graph");
    b.edges.push({ id: "loop", from: b.nodes[2]!.id, to: b.nodes[0]!.id, label: "" });
    expect(transformStructure(b, "tree").compatible).toBe(false);
    expect(transformStructure(b, "array").compatible).toBe(false);
    const t = makeDiagram("tree");
    expect(transformStructure(t, "stack").compatible).toBe(false);
    const g = makeDiagram("graph");
    g.edges[0]!.label = "weight";
    expect(transformStructure(g, "tree").compatible).toBe(false);
  });
  it("orients a connected undirected tree safely", () => {
    const b = makeDiagram("graph");
    b.options.directed = false;
    const result = convert(b, "tree");
    expect(result.nodes.filter((n) => n.parentId === null)).toHaveLength(1);
    expect(() => parseDiagram(result)).not.toThrow();
  });
  it("preserves key/value pairs through a two-column matrix roundtrip", () => {
    const b = makeDiagram("hash-table");
    const m = convert(b, "matrix");
    expect(m.matrix).toEqual(b.entries.map((e) => [e.key, e.value]));
    const h = convert(m, "hash-table");
    expect(h.entries.map((e) => [e.key, e.value])).toEqual(b.entries.map((e) => [e.key, e.value]));
  });
  it("does not truncate oversize conversions", () => {
    const b = makeDiagram("array");
    b.values = Array.from({ length: 101 }, (_, i) => String(i));
    expect(transformStructure(b, "graph").compatible).toBe(false);
    expect(b.values).toHaveLength(101);
    const matrix = makeDiagram("matrix");
    matrix.matrix = Array.from({ length: 20 }, () => Array(20).fill("x"));
    expect(transformStructure(matrix, "array").compatible).toBe(false);
  });
  it("converts array to matrix directly without a replacement confirmation and supports undo", () => {
    const save = vi.fn(),
      b = makeDiagram("array");
    render(<StructuredBlockEditor block={b} onChange={save} />);
    fireEvent.click(screen.getByText("Edit structure"));
    fireEvent.click(screen.getByRole("button", { name: "Matrix" }));
    expect(screen.queryByRole("dialog", { name: "Replace incompatible draft?" })).toBeNull();
    expect(screen.getByLabelText("Row 1 column 2")).toHaveValue("8");
    fireEvent.click(screen.getByText("Undo type / data change"));
    expect(screen.getByLabelText("Value 2")).toHaveValue("8");
    expect(save).not.toHaveBeenCalled();
  });
});
describe("queue active ranges and variants", () => {
  it("retains inactive data but excludes it from saved SVG", () => {
    let q = makeDiagram("queue");
    q.values = ["a", "b", "c", "d"];
    q = chooseQueueRange(q, 1, 2);
    expect(queueState(q).active).toEqual([1, 2]);
    const svg = diagramSvg(q);
    expect(svg).not.toContain('data-queue-cell="0"');
    expect(svg).not.toContain('data-queue-cell="3"');
    expect(svg).toContain('data-queue-cell="1"');
    expect(svg).toContain('data-queue-cell="2"');
    expect(q.values).toEqual(["a", "b", "c", "d"]);
    expect(parseDiagram(q).options.queueFront).toBe(1);
  });
  it("dequeues by advancing Front without deleting stored values", () => {
    const q = makeDiagram("queue"),
      r = queueOperation(q, "dequeue");
    expect(r.block.values).toEqual(q.values);
    expect(queueState(r.block).active).toEqual([1, 2]);
    expect(r.block.options.queueFront).toBe(1);
  });
  it("supports wrapped ranges only on circular queues and deques", () => {
    const b = makeDiagram("queue");
    expect(() => chooseQueueRange(b, 2, 0)).toThrow(/circular/);
    for (const type of ["circular", "deque"] as const) {
      const q = chooseQueueRange(setQueueType(b, type, 3), 2, 0);
      expect(queueState(q).active).toEqual([2, 0]);
      expect(() => parseDiagram(q)).not.toThrow();
      expect(queueState(queueOperation(q, "dequeue").block).active).toEqual([0]);
    }
  });
  it("wraps enqueue, reports retained-cell overwrites and prevents overwriting active cells", () => {
    let q = chooseQueueRange(setQueueType(makeDiagram("queue"), "circular", 3), 1, 2);
    const r = queueOperation(q, "enqueue", "new");
    expect(r.overwrite).toEqual({ index: 0, value: "12" });
    q = r.block;
    expect(queueState(q).active).toEqual([1, 2, 0]);
    expect(() => queueOperation(q, "enqueue", "no")).toThrow(/full/);
    expect(q.values).toEqual(["new", "8", "25"]);
  });
  it("supports both deque ends while preserving inactive memory", () => {
    let q = chooseQueueRange(setQueueType(makeDiagram("queue"), "deque", 5), 1, 2);
    q = queueOperation(q, "enqueue-front", "front").block;
    expect(q.values[0]).toBe("front");
    expect(queueState(q).front).toBe(0);
    q = queueOperation(q, "dequeue-rear").block;
    expect(q.values[2]).toBe("25");
    expect(queueState(q).rear).toBe(1);
  });
  it("handles empty and singleton ranges without losing stored cells", () => {
    let q = chooseQueueRange(makeDiagram("queue"), 1, 1);
    q = queueOperation(q, "dequeue").block;
    expect(queueState(q).empty).toBe(true);
    expect(q.values).toHaveLength(3);
    expect(diagramSvg(q)).toContain("Empty queue");
    expect(diagramSvg(q)).not.toContain("data-queue-cell=");
    expect(() => queueOperation(q, "dequeue")).toThrow(/empty/);
    expect(queueOperation(q, "enqueue", "again").overwrite).toBeTruthy();
  });
  it("orders priorities stably and supports minimum/maximum-first variants", () => {
    let q = setQueueType(makeDiagram("queue"), "priority", 8);
    q.options.queuePriorities = [5, 1, 1];
    q = priorityOrder(q);
    expect(q.values).toEqual(["8", "25", "12"]);
    expect(queueOperation(q, "dequeue").block.values).toEqual(q.values);
    q = priorityOrder({ ...q, options: { ...q.options, priorityOrder: "max" } });
    expect(q.values).toEqual(["12", "8", "25"]);
  });
  it("preserves wrapped active/inactive values when switching to a non-wrapping type", () => {
    const q = chooseQueueRange(setQueueType(makeDiagram("queue"), "circular", 3), 2, 0),
      linear = setQueueType(q, "linear", 3);
    expect(linear.values).toEqual(["25", "12", "8"]);
    expect(queueState(linear).active).toEqual([0, 1]);
    expect(() => parseDiagram(linear)).not.toThrow();
  });
  it("growing a wrapped circular queue preserves exactly the active items", () => {
    const q = chooseQueueRange(setQueueType(makeDiagram("queue"), "circular", 3), 2, 0),
      bigger = setQueueType(q, "circular", 6);
    expect(queueState(bigger).active.map((i) => bigger.values[i])).toEqual(["25", "12"]);
    expect(bigger.values).toHaveLength(3);
    expect(bigger.values.slice(0, 3).sort()).toEqual(q.values.slice().sort());
  });
  it("remaps pointer indices and styles on explicit stored-cell removal", () => {
    const q = chooseQueueRange(makeDiagram("queue"), 1, 2);
    q.appearance!.items["value:2"] = { fill: "#aabbcc" };
    const next = removeQueueCell(q, 0);
    expect(next.values).toEqual(["8", "25"]);
    expect(queueState(next).active).toEqual([0, 1]);
    expect(next.appearance!.items["value:1"]!.fill).toBe("#aabbcc");
  });
  it("rejects invalid queue pointers, ranges, capacities and priorities", () => {
    const q = makeDiagram("queue");
    for (const options of [
      { queueFront: 8 },
      { queueFront: 2, queueRear: 0 },
      { capacity: 2 },
      { queueFront: 1.5 },
      { queuePriorities: [Infinity] },
    ])
      expect(() => parseDiagram({ ...q, options: { ...q.options, ...options } })).toThrow();
    expect(() => setQueueType(q, "deque", 2)).toThrow();
  });
});
describe("meaningful structure variants", () => {
  it("enforces fixed-array, bounded-stack, square-matrix and binary-tree constraints", () => {
    for (const [kind, variant] of [
      ["array", "fixed"],
      ["stack", "bounded"],
    ] as const) {
      const b = makeDiagram(kind);
      expect(() =>
        parseDiagram({ ...b, options: { ...b.options, variant, capacity: 2 } }),
      ).toThrow();
    }
    const m = makeDiagram("matrix");
    m.matrix = [["1", "2"]];
    expect(() => parseDiagram({ ...m, options: { ...m.options, variant: "square" } })).toThrow();
    const t = makeDiagram("tree");
    t.nodes.push({ ...t.nodes[1]!, id: "third-child" });
    expect(() => parseDiagram({ ...t, options: { ...t.options, variant: "binary" } })).toThrow(
      /two children/,
    );
  });
  it("does not break the editor when a binary-tree insert is rejected", () => {
    const b = makeDiagram("tree");
    b.options.variant = "binary";
    render(<StructuredBlockEditor block={b} onChange={() => {}} />);
    fireEvent.click(screen.getByText("Edit structure"));
    fireEvent.click(screen.getByText("+ Add child"));
    expect(screen.getByRole("alert")).toHaveTextContent("two children");
    expect(
      screen
        .getByRole("group", { name: "Interactive diagram canvas" })
        .querySelectorAll("[data-node-id]"),
    ).toHaveLength(3);
    expect(screen.queryByText("This structure needs attention")).toBeNull();
  });
});
