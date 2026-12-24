import {
  makeChecklist,
  makeDiagram,
  freshVisuals,
  parseChecklist,
  parseDiagram,
  structuredText,
} from "./structured";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type {
  Block,
  BlockType,
  CodeBlock,
  ChartBlock,
  GraphBlock,
  GraphSeries,
  GraphVariable,
  ImageBlock,
  TableBlock,
  TableColumn,
  TableRow,
  TableVariable,
} from "@/types/board";
import { cellKey, computeTable } from "./table-formula";
import { CODE_LANGUAGES } from "./markdown";

let counter = 0;
export const uid = (prefix = "b"): string =>
  `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}${Math.floor(Math.random() * 900 + 100)}`;

export const GRAPH_COLORS = ["#5b8def", "#3fbf7f", "#f4a641", "#e9698b", "#8a7bf0", "#39bcc8"];

/** A menu entry that is not a block: it asks AI to write blocks at that spot. */
export const ASK_AI = {
  type: "ask-ai" as const,
  label: "Ask AI",
  hint: "ai query: write, summarise or fetch pictures here",
};
export const BLOCK_LABELS: { type: BlockType; label: string; hint: string }[] = [
  { type: "text", label: "Text", hint: "Paragraph with markdown" },
  { type: "heading", label: "Heading", hint: "Section title" },
  { type: "code", label: "Code block", hint: "Syntax-highlighted code in its own block" },
  { type: "image", label: "Images", hint: "Upload one or a group" },
  { type: "table", label: "Table", hint: "Spreadsheet with formulas and variables" },
  {
    type: "chart",
    label: "Chart",
    hint: "Bar, line, area, pie, scatter, radar and more from a table",
  },
  { type: "graph", label: "Graph", hint: "Plot functions, series and integrals" },
  { type: "checklist", label: "Checklist", hint: "Shapes, multiple checks or single choice" },
  {
    type: "structure",
    label: "Data structure",
    hint: "Array, matrix, stack, queue, linked list, hash table, tree, graph",
  },
  {
    type: "algorithm",
    label: "Algorithm",
    hint: "A bounded flowchart canvas with connected blocks",
  },
];

export const makeColumn = (name: string, type: TableColumn["type"] = "text"): TableColumn => ({
  id: uid("c"),
  name,
  type,
  options: [],
});

export const makeRow = (columns: TableColumn[]): TableRow => ({
  id: uid("r"),
  cells: Object.fromEntries(columns.map((c) => [c.id, ""])),
});

export const makeVariable = (name: string, value = "1"): TableVariable => ({
  id: uid("v"),
  name,
  value,
  min: 0,
  max: 10,
  step: 0.1,
  slider: true,
});

export const makeSeries = (expr: string, index = 0): GraphSeries => ({
  id: uid("s"),
  expr,
  color: GRAPH_COLORS[index % GRAPH_COLORS.length]!,
  visible: true,
  kind: "function",
  showIntegral: false,
  integralFrom: "-1",
  integralTo: "1",
  tableId: null,
  xColumnId: null,
  yColumnId: null,
});

export const makeGraphVariable = (name: string): GraphVariable => ({
  id: uid("gv"),
  name,
  value: 1,
  min: -10,
  max: 10,
  step: 0.1,
});

export const makeTable = (): TableBlock => {
  const columns = [makeColumn("Name"), makeColumn("Value", "number")];
  return {
    id: uid("t"),
    type: "table",
    name: "Table",
    columns,
    rows: [makeRow(columns), makeRow(columns), makeRow(columns)],
    variables: [],
  };
};

export const makeBlock = (type: BlockType): Block => {
  switch (type) {
    case "checklist": {
      const b = makeChecklist(uid());
      freshVisuals.set(b.id, "edit");
      return b;
    }
    case "structure": {
      const b = makeDiagram("array", uid());
      freshVisuals.set(b.id, "pick");
      return b;
    }
    case "algorithm": {
      const b = makeDiagram("algorithm", uid());
      freshVisuals.set(b.id, "edit");
      return b;
    }
    case "heading":
      return { id: uid(), type: "heading", text: "" };
    case "code":
      return { id: uid(), type: "code", language: "js", code: "" };
    case "image":
      return { id: uid(), type: "image", images: [], layout: "grid", caption: "" } as ImageBlock;
    case "table":
      return makeTable();
    case "chart":
      return {
        id: uid(),
        type: "chart",
        kind: "bar",
        title: "Chart",
        tableId: null,
        labelColumnId: null,
        valueColumnId: null,
      } as ChartBlock;
    case "graph":
      return {
        id: uid("g"),
        type: "graph",
        title: "Graph",
        series: [makeSeries("sin(x)", 0)],
        variables: [],
        xMin: -10,
        xMax: 10,
        yMin: -6,
        yMax: 6,
        showGrid: true,
      } as GraphBlock;
    default:
      return { id: uid(), type: "text", text: "" };
  }
};

