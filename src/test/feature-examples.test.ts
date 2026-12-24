import { helpMarkdown } from "@/components/board/HelpModal";
import { describe, it, expect } from "vitest";
import {
  exampleNote,
  exampleCanvas,
  exampleTable,
  examplePlot,
  featureExamplesMarkdown,
} from "@/lib/feature-examples";
import { parseNote, noteText } from "@/lib/nlm-note";
import { validateImport } from "@/lib/import-validate";
import { parseDiagram, parseChecklist, diagramSvg } from "@/lib/structured";
import { normalizeBlocks, chartData } from "@/lib/blocks";
import { computeTable, cellKey } from "@/lib/table-formula";
import { queueState } from "@/lib/queue";
import { evaluate } from "@/lib/mathexpr";
describe("copyable AI feature examples", () => {
  it("round-trips a complete native note containing all ten block types", () => {
    const parsed = parseNote(noteText(exampleNote));
    expect(parsed).toEqual(exampleNote);
    expect(new Set(parsed.blocks.map((b) => b.type))).toEqual(
      new Set([
        "text",
        "heading",
        "code",
        "image",
        "table",
        "chart",
        "graph",
        "checklist",
        "structure",
        "algorithm",
      ]),
    );
    expect(normalizeBlocks(parsed.blocks, "", true)).toHaveLength(parsed.blocks.length);
    expect(new Set(parsed.blocks.map((b) => b.id)).size).toBe(parsed.blocks.length);
  });
  it("uses valid structured/checklist schemas, and valid graph geometry", () => {
    for (const b of exampleNote.blocks) {
      if (b.type === "structure" || b.type === "algorithm") {
        expect(() => parseDiagram(b)).not.toThrow();
        expect(diagramSvg(b)).toContain("<svg");
      }
      if (b.type === "checklist") expect(() => parseChecklist(b)).not.toThrow();
    }
  });
  it("computes the documented totals and connects all ten supported charts to those values", () => {
    const calc = computeTable(exampleTable);
    expect(calc.get(cellKey("order-1", "total"))?.value).toBe(6);
    expect(calc.get(cellKey("order-2", "total"))?.value).toBe(12);
    const charts = exampleNote.blocks.filter((b) => b.type === "chart");
    expect(charts).toHaveLength(10);
    expect(new Set(charts.map((b) => b.kind)).size).toBe(10);
    for (const chart of charts) {
      expect(chart.tableId).toBe(exampleTable.id);
      const d = chartData(chart, exampleNote.blocks);
      expect(d.map((r) => r.value)).toEqual([6, 12]);
    }
  });
  it("has valid formula/points references and the expected queue wrap/hiding", () => {
    const series = examplePlot.series[0]!;
    expect(evaluate(series.expr, (n) => ({ x: 2, a: 1, b: 0 })[n as "x"])).toBe(4);
    const points = examplePlot.series[1]!;
    expect(points.tableId).toBe(exampleTable.id);
    expect(exampleTable.columns.map((c) => c.id)).toContain(points.xColumnId);
    expect(exampleTable.columns.map((c) => c.id)).toContain(points.yColumnId);
    const q = exampleNote.blocks.find((b) => b.type === "structure" && b.kind === "queue");
    if (!q || q.type !== "structure") throw Error("queue missing");
    expect(queueState(q).active.map((i) => q.values[i])).toEqual(["D", "A", "B"]);
    expect(diagramSvg(q)).not.toContain("HIDDEN");
  });
  it("validates the separate legacy JSON collection with card connections", () => {
    const r = validateImport(JSON.stringify(exampleCanvas));
    expect(r.ok).toBe(true);
    expect(r.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(r.board?.edges).toHaveLength(1);
    expect(r.board?.edges?.[0]?.sourceHandle).toBe("s-right");
    expect(r.board?.tasks["sample-note-a"]?.blocks[0]).toHaveProperty(
      "text",
      "Next: [Research](#note=sample-note-b)",
    );
  });
  it("makes every complete native/collection JSON example in the guide parseable", () => {
    const guide = helpMarkdown();
    const fences = [...guide.matchAll(/```json\n([\s\S]*?)\n```/g)];
    expect(fences.length).toBeGreaterThanOrEqual(3);
    for (const f of fences) {
      const parsed = JSON.parse(f[1]!);
      if (parsed.format === "vellum-note") expect(() => parseNote(f[1]!)).not.toThrow();
      else if (parsed.board) expect(validateImport(f[1]!).ok).toBe(true);
      else throw Error("Unclassified JSON example");
    }
    expect(guide).toContain(featureExamplesMarkdown());
  });
  it("keeps examples deterministic and does not instruct the AI to demand more samples", () => {
    expect(featureExamplesMarkdown()).toBe(featureExamplesMarkdown());
    expect(featureExamplesMarkdown()).toContain("instead of asking you to upload a sample");
    expect(featureExamplesMarkdown()).toContain("NOT a ZIP .vlm archive");
  });
});
