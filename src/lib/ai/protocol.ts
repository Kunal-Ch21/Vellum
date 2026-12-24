import { PRIORITIES, STATUSES, type NotePatch } from "./notes";
import { replaceInBlock, type Replacement } from "./replace";
/** vellum-ai/2: everything a model (or a pasted reply) returns is untrusted until it passes this file. */
import { makeChecklist, makeDiagram, parseDiagram, arrangeDiagram } from "@/lib/structured";
import { makeColumn, makeGraphVariable, makeRow, makeSeries, uid } from "@/lib/blocks";
import { CODE_LANGUAGES } from "@/lib/markdown";
import { parse as parseMath } from "@/lib/mathexpr";
import type { Block, BoardEdge, ChartKind, GraphBlock, Task } from "@/types/board";
import {
  STRUCTURES,
  type DiagramBlock,
  type FlowShape,
  type StructureKind,
} from "@/types/structured";

export type BlockSpec =
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "code"; language: string; code: string }
  | {
      type: "checklist";
      title: string;
      mode?: "multiple" | "single";
      items: (string | { text: string; checked?: boolean })[];
    }
  | { type: "table"; name: string; columns: string[]; rows: string[][] }
  | {
      type: "chart";
      kind: ChartKind;
      title: string;
      table?: string;
      label?: string;
      value?: string;
    }
  | { type: "graph"; block: GraphBlock }
  | { type: "diagram"; block: DiagramBlock }
  | { type: "copy"; id: string }
  /** Pictures to find online. \`images\` is filled in by Vellum once downloaded, never by the model. */
  | {
      type: "image";
      search?: string;
      count?: number;
      urls?: string[];
      caption?: string;
      images?: { src: string; caption: string }[];
    };

export interface Place {
  after?: string;
  before?: string;
  position?: "start" | "end";
}
export type Quick =
  | { do: "append"; text?: string; items?: string[]; rows?: string[][] }
  | { do: "remove_items"; match: string[] }
  | { do: "check"; items: string[] | "all"; checked: boolean }
  | { do: "sort"; by?: string; desc?: boolean };
export const SIDES = ["left", "right", "top", "bottom", "center"] as const;
export interface Spot {
  side?: (typeof SIDES)[number];
  /** Next to another note. */
  near?: { where: "left" | "right" | "top" | "bottom"; of: string };
}
export const LAYOUTS = ["tree", "horizontal", "radial", "grid", "columns"] as const;
export type Layout = (typeof LAYOUTS)[number];

export type Operation =
  | ({ op: "add"; note?: string; blocks: BlockSpec[] } & Place)
  | { op: "update"; id: string; blocks: BlockSpec[] }
  | { op: "delete"; id: string }
  | ({ op: "replace"; note?: string; from?: string; to?: string } & Replacement)
  | ({ op: "move"; id: string; note?: string } & Place)
  /** Small changes to one block, so the model never has to rewrite it. */
  | ({ op: "quick"; id: string } & Quick)
  /** Title, status, priority, due date and tags. */
  | ({ op: "note"; notes: string[] } & NotePatch)
  | { op: "delete_note"; notes: string[] }
  /** Colours of a tag everywhere it is used. No colour means "pick a different one". */
  | { op: "tag_color"; all?: boolean; tags: { name: string; color?: string; textColor?: string }[] }
  /** Removes tags from the whole app. */
  | { op: "tag_delete"; all?: boolean; tags: string[] }
  | { op: "folder"; notes: string[]; folder: string }
  | { op: "folder_rename"; from: string; to: string }
  | { op: "folder_delete"; folder: string }
  | { op: "size"; notes: string[]; size: "small" | "medium" | "large" }
  | { op: "theme"; mode: string }
  | ({ op: "place"; notes: string[] } & Spot)
  | { op: "new_note"; title: string; blocks: BlockSpec[] }
  | { op: "connect"; from: string; to: string }
  | { op: "disconnect"; from: string; to: string }
  | { op: "arrange"; layout: Layout; groups?: string[][] };

export type AiParsed =
  | { ok: true; message: string; operations: Operation[]; need: string[]; title?: string }
  | { ok: false; reason: string };

export interface AiReply {
  text: string;
  /** True when the provider stopped before finishing the reply. */
  truncated: boolean;
}

const MAX_OPERATIONS = 100;
const MAX_TEXT = 20000;
/** Images and active HTML are refused so a reply can never make Vellum fetch or run anything. */
const UNSAFE =
  /!\[|<\/?(img|script|iframe|style|svg|object|embed|link|meta|video|audio)\b|javascript:|data:\w+\//i;
const CHART_KINDS = [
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
];

class Refused extends Error {}
type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const arr = (v: unknown, max: number, what: string): unknown[] => {
  if (!Array.isArray(v) || v.length > max) throw new Refused(`The reply has an invalid ${what}.`);
  return v;
};

function str(value: unknown, max = MAX_TEXT, safe = true): string {
  if (typeof value === "number" || typeof value === "boolean") value = String(value);
  if (typeof value !== "string") throw new Refused("The reply is missing some text.");
  if (value.length > max) throw new Refused("The reply has text that is too long.");
  if (safe && UNSAFE.test(value)) throw new Refused("The reply contains an image or HTML.");
  return value;
}
const filled = (value: unknown, max?: number, safe?: boolean) => {
  const text = str(value, max, safe);
  if (!text.trim()) throw new Refused("The reply has empty text.");
  return text;
};
/** A leading "=" would turn AI text into a live table formula. */
const cell = (v: unknown) => str(v ?? "", 2000).replace(/^\s*=+/, "");

function language(value: unknown): string {
  const raw = String(value ?? "text").toLowerCase();
  const alias: Record<string, string> = {
    javascript: "js",
    typescript: "ts",
    python: "py",
    "c++": "cpp",
    "c#": "cs",
    shell: "bash",
    sh: "bash",
  };
  const id = alias[raw] ?? raw;
  return CODE_LANGUAGES.some((l) => l.value === id) ? id : "text";
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

/** Models often put code fences or Markdown tables inside text; turn them into real blocks. */
export function splitText(text: string): BlockSpec[] {
  const out: BlockSpec[] = [];
  const lines = text.split("\n");
  let prose: string[] = [];
  const flush = () => {
    const body = prose.join("\n").trim();
    if (body) out.push({ type: "text", text: body });
    prose = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const fence = /^\s*```\s*([\w+#-]*)\s*$/.exec(lines[i]!);
    if (fence) {
      const code: string[] = [];
      while (++i < lines.length && !/^\s*```\s*$/.test(lines[i]!)) code.push(lines[i]!);
      flush();
      out.push({ type: "code", language: language(fence[1] || "text"), code: code.join("\n") });
    } else if (
      lines[i]!.includes("|") &&
      /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1] ?? "")
    ) {
      const columns = cells(lines[i]!);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i]!.includes("|"); i++) rows.push(cells(lines[i]!));
      i--;
      flush();
      out.push({ type: "table", name: "Table", columns, rows });
    } else prose.push(lines[i]!);
  }
  flush();
  return out;
}