/** Plain text of a task's blocks — used for search and card previews. */
export const blocksToText = (blocks: Block[]): string =>
  blocks
    .map((b) => {
      if (b.type === "text" || b.type === "heading") return b.text;
      if (b.type === "code") return b.code;
      if (b.type === "image") return [b.caption, ...b.images.map((i) => i.caption)].join(" ");
      if (b.type === "table")
        return [
          b.name,
          ...b.columns.map((c) => c.name),
          ...(b.variables ?? []).map((v) => `${v.name}=${v.value}`),
          ...b.rows.flatMap((r) =>
            b.columns.filter((c) => c.type !== "image").map((c) => r.cells[c.id] ?? ""),
          ),
        ].join(" ");
      if (b.type === "checklist" || b.type === "structure" || b.type === "algorithm")
        return structuredText(b);
      if (b.type === "graph") return [b.title, ...b.series.map((s) => s.expr)].join(" ");
      return b.title;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);

const num = (v: unknown, fallback: number): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Repairs blocks coming from storage or an imported file. */
export const normalizeBlocks = (raw: unknown, legacyDesc = "", strict = false): Block[] => {
  const list = Array.isArray(raw) ? raw : [];
  const out: Block[] = [];

  list.forEach((item) => {
    const b = item as Record<string, unknown>;
    if (!b || typeof b !== "object") return;
    const id = str(b["id"]) || uid();
    if (b["type"] === "text") {
      out.push({ id, type: "text", text: str(b["text"]) });
      return;
    }
    switch (b["type"]) {
      case "checklist":
        try {
          out.push(parseChecklist(b, id));
        } catch (error) {
          if (strict) throw error;
          out.push({ ...b, id } as unknown as Block);
        }
        break;
      case "structure":
      case "algorithm":
        try {
          out.push(parseDiagram(b, id));
        } catch (error) {
          if (strict) throw error;
          out.push({ ...b, id } as unknown as Block);
        }
        break;
      case "heading":
        out.push({ id, type: "heading", text: str(b["text"]) });
        break;
      case "code": {
        const language = str(b["language"], "text");
        out.push({
          id,
          type: "code",
          // Preserve aliases and custom language labels; the renderer safely falls back to plain text.
          language,
          code: str(b["code"]),
        } satisfies CodeBlock);
        break;
      }
      case "image": {
        const images = Array.isArray(b["images"]) ? b["images"] : [];
        out.push({
          id,
          type: "image",
          layout: (["grid", "stack", "row"] as const).includes(b["layout"] as never)
            ? (b["layout"] as ImageBlock["layout"])
            : "grid",
          caption: str(b["caption"]),
          images: images
            .map((i) => i as Record<string, unknown>)
            .filter((i) => i && typeof i["src"] === "string")
            .map((i) => ({
              id: str(i["id"]) || uid("i"),
              src: str(i["src"]),
              caption: str(i["caption"]),
            })),
        });
        break;
      }
      case "table": {
        const columns = (Array.isArray(b["columns"]) ? b["columns"] : [])
          .map((c) => c as Record<string, unknown>)
          .filter(Boolean)
          .map((c) => ({
            id: str(c["id"]) || uid("c"),
            name: str(c["name"], "Column"),
            type: (
              ["text", "number", "date", "check", "select", "image", "function"] as const
            ).includes(c["type"] as never)
              ? (c["type"] as TableColumn["type"])
              : "text",
            options: Array.isArray(c["options"]) ? c["options"].map((o) => String(o)) : [],
          }));
        const cols = columns.length ? columns : [makeColumn("Name")];
        const rows = (Array.isArray(b["rows"]) ? b["rows"] : [])
          .map((r) => r as Record<string, unknown>)
          .filter(Boolean)
          .map((r) => {
            const cells: Record<string, string> = {};
            const rawCells = (r["cells"] ?? {}) as Record<string, unknown>;
            cols.forEach((c) => {
              cells[c.id] = str(rawCells[c.id]);
            });
            return { id: str(r["id"]) || uid("r"), cells };
          });
        const variables = (Array.isArray(b["variables"]) ? b["variables"] : [])
          .map((v) => v as Record<string, unknown>)
          .filter(Boolean)
          .map((v) => ({
            id: str(v["id"]) || uid("v"),
            name: str(v["name"], "x"),
            value: str(v["value"], "0"),
            min: num(v["min"], 0),
            max: num(v["max"], 10),
            step: num(v["step"], 0.1) || 0.1,
            slider: v["slider"] !== false,
          }));
        out.push({
          id,
          type: "table",
          name: str(b["name"], "Table"),
          columns: cols,
          rows: rows.length ? rows : [makeRow(cols)],
          variables,
        });
        break;
      }
      case "graph": {
        const series = (Array.isArray(b["series"]) ? b["series"] : [])
          .map((s) => s as Record<string, unknown>)
          .filter(Boolean)
          .map((s, i) => ({
            id: str(s["id"]) || uid("s"),
            expr: str(s["expr"]),
            color: str(s["color"]) || GRAPH_COLORS[i % GRAPH_COLORS.length]!,
            visible: s["visible"] !== false,
            kind: s["kind"] === "points" ? ("points" as const) : ("function" as const),
            showIntegral: s["showIntegral"] === true,
            integralFrom: str(s["integralFrom"], "-1"),
            integralTo: str(s["integralTo"], "1"),
            showDerivative: s["showDerivative"] === true,
            showSecondDerivative: s["showSecondDerivative"] === true,
            showKeyPoints: s["showKeyPoints"] === true,
            ...(typeof s["derivOrder"] === "number"
              ? { derivOrder: Math.max(1, Math.min(6, Math.round(s["derivOrder"]))) }
              : {}),
            ...(typeof s["variable"] === "string" ? { variable: s["variable"].toLowerCase() } : {}),
            tableId: typeof s["tableId"] === "string" ? s["tableId"] : null,
            xColumnId: typeof s["xColumnId"] === "string" ? s["xColumnId"] : null,
            yColumnId: typeof s["yColumnId"] === "string" ? s["yColumnId"] : null,
          }));
        out.push({
          id,
          type: "graph",
          title: str(b["title"], "Graph"),
          series: series.length ? series : [makeSeries("sin(x)", 0)],
          variables: (Array.isArray(b["variables"]) ? b["variables"] : [])
            .map((v) => v as Record<string, unknown>)
            .filter(Boolean)
            .map((v) => ({
              id: str(v["id"]) || uid("gv"),
              name: str(v["name"], "a"),
              value: num(v["value"], 1),
              min: num(v["min"], -10),
              max: num(v["max"], 10),
              step: num(v["step"], 0.1) || 0.1,
            })),
          xMin: num(b["xMin"], -10),
          xMax: num(b["xMax"], 10),
          yMin: num(b["yMin"], -6),
          yMax: num(b["yMax"], 6),
          showGrid: b["showGrid"] !== false,
          interactionLocked: b["interactionLocked"] === true,
          viewHeight:
            typeof b["viewHeight"] === "number" && b["viewHeight"] > 0 ? b["viewHeight"] : null,
        });
        break;
      }
      case "chart":
        out.push({
          id,
          type: "chart",
          kind: (
            [
              "bar",
              "hbar",
              "line",
              "area",
              "step",
              "scatter",
              "pie",
              "donut",
              "radar",
              "radial",
            ] as const
          ).includes(b["kind"] as never)
            ? (b["kind"] as ChartBlock["kind"])
            : "bar",
          title: str(b["title"], "Chart"),
          tableId: typeof b["tableId"] === "string" ? b["tableId"] : null,
          labelColumnId: typeof b["labelColumnId"] === "string" ? b["labelColumnId"] : null,
          valueColumnId: typeof b["valueColumnId"] === "string" ? b["valueColumnId"] : null,
        });
        break;
      default:
        out.push({ id, type: "text", text: str(b["text"]) });
    }
  });

  // Older tasks only had markdown notes — bring them in as the first text block.
  if (!out.length && legacyDesc.trim()) {
    out.push({ id: uid(), type: "text", text: legacyDesc });
  }
  return out;
};

/** Chart rows read the *computed* table values, so formulas feed charts. */
export const chartData = (
  chart: ChartBlock,
  blocks: Block[],
): { name: string; value: number }[] => {
  const tables = blocks.filter((b): b is TableBlock => b.type === "table");
  const table =
    tables.find((b) => b.id === chart.tableId) ?? (chart.tableId ? undefined : tables[0]);
  if (!table) return [];
  const calc = computeTable(table);
  const labelCol = chart.labelColumnId ?? table.columns[0]?.id ?? "";
  const valueCol =
    chart.valueColumnId ??
    table.columns.find((c) => c.id !== labelCol && (c.type === "number" || c.type === "function"))
      ?.id ??
    table.columns[1]?.id ??
    "";
  return table.rows
    .map((r, i) => ({
      name:
        (calc.get(cellKey(r.id, labelCol))?.display ?? r.cells[labelCol] ?? "").trim() ||
        `Row ${i + 1}`,
      value: calc.get(cellKey(r.id, valueCol))?.value ?? null,
      empty: !(r.cells[labelCol] ?? "").trim() && !(r.cells[valueCol] ?? "").trim(),
    }))
    .filter(
      (d) =>
        !d.empty &&
        d.value !== null &&
        (!["pie", "donut", "radial"].includes(chart.kind) || d.value > 0),
    )
    .map((d) => ({ name: d.name, value: d.value as number }));
};
