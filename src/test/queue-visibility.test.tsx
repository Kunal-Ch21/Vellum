import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import {
  makeDiagram,
  diagramSvg,
  structuredText,
  structuredHtml,
  parseDiagram,
} from "@/lib/structured";
import {
  chooseQueueRange,
  setQueueType,
  queueState,
  queueOperation,
  compactQueueStorage,
} from "@/lib/queue";
import { StructuredBlockEditor } from "@/components/blocks/StructuredBlocks";
afterEach(cleanup);
describe("compact active-only queues", () => {
  it("omits filled values outside the range from diagrams, HTML and plaintext without deleting them", () => {
    const b = makeDiagram("queue");
    b.values = ["HIDDEN_LEFT", "A", "B", "HIDDEN_RIGHT"];
    const q = chooseQueueRange(b, 1, 2);
    for (const output of [diagramSvg(q), structuredHtml(q), structuredText(q)]) {
      expect(output).not.toContain("HIDDEN_LEFT");
      expect(output).not.toContain("HIDDEN_RIGHT");
    }
    expect(diagramSvg(q).match(/data-queue-cell=/g) || []).toHaveLength(2);
    expect(q.values).toEqual(b.values);
  });
  it("draws wrapped ranges in logical Front to Rear order, retaining original indices", () => {
    const b = makeDiagram("queue");
    b.values = ["A", "B", "HIDDEN", "D"];
    const q = chooseQueueRange(setQueueType(b, "circular"), 3, 1),
      svg = diagramSvg(q);
    expect(svg.indexOf('data-queue-cell="3"')).toBeLessThan(svg.indexOf('data-queue-cell="0"'));
    expect(svg.indexOf('data-queue-cell="0"')).toBeLessThan(svg.indexOf('data-queue-cell="1"'));
    expect(svg).not.toContain("HIDDEN");
    expect(svg).not.toContain('data-queue-cell="2"');
  });
  it("changing queue type or capacity does not allocate blank cells", () => {
    let q = makeDiagram("queue");
    for (const type of ["circular", "deque", "priority", "linear"] as const) {
      q = setQueueType(q, type, 150);
      expect(q.values).toEqual(["12", "8", "25"]);
      expect(queueState(q).capacity).toBe(150);
    }
  });
  it("grows a full circular queue by one real item when under capacity", () => {
    let q = setQueueType(makeDiagram("queue"), "circular", 5);
    q = queueOperation(q, "enqueue", "next").block;
    expect(q.values).toEqual(["12", "8", "25", "next"]);
    expect(queueState(q).active).toHaveLength(4);
    expect(() => parseDiagram(q)).not.toThrow();
    q = queueOperation(q, "enqueue", "last").block;
    expect(() => queueOperation(q, "enqueue", "overflow")).toThrow(/full/);
  });
  it("preserves logical order, priorities and styles when a full wrapped deque grows at Front", () => {
    let q = chooseQueueRange(setQueueType(makeDiagram("queue"), "deque", 5), 2, 1);
    q.appearance!.items["value:2"] = { fill: "#abcdef" };
    q = queueOperation(q, "enqueue-front", "new").block;
    expect(queueState(q).active.map((i) => q.values[i])).toEqual(["new", "25", "12", "8"]);
    expect(q.appearance!.items["value:1"]!.fill).toBe("#abcdef");
    expect(q.values).toHaveLength(4);
  });
  it("empty queues have no retained or capacity cell graphics", () => {
    const q = {
      ...makeDiagram("queue"),
      options: { ...makeDiagram("queue").options, queueEmpty: true, capacity: 150 },
    };
    expect(diagramSvg(q)).toContain("Empty queue");
    expect(diagramSvg(q)).not.toContain("data-queue-cell=");
    expect(q.values).toHaveLength(3);
  });
  it("hides inactive editor rows by default but keeps recovery and range changes possible", () => {
    const q = chooseQueueRange(makeDiagram("queue"), 1, 2);
    render(<StructuredBlockEditor block={q} onChange={vi.fn()} />);
    fireEvent.click(screen.getByText("Edit structure"));
    const details = screen.getByText(/Hidden values outside range/).closest("details")!;
    expect(details.hasAttribute("open")).toBe(false);
    expect(within(details).getByLabelText("Value 1")).toHaveValue("12");
    expect(screen.getByLabelText("Value 2").closest("details")).toBeNull();
    expect(screen.getByRole("dialog").querySelectorAll("[data-queue-cell]")).toHaveLength(2);
  });
  it("explicitly removes only unused legacy blank cells, retaining filled hidden values and pointer styles", () => {
    let q = makeDiagram("queue");
    q.values = ["HIDDEN", "", "A", "B", "", ""];
    q = chooseQueueRange(q, 2, 3);
    q.appearance!.items["value:3"] = { fill: "#abcdef" };
    q = compactQueueStorage(q);
    expect(q.values).toEqual(["HIDDEN", "A", "B"]);
    expect(queueState(q).active).toEqual([1, 2]);
    expect(q.appearance!.items["value:2"]!.fill).toBe("#abcdef");
    expect(() => parseDiagram(q)).not.toThrow();
  });
});