const SHAPES: Record<string, FlowShape> = {
  start: "start",
  end: "end",
  stop: "end",
  process: "process",
  decision: "decision",
  condition: "decision",
  input: "input",
  output: "input",
  note: "note",
};

/** An algorithm block: numbered steps, laid out top to bottom, wrapping into columns. */
export function flowchart(title: string, steps: unknown[], links?: unknown[]): DiagramBlock {
  if (!steps.length || steps.length > 60)
    throw new Refused("An algorithm block needs 1 to 60 steps.");
  const parsed = steps.map((s, i) => ({
    label: filled(isObj(s) ? (s["label"] ?? s["text"]) : s, 200),
    shape:
      SHAPES[String(isObj(s) ? (s["shape"] ?? s["type"] ?? "") : "").toLowerCase()] ??
      (i === 0 && /^start|^begin/i.test(String(s))
        ? "start"
        : /^(end|stop)\b/i.test(String(isObj(s) ? s["label"] : s))
          ? "end"
          : /^(if|is|while|repeat|check)\b|\?$/i.test(String(isObj(s) ? s["label"] : s))
            ? "decision"
            : "process"),
  }));
  const step = (v: unknown) => {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > parsed.length)
      throw new Refused("An algorithm link points to a missing step.");
    return n - 1;
  };
  const pairs = links?.length
    ? arr(links, 120, "algorithm link").map((l) => {
        const o = isObj(l) ? l : {};
        return { from: step(o["from"]), to: step(o["to"]), label: str(o["label"] ?? "", 40) };
      })
    : parsed.slice(1).map((_, i) => ({ from: i, to: i + 1, label: "" }));
  const PER = 8,
    columns = Math.ceil(parsed.length / PER),
    width = Math.min(1200, Math.max(640, columns * 190 + 60)),
    height = Math.min(800, Math.max(240, Math.min(PER, parsed.length) * 92 + 40));
  const nodes = parsed.map((p, i) => ({
    id: `s${i + 1}`,
    label: p.label,
    shape: p.shape,
    parentId: null,
    x: columns === 1 ? width / 2 : 100 + Math.floor(i / PER) * ((width - 200) / (columns - 1)),
    y: 50 + (i % PER) * 92,
  }));
  const edges = pairs.map((e, i) => ({
    id: `e${i + 1}`,
    from: `s${e.from + 1}`,
    to: `s${e.to + 1}`,
    label: e.label,
  }));
  const base = makeDiagram("algorithm");
  return parseDiagram({ ...base, title, nodes, edges, width, height }, base.id);
}

function structure(value: Obj): DiagramBlock {
  const asked = String(value["kind"] ?? "")
    .toLowerCase()
    .replace(/[ _]/g, "-");
  // Names models like to use for the same structures.
  const binary = /^(binary(-search)?-tree|bst)$/.test(asked);
  const kind = (
    binary
      ? "tree"
      : ({ linkedlist: "linked-list", hashtable: "hash-table", "2d-array": "matrix" }[asked] ??
        asked)
  ) as StructureKind;
  if (!STRUCTURES.includes(kind))
    throw new Refused("The reply asked for an unknown data structure.");
  const base = makeDiagram(kind);
  if (binary) base.options = { ...base.options, variant: "binary" };
  const list = (key: string) => {
    if (key === "nodes" && kind === "tree" && !Array.isArray(value["nodes"])) return grown();
    return Array.isArray(value[key]) ? (value[key] as unknown[]) : [];
  };
  /** A tree given only as values: search-tree order for numbers, else level by level. */
  const grown = (): unknown[] => {
    const values = Array.isArray(value["values"]) ? value["values"].slice(0, 60).map(String) : [];
    const search = values.every((v) => v.trim() !== "" && Number.isFinite(Number(v)));
    return values.map((label, i) => {
      if (!i) return { label };
      if (!search) return { label, under: Math.floor((i - 1) / 2) + 1 };
      let at = 0;
      for (;;) {
        const left = Number(label) < Number(values[at]);
        const next = values.findIndex(
          (v, j) =>
            j > at && j < i && parentOf[j] === at && Number(v) < Number(values[at]) === left,
        );
        if (next < 0) break;
        at = next;
      }
      parentOf[i] = at;
      return { label, under: at + 1 };
    });
  };
  const parentOf: number[] = [];
  const names = list("nodes").map((n) => filled(isObj(n) ? (n["label"] ?? n["value"]) : n, 100));
  const node = (v: unknown) => {
    const byName = names.indexOf(String(v));
    const i = byName >= 0 ? byName : Number(v) - 1;
    if (!Number.isInteger(i) || !names[i])
      throw new Refused("A connection points to a missing node.");
    return `n${i + 1}`;
  };
  const nodes = list("nodes").map((n, i) => {
    const parent = isObj(n) ? (n["parent"] ?? n["parentId"]) : null;
    return {
      id: `n${i + 1}`,
      label: names[i],
      // `under` is a position worked out above, never a label.
      parentId:
        isObj(n) && typeof n["under"] === "number"
          ? `n${n["under"]}`
          : parent === null || parent === undefined || parent === ""
            ? null
            : node(parent),
    };
  });
  const edges = list("edges").map((e, i) => {
    const o = isObj(e) ? e : {};
    return {
      id: `e${i + 1}`,
      from: node(o["from"]),
      to: node(o["to"]),
      label: str(o["label"] ?? "", 40),
    };
  });
  const raw = {
    ...base,
    title: str(value["title"] ?? base.title, 200),
    values: list("values").map((v) => str(v, 200)),
    matrix: list("matrix").map((r) => arr(r, 20, "matrix").map((v) => str(v, 200))),
    entries: list("entries").map((e, i) => {
      const o = isObj(e) ? e : {};
      return { id: `h${i + 1}`, key: str(o["key"], 100), value: str(o["value"] ?? "", 200) };
    }),
    nodes,
    edges,
    options: {
      ...base.options,
      ...(isObj(value["options"]) ? value["options"] : {}),
      ...(kind === "queue" ? { queueFront: 0, queueRear: list("values").length - 1 } : {}),
    },
    height: kind === "tree" || kind === "graph" ? 460 : base.height,
  };
  return arrangeDiagram(parseDiagram(raw, base.id));
}

function graph(value: Obj): GraphBlock {
  const source = value["functions"] ?? value["series"] ?? value["function"];
  const list = arr(Array.isArray(source) ? source : [source], 8, "graph");
  const functions = list.map((f) => {
    const expr = filled(isObj(f) ? f["expr"] : f, 200)
      .replace(/^\s*(y|f\(x\))\s*=/i, "")
      .trim();
    try {
      parseMath(expr);
    } catch {
      throw new Refused(`The graph function "${expr}" could not be read.`);
    }
    return expr;
  });
  if (!functions.length) throw new Refused("A graph needs at least one function.");
  const range = (v: unknown, lo: number, hi: number): [number, number] => {
    const a = Number(Array.isArray(v) ? v[0] : NaN),
      b = Number(Array.isArray(v) ? v[1] : NaN);
    return Number.isFinite(a) && Number.isFinite(b) && a < b ? [a, b] : [lo, hi];
  };
  const [xMin, xMax] = range(value["x"], -10, 10),
    [yMin, yMax] = range(value["y"], -6, 6);
  return {
    id: uid("g"),
    type: "graph",
    title: str(value["title"] ?? "Graph", 200),
    series: functions.map(makeSeries),
    variables: (Array.isArray(value["variables"]) ? value["variables"] : [])
      .slice(0, 8)
      .map((v) => makeGraphVariable(filled(isObj(v) ? v["name"] : v, 20))),
    xMin,
    xMax,
    yMin,
    yMax,
    showGrid: true,
  };
}

function table(value: Obj): BlockSpec {
  const columns = arr(value["columns"], 20, "table");
  const rows = arr(value["rows"] ?? [], 300, "table");
  if (!columns.length) throw new Refused("The reply has an invalid table.");
  const names = columns.map((c) => str(isObj(c) ? c["name"] : c, 200));
  return {
    type: "table",
    name: str(value["name"] ?? value["title"] ?? "Table", 200),
    columns: names,
    rows: rows.map((r) => {
      const list = Array.isArray(r) ? r : isObj(r) ? names.map((n) => r[n] ?? "") : null;
      if (!list) throw new Refused("The reply has an invalid table row.");
      return names.map((_, i) => cell(list[i]));
    }),
  };
}

const blockRef = (v: unknown): string => {
  const m = /^\s*(?:n(\d+)[.:])?b(\d+)\s*$/i.exec(String(v ?? ""));
  if (!m) throw new Refused(`"${String(v).slice(0, 30)}" is not a block id.`);
  return `n${Number(m[1] ?? 1)}.b${Number(m[2])}`;
};
const noteRef = (v: unknown): string => {
  const m = /^\s*n?(\d+)\s*$/i.exec(String(v ?? ""));
  if (!m) throw new Refused(`"${String(v).slice(0, 30)}" is not a note id.`);
  return `n${Number(m[1])}`;
};

function specs(value: unknown): BlockSpec[] {
  if (!isObj(value)) throw new Refused("The reply has a block with the wrong shape.");
  const type = String(value["type"] ?? "")
    .toLowerCase()
    .replace(/[ -]/g, "_");
  if (type === "image" || type === "images") {
    const search = str(value["search"] ?? value["query"] ?? "", 150).trim();
    const urls = (Array.isArray(value["urls"]) ? value["urls"] : [value["url"]])
      .filter(
        (u): u is string => typeof u === "string" && /^https:\/\/\S+$/.test(u) && u.length < 2000,
      )
      .slice(0, 6);
    if (!search && !urls.length)
      throw new Refused("An image block needs search words or an https address.");
    return [
      {
        type: "image",
        ...(search ? { search } : {}),
        ...(urls.length ? { urls } : {}),
        count: Math.min(6, Math.max(1, Math.round(Number(value["count"])) || 1)),
        ...(value["caption"] ? { caption: str(value["caption"], 200) } : {}),
      },
    ];
  }
  if (type === "heading") return [{ type, text: filled(value["text"], 500) }];
  if (type === "text") {
    const text = filled(value["text"] ?? value["content"], MAX_TEXT, false);
    // Tables found inside text get the same checks as tables sent as blocks.
    return splitText(text).flatMap((p) => {
      if (p.type === "table") return [table(p as unknown as Obj)];
      if (p.type === "text") str(p.text);
      return [p];
    });
  }
  if (type === "code")
    return [
      {
        type,
        language: language(value["language"]),
        code: filled(value["code"] ?? value["text"], MAX_TEXT, false).replace(
          /^```[\w+#-]*\n|\n?```$/g,
          "",
        ),
      },
    ];
  if (type === "checklist") {
    const items = arr(value["items"], 200, "checklist");
    if (!items.length) throw new Refused("The reply has an empty checklist.");
    return [
      {
        type,
        title: str(value["title"] ?? "Checklist", 200),
        ...(value["mode"] === "single" ? { mode: "single" as const } : {}),
        items: items.map((i) =>
          isObj(i)
            ? { text: filled(i["text"], 1000), checked: i["checked"] === true }
            : filled(i, 1000),
        ),
      },
    ];
  }
  if (type === "table") return [table(value)];
  if (type === "chart") {
    const kind = String(value["kind"] ?? "bar").toLowerCase();
    const inline = Array.isArray(value["columns"]) ? [table(value)] : [];
    const opt = (key: string) =>
      value[key] === undefined || value[key] === null ? {} : { [key]: str(value[key], 200) };
    return [
      ...inline,
      {
        type,
        kind: (CHART_KINDS.includes(kind) ? kind : "bar") as ChartKind,
        title: str(value["title"] ?? "Chart", 200),
        // Data sent with the chart is its table, even when the note has an earlier one.
        ...(inline.length ? { table: (inline[0] as { name: string }).name } : opt("table")),
        ...opt("label"),
        ...opt("value"),
      },
    ];
  }
  try {
    if (type === "graph") return [{ type, block: graph(value) }];
    if (type === "algorithm" || type === "flowchart") {
      const steps = arr(value["steps"] ?? value["nodes"], 60, "algorithm");
      return [
        {
          type: "diagram",
          block: flowchart(
            str(value["title"] ?? "Algorithm", 200),
            steps,
            (value["links"] ?? value["edges"]) as unknown[] | undefined,
          ),
        },
      ];
    }
    if (type === "structure" || type === "data_structure")
      return [{ type: "diagram", block: structure(value) }];
    if ((STRUCTURES as readonly string[]).includes(type.replace("_", "-")))
      return [{ type: "diagram", block: structure({ ...value, kind: type }) }];
  } catch (error) {
    if (error instanceof Refused) throw error;
    throw new Refused(error instanceof Error ? error.message : "The reply has an invalid diagram.");
  }
  if (type === "copy") return [{ type, id: blockRef(value["id"]) }];
  throw new Refused(`The reply asked for a "${type}" block, which AI cannot create.`);
}

/** "note":"n2", "notes":["n1","n3"] or "all". */
function noteList(value: Obj): string[] {
  const raw = value["notes"] ?? value["note"] ?? "n1";
  if (raw === "all") return ["all"];
  return (Array.isArray(raw) ? raw : [raw]).slice(0, 300).map(noteRef);
}

function operation(value: unknown): Operation[] {
  if (!isObj(value)) throw new Refused("The reply has the wrong shape.");
  const op = String(value["op"] ?? "")
    .toLowerCase()
    .replace(/_block$/, "");
  const block = value["block"] ?? value["blocks"];
  const blocks = () => (Array.isArray(block) ? block : [block]).flatMap(specs);
  if (op === "replace") {
    const find = String(value["find"] ?? "");
    const next = String(value["with"] ?? value["replace"] ?? "");
    if (!find || find.length > 2000 || next.length > 20_000)
      throw new Refused("A replacement needs the text to find.");
    if (/!\[|<\/?(img|script|iframe|svg|object|embed)\b/i.test(next))
      throw new Refused("AI cannot add images or HTML.");
    return [
      {
        op,
        find,
        with: next,
        ...(value["note"] ? { note: String(value["note"]) } : {}),
        ...(value["from"] ? { from: blockRef(value["from"]) } : {}),
        ...(value["to"] ? { to: blockRef(value["to"]) } : {}),
        ...(value["matchCase"] === true ? { matchCase: true } : {}),
        ...(value["wholeWord"] === true ? { wholeWord: true } : {}),
      },
    ];
  }
  const place = (): Place => ({
    ...(value["after"] ? { after: blockRef(value["after"]) } : {}),
    ...(value["before"] ? { before: blockRef(value["before"]) } : {}),
    ...(value["position"] === "start" || value["position"] === "top"
      ? { position: "start" as const }
      : value["position"] === "end" || value["position"] === "bottom"
        ? { position: "end" as const }
        : {}),
  });
  const note = () => (value["note"] ? { note: noteRef(value["note"]) } : {});
  if (op === "note" || op === "set_note" || op === "rename_note") {
    const patch: NotePatch = {};
    const word = (v: unknown) => String(v).toLowerCase().replace(/[ _-]/g, "");
    if (value["title"] !== undefined) patch.title = str(value["title"], 200);
    if (value["status"] !== undefined) {
      const status = word(value["status"]);
      if (!(STATUSES as readonly string[]).includes(status))
        throw new Refused("Status can be todo, inprogress or done.");
      patch.status = status as NonNullable<NotePatch["status"]>;
    }
    const priority = value["priority"] ?? value["difficulty"];
    if (priority !== undefined) {
      const named =
        ({ easy: "low", normal: "medium", hard: "high" } as Record<string, string>)[
          word(priority)
        ] ?? word(priority);
      if (!(PRIORITIES as readonly string[]).includes(named))
        throw new Refused("Priority can be low, medium or high.");
      patch.priority = named as NonNullable<NotePatch["priority"]>;
    }
    if (value["due"] !== undefined) {
      const due = String(value["due"] ?? "");
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due))
        throw new Refused("A due date must look like 2027-01-31.");
      patch.due = due;
    }
    for (const key of ["tags", "addTags", "removeTags"] as const)
      if (value[key] !== undefined)
        patch[key] = (Array.isArray(value[key]) ? (value[key] as unknown[]) : [value[key]])
          .map((t) => str(t, 40).replace(/^#/, "").trim())
          .filter(Boolean)
          .slice(0, 20);
    if (!Object.keys(patch).length) throw new Refused("A note change has nothing to change.");
    return [{ op: "note", notes: noteList(value), ...patch }];
  }
  if (op === "delete_note" || op === "trash_note" || op === "delete_notes") {
    const notes = noteList(value);
    if (notes.includes("all")) throw new Refused("AI cannot delete every note at once.");
    return [{ op: "delete_note", notes }];
  }
  if (op === "place" || op === "move_note" || op === "move_notes") {
    const side = String(value["side"] ?? value["to"] ?? "").toLowerCase();
    const near = (["left", "right", "top", "bottom"] as const).flatMap((where) => {
      const of =
        value[{ left: "left_of", right: "right_of", top: "above", bottom: "below" }[where]];
      return of ? [{ where, of: noteRef(of) }] : [];
    })[0];
    if (!near && !(SIDES as readonly string[]).includes(side))
      throw new Refused("A move needs a side or a note to sit next to.");
    return [
      {
        op: "place",
        notes: noteList(value),
        ...(near ? { near } : { side: side as NonNullable<Spot["side"]> }),
      },
    ];
  }
  if (op === "tag_color" || op === "tag_colour" || op === "color_tags" || op === "recolor_tags") {
    const raw = value["tags"] ?? value["tag"] ?? value["name"] ?? "all";
    const one = typeof value["color"] === "string" ? str(value["color"], 30) : undefined;
    if (raw === "all") return [{ op: "tag_color", all: true, tags: [] }];
    const tags = (Array.isArray(raw) ? raw : [raw]).slice(0, 100).map((t) => {
      const item: Obj = typeof t === "object" && t ? (t as Obj) : ({ name: t } as Obj);
      const color = typeof item["color"] === "string" ? str(item["color"], 30) : one;
      return {
        name: str(item["name"] ?? item["tag"], 40).replace(/^#/, ""),
        ...(color ? { color } : {}),
      };
    });
    return [{ op: "tag_color", tags: tags.filter((t) => t.name) }];
  }
  if (op === "tag_delete" || op === "delete_tag" || op === "delete_tags") {
    const raw = value["tags"] ?? value["tag"] ?? value["name"];
    if (raw === "all") return [{ op: "tag_delete", all: true, tags: [] }];
    const tags = (Array.isArray(raw) ? raw : [raw])
      .map((t) => str(t, 40).replace(/^#/, ""))
      .filter(Boolean);
    if (!tags.length) throw new Refused("Which tag should be deleted?");
    return [{ op: "tag_delete", tags }];
  }
  if (op === "folder" || op === "move_to_folder")
    return [
      {
        op: "folder",
        notes: value["notes"] === undefined && value["note"] === undefined ? [] : noteList(value),
        folder: str(value["folder"] ?? value["name"] ?? "", 100).trim(),
      },
    ];
  if (op === "folder_rename" || op === "rename_folder")
    return [
      {
        op: "folder_rename",
        from: str(value["from"], 100).trim(),
        to: str(value["to"], 100).trim(),
      },
    ];
  if (op === "folder_delete" || op === "delete_folder")
    return [{ op: "folder_delete", folder: str(value["folder"] ?? value["name"], 100).trim() }];
  if (op === "size" || op === "resize") {
    const size = String(value["size"]).toLowerCase();
    if (size !== "small" && size !== "medium" && size !== "large")
      throw new Refused("A card size can be small, medium or large.");
    return [{ op: "size", notes: noteList(value), size }];
  }
  if (op === "theme")
    return [{ op: "theme", mode: str(value["mode"] ?? value["theme"], 30).toLowerCase() }];
  const strings = (v: unknown, most = 200) =>
    (Array.isArray(v) ? v : v === undefined ? [] : [v]).slice(0, most).map((x) => str(x, 2000));
  if (op === "append")
    return [
      {
        op: "quick",
        do: "append",
        id: blockRef(value["id"]),
        ...(value["text"] !== undefined ? { text: str(value["text"], 20_000, false) } : {}),
        ...(value["items"] !== undefined || value["values"] !== undefined
          ? { items: strings(value["items"] ?? value["values"]) }
          : {}),
        ...(Array.isArray(value["rows"])
          ? { rows: value["rows"].slice(0, 200).map((r) => strings(r, 30)) }
          : {}),
      },
    ];
  if (op === "remove_items" || op === "remove_rows")
    return [
      {
        op: "quick",
        do: "remove_items",
        id: blockRef(value["id"]),
        match: strings(value["match"] ?? value["items"] ?? value["rows"]),
      },
    ];
  if (op === "check" || op === "uncheck")
    return [
      {
        op: "quick",
        do: "check",
        id: blockRef(value["id"]),
        items:
          value["items"] === undefined || value["items"] === "all"
            ? "all"
            : strings(value["items"]),
        checked: op === "check" && value["checked"] !== false,
      },
    ];
  if (op === "sort")
    return [
      {
        op: "quick",
        do: "sort",
        id: blockRef(value["id"]),
        ...(value["by"] ? { by: str(value["by"], 200) } : {}),
        ...(/^desc/i.test(String(value["order"] ?? "")) ? { desc: true } : {}),
      },
    ];
  if (op === "delete" && Array.isArray(value["ids"]))
    return value["ids"].slice(0, 100).map((id): Operation => ({ op: "delete", id: blockRef(id) }));
  if (op === "add") return [{ op, ...note(), ...place(), blocks: blocks() }];
  if (op === "update" || op === "replace")
    return [{ op: "update", id: blockRef(value["id"]), blocks: blocks() }];
  if (op === "delete") return [{ op, id: blockRef(value["id"]) }];
  if (op === "move") {
    const ids = Array.isArray(value["ids"]) ? value["ids"] : [value["id"]];
    const first = blockRef(ids[0]);
    return [
      { op, id: first, ...note(), ...place() },
      ...ids
        .slice(1)
        .map((id, i): Operation => ({ op: "move", id: blockRef(id), after: blockRef(ids[i]) })),
    ];
  }
  if (op === "new_note" || op === "create_note")
    return [{ op: "new_note", title: str(value["title"] ?? "AI note", 200), blocks: blocks() }];
  if (op === "connect" || op === "disconnect")
    return [{ op, from: noteRef(value["from"]), to: noteRef(value["to"]) }];
  if (op === "arrange" || op === "organize") {
    const layout = String(value["layout"] ?? (value["groups"] ? "columns" : "tree")).toLowerCase();
    const groups = value["groups"]
      ? arr(value["groups"], 50, "group").map((g) =>
          arr(isObj(g) ? g["notes"] : g, 300, "group").map(noteRef),
        )
      : undefined;
    return [
      {
        op: "arrange",
        layout: (LAYOUTS as readonly string[]).includes(layout) ? (layout as Layout) : "tree",
        ...(groups ? { groups } : {}),
      },
    ];
  }
  throw new Refused("The reply asked for an unknown command.");
}

/** Takes the JSON object out of a reply, even with a code fence or a sentence around it. */
function extract(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{"),
      end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start)
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        /* reported below */
      }
  }
  throw new Refused("The reply was not in the expected format.");
}

export function parseReply(reply: AiReply): AiParsed {
  if (reply.truncated)
    return { ok: false, reason: "The reply was cut off. Ask for a smaller part at a time." };
  try {
    let root = extract(reply.text);
    // A bare command or list of commands is accepted too.
    if (Array.isArray(root)) root = { operations: root };
    if (isObj(root) && typeof root["op"] === "string") root = { operations: [root] };
    if (!isObj(root)) throw new Refused("The reply has the wrong shape.");
    // Extra fields are ignored; only the ones read here can have any effect.
    const need = Array.isArray(root["need"]) ? root["need"].slice(0, 100).map(blockRef) : [];
    const list = root["operations"] ?? [];
    if (!Array.isArray(list) || list.length > MAX_OPERATIONS)
      throw new Refused("The reply has too many changes.");
    const operations = list.flatMap(operation);
    const raw = root["message"] ?? root["summary"] ?? root["reply"] ?? "";
    const message = str(raw, 12000, false);
    if (!need.length && !operations.length && !message.trim())
      throw new Refused("The reply was empty.");
    const title =
      typeof root["title"] === "string"
        ? root["title"].replace(/\s+/g, " ").trim().slice(0, 60)
        : "";
    return { ok: true, message, operations, need, ...(title ? { title } : {}) };
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.message };
    throw error;
  }
}

/** Short ids ("n1", "n1.b2") shown to the model, mapped to real ids. */
export function refs(notes: Task[]): Record<string, string> {
  return Object.fromEntries(
    notes.flatMap((t, n) => [
      [`n${n + 1}`, t.id],
      ...t.blocks.map((b, i) => [`n${n + 1}.b${i + 1}`, b.id]),
    ]),
  );
}

export interface Changes {
  edits: { id: string; blocks: Block[] }[];
  creates: { title: string; blocks: Block[] }[];
  connect: { source: string; target: string }[];
  disconnect: string[];
  arrange?: { layout: Layout; groups?: string[][] };
  /** Title, status, priority, due date and tags, per note. */
  meta?: { id: string; patch: NotePatch }[];
  /** Notes to move to Trash. */
  trash?: string[];
  places?: ({ ids: string[] } & Spot)[];
  tagStyles?: { name: string; color: string; textColor: string }[];
  tagDelete?: string[];
  folders?: { ids: string[]; folder: string }[];
  folderRenames?: { from: string; to: string }[];
  folderDeletes?: string[];
  sizes?: { id: string; width: number; height: number }[];
  theme?: string;
}
export interface Did {
  note: string;
  block: string;
  what: string;
}
export type Applied = { ok: true; changes: Changes; did: Did[] } | { ok: false; reason: string };

export const blockTitle = (b: Block): string => {
  if (b.type === "text" || b.type === "heading") return `${b.type} "${b.text.slice(0, 40)}"`;
  if (b.type === "code")
    return `${b.language} code "${b.code.trim().split("\n")[0]!.slice(0, 40)}"`;
  if (b.type === "table") return `table "${b.name}"`;
  if (b.type === "image") return "images";
  return `${b.type} "${b.title}"`;
};

const numeric = (rows: Record<string, string>[], id: string) =>
  rows.some((r) => r[id]?.trim()) &&
  rows.every((r) => !r[id]?.trim() || Number.isFinite(Number(r[id]!.replace(/[,%$₹ ]/g, ""))));

export function build(
  spec: BlockSpec,
  made: Block[],
  home: Block[],
  lookup: (ref: string) => Block,
  old?: Block,
): Block {
  const id = old?.id ?? uid();
  switch (spec.type) {
    case "heading":
    case "text":
      return { id, type: spec.type, text: spec.text };
    case "code":
      return { id, type: "code", language: spec.language, code: spec.code };
    case "image":
      return {
        id,
        type: "image",
        images: (spec.images ?? []).map((image) => ({ id: uid("i"), ...image })),
        layout: "grid",
        caption: spec.caption ?? "",
      };
    case "copy":
      return { ...structuredClone(lookup(spec.id)), id };
    case "graph":
      return { ...spec.block, id };
    case "diagram": {
      const same = old && old.type === spec.block.type && old.kind === spec.block.kind ? old : null;
      return {
        ...spec.block,
        id,
        ...(same?.appearance ? { appearance: same.appearance } : {}),
      };
    }
    case "checklist": {
      const before = old?.type === "checklist" ? old : null;
      const mode = spec.mode ?? before?.mode ?? "multiple";
      let chosen = false;
      return {
        ...(before ?? makeChecklist(id)),
        id,
        title: spec.title,
        mode,
        items: spec.items.map((item) => {
          const text = typeof item === "string" ? item : item.text;
          const same = before?.items.find((i) => i.text === text);
          let checked = typeof item === "string" ? !!same?.checked : !!item.checked;
          if (mode === "single" && checked) {
            checked = !chosen;
            chosen = true;
          }
          return { id: same?.id ?? uid("i"), text, checked };
        }),
      };
    }
    case "table": {
      // Keeping column ids keeps charts and column settings connected.
      const before = old?.type === "table" ? old : null;
      const columns = spec.columns.map(
        (name) => before?.columns.find((c) => c.name === name) ?? makeColumn(name),
      );
      return {
        id,
        type: "table",
        name: spec.name,
        variables: before?.variables ?? [],
        columns,
        rows: spec.rows.map((values) => {
          const row = makeRow(columns);
          columns.forEach((c, i) => (row.cells[c.id] = values[i] ?? ""));
          return row;
        }),
      };
    }
    case "chart": {
      const tables = [...made, ...home].filter((b) => b.type === "table");
      const wanted = spec.table?.toLowerCase();
      let source = wanted ? tables.find((t) => t.name.toLowerCase() === wanted) : undefined;
      if (!source && wanted && /(^|\.)b\d+$/.test(wanted)) {
        const found = lookup(wanted.includes(".") ? wanted : `n1.${wanted}`);
        source = found.type === "table" ? found : undefined;
      }
      source ??= made.find((b) => b.type === "table") ?? tables[0];
      if (!source || source.type !== "table")
        throw new Refused("A chart needs a table in the same note.");
      const rows = source.rows.map((r) => r.cells);
      const column = (name?: string) =>
        source!.type === "table"
          ? source!.columns.find((c) => c.name.toLowerCase() === name?.toLowerCase())
          : undefined;
      const value = column(spec.value) ?? source.columns.find((c) => numeric(rows, c.id));
      if (!value || !numeric(rows, value.id))
        throw new Refused("A chart needs a column of numbers in its table.");
      const label = column(spec.label) ?? source.columns.find((c) => c.id !== value.id) ?? value;
      return {
        id,
        type: "chart",
        kind: spec.kind,
        title: spec.title,
        tableId: source.id,
        labelColumnId: label.id,
        valueColumnId: value.id,
      };
    }
  }
}

/**
 * Turns commands into changes. `map` translates short ids; `editable` lists the blocks the model
 * saw in full (only those may be rewritten). Nothing is changed here.
 */
/** The blocks a replacement covers: a range, one note, or every note that was shared. */
export function replacementTargets(
  op: { note?: string; from?: string; to?: string },
  map: Record<string, string>,
  editable: string[],
): string[] {
  const refsOf = (note: string) =>
    Object.keys(map)
      .filter((ref) => ref.startsWith(`${note}.b`))
      .sort((a, b) => Number(a.split(".b")[1]) - Number(b.split(".b")[1]));
  if (op.from || op.to) {
    const note = (op.from ?? op.to)!.split(".")[0]!;
    if (op.to && op.from && op.to.split(".")[0] !== note)
      throw new Refused("A range must stay inside one note.");
    const list = refsOf(note);
    const at = (ref: string) => {
      const i = list.indexOf(ref);
      if (i < 0) throw new Refused(`The reply refers to a missing block (${ref}).`);
      return i;
    };
    const a = op.from ? at(op.from) : 0,
      b = op.to ? at(op.to) : list.length - 1;
    return list.slice(Math.min(a, b), Math.max(a, b) + 1);
  }
  if (op.note && op.note !== "all") return refsOf(op.note);
  const notes = new Set(editable.map((ref) => ref.split(".")[0]!));
  return (notes.size ? [...notes] : ["n1"]).flatMap(refsOf);
}

export function applyOperations(
  notes: Task[],
  edges: BoardEdge[],
  operations: Operation[],
  map: Record<string, string>,
  editable: string[],
): Applied {
  const byId = new Map(notes.map((t) => [t.id, t]));
  const working = new Map<string, Block[]>();
  const creates: Changes["creates"] = [];
  const connect: Changes["connect"] = [];
  const disconnect: string[] = [];
  let arrange: Changes["arrange"];
  const did: Did[] = [];
  const meta: NonNullable<Changes["meta"]> = [];
  const trash: string[] = [];
  const places: NonNullable<Changes["places"]> = [];
  const tagStyles: NonNullable<Changes["tagStyles"]> = [];
  const tagDelete: string[] = [];
  const folders: NonNullable<Changes["folders"]> = [];
  const folderRenames: NonNullable<Changes["folderRenames"]> = [];
  const folderDeletes: string[] = [];
  const sizes: NonNullable<Changes["sizes"]> = [];
  let theme = "";
  /** "all" means every note that was described to the model. */
  const many = (list: string[]) =>
    list.includes("all")
      ? Object.keys(map)
          .filter((ref) => !ref.includes("."))
          .map(noteId)
      : list.map(noteId);
  /** Where "after X" now ends, so several additions keep their order. */
  const tail = new Map<string, string>();

  const noteId = (ref: string) => {
    const id = map[ref];
    if (!id || !byId.has(id)) throw new Refused(`The reply refers to a missing note (${ref}).`);
    return id;
  };
  const list = (id: string) => {
    if (!working.has(id)) working.set(id, [...byId.get(id)!.blocks]);
    return working.get(id)!;
  };
  const real = (ref: string) => {
    const note = noteId(ref.split(".")[0]!);
    const block = map[ref];
    if (!block) throw new Refused(`The reply refers to a missing block (${ref}).`);
    return { note, block };
  };
  /** The block as it was before this reply. */
  const original = (ref: string) => {
    const { note, block } = real(ref);
    const found = byId.get(note)!.blocks.find((b) => b.id === block);
    if (!found) throw new Refused(`The reply refers to a missing block (${ref}).`);
    return found;
  };
  const insert = (target: string, place: Place, blocks: Block[]) => {
    const anchorRef = place.after ?? place.before;
    if (anchorRef) {
      const { note, block } = real(anchorRef);
      const items = list(note);
      const at = items.findIndex(
        (b) => b.id === (place.after ? (tail.get(block) ?? block) : block),
      );
      if (at < 0) throw new Refused(`The block ${anchorRef} is no longer there.`);
      items.splice(place.after ? at + 1 : at, 0, ...blocks);
      if (place.after) tail.set(block, blocks.at(-1)!.id);
      return note;
    }
    const items = list(target);
    if (place.position === "start") items.unshift(...blocks);
    else items.push(...blocks);
    return target;
  };
  const make = (specList: BlockSpec[], home: Block[], old?: Block) => {
    const made: Block[] = [];
    specList.forEach((s, i) =>
      made.push(build(s, made, home, original, i === 0 ? old : undefined)),
    );
    return made;
  };

  try {
    for (const op of operations) {
      if (op.op === "add") {
        const anchor = op.after ?? op.before;
        const target = anchor ? real(anchor).note : noteId(op.note ?? "n1");
        const made = make(op.blocks, list(target));
        insert(target, op, made);
        made.forEach((b) =>
          did.push({ note: target, block: b.id, what: `added ${blockTitle(b)}` }),
        );
      } else if (op.op === "new_note") {
        creates.push({ title: op.title, blocks: make(op.blocks, []) });
      } else if (op.op === "connect" || op.op === "disconnect") {
        const source = noteId(op.from),
          target = noteId(op.to);
        if (op.op === "connect") {
          if (source !== target) connect.push({ source, target });
        } else
          disconnect.push(
            ...edges
              .filter(
                (e) =>
                  (e.source === source && e.target === target) ||
                  (e.source === target && e.target === source),
              )
              .map((e) => e.id),
          );
      } else if (op.op === "replace") {
        const hits = replacementTargets(op, map, editable);
        let total = 0;
        for (const ref of hits) {
          const { note, block } = real(ref);
          const items = list(note);
          const at = items.findIndex((b) => b.id === block);
          if (at < 0) continue;
          const result = replaceInBlock(items[at]!, op);
          if (!result.count) continue;
          total += result.count;
          items[at] = result.block;
          did.push({ note, block, what: `replaced “${op.find}” in ${blockTitle(result.block)}` });
        }
        if (!total) throw new Refused(`“${op.find}” was not found in that part.`);
      } else if (op.op === "note") {
        const { op: _, notes: list, ...patch } = op;
        const ids = many(list);
        if (patch.title !== undefined && (ids.length > 1 || !patch.title.trim()))
          throw new Refused("A title can be given to one note at a time.");
        for (const id of ids) meta.push({ id, patch });
      } else if (op.op === "delete_note") {
        trash.push(...many(op.notes));
      } else if (op.op === "place") {
        places.push({
          ids: many(op.notes),
          ...(op.side ? { side: op.side } : {}),
          ...(op.near ? { near: { where: op.near.where, of: noteId(op.near.of) } } : {}),
        });
      } else if (op.op === "tag_color") {
        // Colours are filled in when the reply arrives.
        for (const t of op.tags)
          if (t.color && t.textColor)
            tagStyles.push({ name: t.name, color: t.color, textColor: t.textColor });
      } else if (op.op === "tag_delete") {
        tagDelete.push(...op.tags);
      } else if (op.op === "folder") {
        folders.push({
          ids: many(op.notes),
          folder: /^unfiled$/i.test(op.folder) ? "" : op.folder,
        });
      } else if (op.op === "folder_rename") {
        if (op.from && op.to) folderRenames.push({ from: op.from, to: op.to });
      } else if (op.op === "folder_delete") {
        folderDeletes.push(op.folder);
      } else if (op.op === "size") {
        const [width, height] = { small: [230, 180], medium: [288, 240], large: [420, 360] }[
          op.size
        ] as [number, number];
        for (const id of many(op.notes)) sizes.push({ id, width, height });
      } else if (op.op === "theme") {
        theme = op.mode;
      } else if (op.op === "arrange") {
        arrange = {
          layout: op.layout,
          ...(op.groups ? { groups: op.groups.map((g) => g.map(noteId)) } : {}),
        };
      } else {
        const { note, block } = real(op.id);
        const items = list(note);
        const at = items.findIndex((b) => b.id === block);
        if (at < 0) throw new Refused(`The block ${op.id} was already changed by this reply.`);
        if (op.op === "quick") {
          const next = quick(items[at]!, op);
          if (typeof next === "string") throw new Refused(next);
          items[at] = next;
          did.push({ note, block, what: `${op.do.replace("_", " ")} in ${blockTitle(next)}` });
        } else if (op.op === "delete") {
          did.push({ note, block, what: `deleted ${blockTitle(items[at]!)}` });
          items.splice(at, 1);
        } else if (op.op === "update") {
          if (!editable.includes(op.id))
            throw new Refused(`Block ${op.id} was not fully shared, so it cannot be rewritten.`);
          if (items[at]!.type === "image") throw new Refused("AI cannot rewrite image blocks.");
          const made = make(op.blocks, items, items[at]);
          items.splice(at, 1, ...made);
          tail.set(block, made.at(-1)!.id);
          made.forEach((b) => did.push({ note, block: b.id, what: `edited ${blockTitle(b)}` }));
        } else {
          if (op.after === op.id || op.before === op.id) continue;
          const moved = items.splice(at, 1);
          const anchor = op.after ?? op.before;
          const target = anchor ? real(anchor).note : op.note ? noteId(op.note) : note;
          insert(target, op, moved);
          did.push({ note: target, block, what: `moved ${blockTitle(moved[0]!)}` });
        }
      }
    }
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.message };
    throw error;
  }
  return {
    ok: true,
    changes: {
      edits: [...working].map(([id, blocks]) => ({ id, blocks })),
      creates,
      connect,
      disconnect,
      ...(arrange ? { arrange } : {}),
      ...(meta.length ? { meta } : {}),
      ...(trash.length ? { trash: [...new Set(trash)] } : {}),
      ...(places.length ? { places } : {}),
      ...(tagStyles.length ? { tagStyles } : {}),
      ...(tagDelete.length ? { tagDelete } : {}),
      ...(folders.length ? { folders } : {}),
      ...(folderRenames.length ? { folderRenames } : {}),
      ...(folderDeletes.length ? { folderDeletes } : {}),
      ...(sizes.length ? { sizes } : {}),
      ...(theme ? { theme } : {}),
    },
    did,
  };
}

/** Applies a small command to a block, or says why it cannot. */
export function quick(block: Block, change: Quick): Block | string {
  const low = (v: string) => v.trim().toLowerCase();
  const order = (desc?: boolean) => (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }) * (desc ? -1 : 1);
  switch (change.do) {
    case "append":
      if (block.type === "text" || block.type === "heading")
        return change.text
          ? { ...block, text: `${block.text}${block.text ? "\n" : ""}${change.text}` }
          : "Nothing to add.";
      if (block.type === "code")
        return change.text
          ? { ...block, code: `${block.code}\n${change.text}` }
          : "Nothing to add.";
      if (block.type === "checklist" && change.items?.length)
        return {
          ...block,
          items: [
            ...block.items,
            ...change.items.map((text) => ({ id: uid("i"), text, checked: false })),
          ],
        };
      if (block.type === "table" && change.rows?.length)
        return {
          ...block,
          rows: [
            ...block.rows,
            ...change.rows.map((values) => {
              const row = makeRow(block.columns);
              block.columns.forEach((c, i) => (row.cells[c.id] = values[i] ?? ""));
              return row;
            }),
          ],
        };
      if (block.type === "structure" && block.values.length && change.items?.length)
        return { ...block, values: [...block.values, ...change.items] };
      return "That block cannot be added to like this.";
    case "remove_items": {
      const wanted = change.match.map(low).filter(Boolean);
      const hit = (text: string) => wanted.includes(low(text));
      if (block.type === "checklist") {
        const items = block.items.filter((i) => !hit(i.text));
        return items.length < block.items.length
          ? { ...block, items }
          : "Those items were not found.";
      }
      if (block.type === "table") {
        const rows = block.rows.filter((r) => !Object.values(r.cells).some(hit));
        return rows.length < block.rows.length ? { ...block, rows } : "Those rows were not found.";
      }
      return "Items can be removed from checklists and tables.";
    }
    case "check": {
      if (block.type !== "checklist") return "Only checklists can be ticked.";
      const wanted = change.items === "all" ? null : change.items.map(low);
      if (wanted && !block.items.some((i) => wanted.includes(low(i.text))))
        return "Those items were not found.";
      return {
        ...block,
        items: block.items.map((i) =>
          !wanted || wanted.includes(low(i.text)) ? { ...i, checked: change.checked } : i,
        ),
      };
    }
    case "sort": {
      const by = order(change.desc);
      if (block.type === "checklist")
        return { ...block, items: [...block.items].sort((a, b) => by(a.text, b.text)) };
      if (block.type === "table") {
        const column = change.by
          ? block.columns.find((c) => low(c.name) === low(change.by!))
          : block.columns[0];
        if (!column) return `There is no column called “${change.by}”.`;
        return {
          ...block,
          rows: [...block.rows].sort((a, b) =>
            by(a.cells[column.id] ?? "", b.cells[column.id] ?? ""),
          ),
        };
      }
      return "Only tables and checklists can be sorted.";
    }
  }
}

/** Changes whenever anything the model saw changes, so old replies cannot overwrite new work. */
export function fingerprint(task: Task): string {
  const text = JSON.stringify(task.blocks);
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0;
  return `${task.id}:${text.length}:${hash}`;
}
