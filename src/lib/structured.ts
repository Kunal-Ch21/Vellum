import { queueState } from "./queue";
import { parseMarkdown } from "./markdown";
import type {
  ChecklistBlock,
  DiagramBlock,
  DiagramNode,
  DiagramEdge,
  StructureKind,
  DiagramAppearance,
  ItemAppearance,
  CollisionStrategy,
} from "@/types/structured";
import { MARKERS, STRUCTURES } from "@/types/structured";
export const STRUCTURE_NAMES: Record<StructureKind, string> = {
  array: "Array",
  matrix: "Matrix",
  stack: "Stack",
  queue: "Queue",
  "linked-list": "Linked list",
  "hash-table": "Hash table",
  tree: "Tree",
  graph: "Graph (nodes & edges)",
};
export const STRUCTURE_PALETTES: Record<
  StructureKind | "algorithm",
  { fill: string; stroke: string; text: string }
> = {
  array: { fill: "#eef2ff", stroke: "#4f46e5", text: "#1e1b4b" },
  matrix: { fill: "#eff6ff", stroke: "#2563eb", text: "#172554" },
  stack: { fill: "#f5f3ff", stroke: "#7c3aed", text: "#3b0764" },
  queue: { fill: "#ecfdf5", stroke: "#0f766e", text: "#134e4a" },
  "linked-list": { fill: "#ecfeff", stroke: "#0891b2", text: "#164e63" },
  "hash-table": { fill: "#fffbeb", stroke: "#b45309", text: "#78350f" },
  tree: { fill: "#f0fdf4", stroke: "#15803d", text: "#14532d" },
  graph: { fill: "#fff1f2", stroke: "#be123c", text: "#881337" },
  algorithm: { fill: "#f1f5f9", stroke: "#475569", text: "#0f172a" },
};
export const defaultAppearance = (kind?: StructureKind | "algorithm"): DiagramAppearance => ({
  scale: 1,
  spacing: 16,
  fontSize: 14,
  lineWidth: 1.8,
  displayWidth: 100,
  fill: "#ffffff",
  stroke: "#176e60",
  text: "#17202a",
  items: {},
  ...(kind ? STRUCTURE_PALETTES[kind] : {}),
});
export function diagramItemColors(
  b: DiagramBlock,
  key: string,
): { fill: string; stroke: string; text: string } {
  const a = b.appearance ?? defaultAppearance(b.kind),
    d = STRUCTURE_PALETTES[b.kind];
  let colors = { fill: a.fill, stroke: a.stroke, text: a.text };
  if (a.fill === d.fill && a.stroke === d.stroke && a.text === d.text) {
    if (b.kind === "algorithm") {
      const shape = b.nodes.find((n) => n.id === key)?.shape;
      const roles: Record<string, { fill: string; stroke: string; text: string }> = {
        start: STRUCTURE_PALETTES.queue,
        end: STRUCTURE_PALETTES.graph,
        process: STRUCTURE_PALETTES.matrix,
        decision: STRUCTURE_PALETTES["hash-table"],
        input: STRUCTURE_PALETTES["linked-list"],
        note: STRUCTURE_PALETTES.stack,
      };
      if (shape) colors = roles[shape] ?? colors;
    } else if (b.kind === "queue" && !queueState(b).empty && key === "value:" + queueState(b).front)
      colors = { fill: "#ccfbf1", stroke: "#0f766e", text: "#134e4a" };
    else if (b.kind === "queue" && !queueState(b).empty && key === "value:" + queueState(b).rear)
      colors = { fill: "#dbeafe", stroke: "#2563eb", text: "#1e3a8a" };
    else if (b.kind === "stack" && key === "value:" + (b.values.length - 1))
      colors = { fill: "#ede9fe", stroke: "#7c3aed", text: "#3b0764" };
    else if (b.kind === "linked-list" && key === "value:0")
      colors = { fill: "#cffafe", stroke: "#0891b2", text: "#164e63" };
    else if (b.kind === "tree" && b.nodes.find((n) => n.id === key)?.parentId === null)
      colors = { fill: "#dcfce7", stroke: "#15803d", text: "#14532d" };
  }
  const overrides = a.items[key];
  return {
    fill: overrides?.fill ?? colors.fill,
    stroke: overrides?.stroke ?? colors.stroke,
    text: overrides?.text ?? colors.text,
  };
}
const color = (value: unknown, fallback: string) => {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))
    throw Error("Use a six-digit hex color, such as #176e60.");
  return value;
};
export function parseAppearance(
  raw: unknown,
  kind?: StructureKind | "algorithm",
): DiagramAppearance {
  const a = raw === undefined ? {} : obj(raw),
    d = defaultAppearance(kind),
    items: Record<string, ItemAppearance> = {};
  if (a["items"] !== undefined) {
    const values = obj(a["items"]);
    if (Object.keys(values).length > 1000) throw Error("At most 1000 item styles.");
    for (const [key, rawItem] of Object.entries(values)) {
      if (["__proto__", "constructor", "prototype"].includes(key))
        throw Error("Invalid style identity.");
      const i = obj(rawItem);
      const style: ItemAppearance = {};
      if (i["scale"] !== undefined) style.scale = number(i["scale"], 1, 0.6, 1.5);
      for (const k of ["fill", "stroke", "text"] as const)
        if (i[k] !== undefined) style[k] = color(i[k], d[k]);
      items[key] = style;
    }
  }
  return {
    scale: number(a["scale"], 1, 0.6, 1.5),
    spacing: number(a["spacing"], 16, 8, 40),
    fontSize: number(a["fontSize"], 14, 10, 28),
    lineWidth: number(a["lineWidth"], 1.8, 1, 5),
    displayWidth: number(a["displayWidth"], 100, 30, 100),
    fill: color(a["fill"], d.fill),
    stroke: color(a["stroke"], d.stroke),
    text: color(a["text"], d.text),
    items,
  };
}
export function hashLayout(
  entries: DiagramBlock["entries"],
  buckets: number,
  strategy: CollisionStrategy = "chaining",
) {
  const slots: DiagramBlock["entries"][] = Array.from({ length: buckets }, () => []),
    unplaced: DiagramBlock["entries"] = [];
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  for (const e of entries) {
    const hash = [...e.key].reduce((sum, c) => sum + c.codePointAt(0)!, 0),
      home = hash % buckets;
    if (strategy === "chaining") {
      slots[home]!.push(e);
      continue;
    }
    let step = buckets === 1 ? 1 : 1 + (hash % Math.max(1, buckets - 1));
    while (gcd(step, buckets) !== 1) step++;
    let placed = false;
    for (let i = 0; i < buckets; i++) {
      const index =
        (home + (strategy === "quadratic" ? i * i : strategy === "double" ? i * step : i)) %
        buckets;
      if (!slots[index]!.length) {
        slots[index]!.push(e);
        placed = true;
        break;
      }
    }
    if (!placed) unplaced.push(e);
  }
  return { slots, unplaced };
}
export const freshVisuals = new Map<string, "pick" | "edit">();
export const freshId = () =>
  globalThis.crypto?.randomUUID?.() ?? `v${Date.now()}${Math.random().toString(36).slice(2)}`;
const obj = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Expected an object.");
  return value as Record<string, unknown>;
};
const str = (v: unknown, fallback = "") =>
  v === undefined
    ? fallback
    : typeof v === "string"
      ? v
      : typeof v === "number" && Number.isFinite(v)
        ? String(v)
        : (() => {
            throw Error("Values must be text or finite numbers.");
          })();
const list = (v: unknown, max: number): unknown[] => {
  if (!Array.isArray(v) || v.length > max)
    throw Error(`Expected a list with at most ${max} items.`);
  return v;
};
const number = (v: unknown, f: number, min: number, max: number) => {
  const n = v === undefined ? f : Number(v);
  if (!Number.isFinite(n) || n < min || n > max)
    throw Error(`Number must be between ${min} and ${max}.`);
  return n;
};
const id = (v: unknown) => {
  const s = str(v) || freshId();
  if (s.length > 150 || ["__proto__", "constructor", "prototype"].includes(s))
    throw Error("Invalid identity.");
  return s;
};
const unique = (xs: { id: string }[]) => {
  if (new Set(xs.map((x) => x.id)).size !== xs.length) throw Error("Each item needs a unique id.");
};
export function makeChecklist(id_: string = freshId()): ChecklistBlock {
  return {
    id: id_,
    type: "checklist",
    title: "Checklist",
    marker: "square",
    mode: "multiple",
    progress: true,
    strike: false,
    items: [{ id: freshId(), text: "First item", checked: false }],
  };
}
export function parseChecklist(raw: unknown, id_: string = freshId()): ChecklistBlock {
  const b = obj(raw);
  if (b["type"] !== undefined && b["type"] !== "checklist")
    throw Error("This is a checklist editor.");
  const mode = b["mode"] ?? "multiple";
  if (!["multiple", "single"].includes(String(mode)))
    throw Error("Choose single or multiple selection.");
  const marker = b["marker"] ?? "square";
  if (!MARKERS.includes(marker as never)) throw Error("Unknown checklist shape.");
  const items = list(b["items"] ?? [], 500).map((v) => {
    const i = obj(v);
    return { id: id(i["id"]), text: str(i["text"]), checked: i["checked"] === true };
  });
  unique(items);
  if (mode === "single" && items.filter((i) => i["checked"]).length > 1)
    throw Error("Single choice may have only one selected item.");
  return {
    id: id_,
    type: "checklist",
    title: str(b["title"], "Checklist"),
    mode: mode as ChecklistBlock["mode"],
    marker: marker as ChecklistBlock["marker"],
    progress: b["progress"] !== false,
    strike: b["strike"] === true,
    items,
  };
}
export function toggleChecklist(b: ChecklistBlock, itemId: string): ChecklistBlock {
  return {
    ...b,
    items: b.items.map((i) => ({
      ...i,
      checked:
        i.id === itemId
          ? b.mode === "single"
            ? true
            : !i.checked
          : b.mode === "single"
            ? false
            : i.checked,
    })),
  };
}
export function makeDiagram(
  kind: StructureKind | "algorithm",
  id_: string = freshId(),
): DiagramBlock {
  const base = {
    id: id_,
    title: kind === "algorithm" ? "Algorithm" : STRUCTURE_NAMES[kind],
    values: ["array", "stack", "queue", "linked-list"].includes(kind) ? ["12", "8", "25"] : [],
    matrix:
      kind === "matrix"
        ? [
            ["1", "0", "0"],
            ["0", "1", "0"],
            ["0", "0", "1"],
          ]
        : [],
    entries:
      kind === "hash-table"
        ? [
            { id: freshId(), key: "Ada", value: "92" },
            { id: freshId(), key: "Sam", value: "95" },
          ]
        : [],
    nodes: [] as DiagramNode[],
    edges: [] as DiagramEdge[],
    options: {
      indices: true,
      doubly: false,
      circular: false,
      directed: true,
      weights: false,
      buckets: 4,
      collision: "chaining" as const,
      pointers: true,
    },
    width: 640,
    height: 420,
    appearance: defaultAppearance(kind),
  };
  if (kind === "tree" || kind === "graph" || kind === "algorithm") {
    const a = freshId(),
      b = freshId(),
      c = freshId();
    base.nodes = [
      {
        id: a,
        label: kind === "algorithm" ? "Start" : "Root",
        x: 320,
        y: 65,
        parentId: null,
        shape: kind === "algorithm" ? "start" : "process",
      },
      {
        id: b,
        label: kind === "algorithm" ? "Process" : "Left",
        x: 200,
        y: 220,
        parentId: kind === "tree" ? a : null,
        shape: "process",
      },
      {
        id: c,
        label: kind === "algorithm" ? "End" : "Right",
        x: 440,
        y: 220,
        parentId: kind === "tree" ? a : null,
        shape: kind === "algorithm" ? "end" : "process",
      },
    ];
    if (kind !== "tree")
      base.edges = [
        { id: freshId(), from: a, to: b, label: "" },
        { id: freshId(), from: b, to: c, label: "" },
      ];
  }
  return kind === "algorithm"
    ? { ...base, type: "algorithm", kind }
    : { ...base, type: "structure", kind };
}
export function parseDiagram(
  raw: unknown,
  id_: string = freshId(),
  settings: { allowUnplaced?: boolean } = {},
): DiagramBlock {
  const b = obj(raw);
  const kind = b["kind"];
  if (!STRUCTURES.includes(kind as never) && kind !== "algorithm")
    throw Error("Choose a supported structure kind.");
  if (b["type"] !== undefined && b["type"] !== (kind === "algorithm" ? "algorithm" : "structure"))
    throw Error("Block type and structure kind must agree.");
  const width = number(b["width"], 640, 320, 1200),
    height = number(b["height"], 420, 240, 800);
  const values = list(b["values"] ?? [], 150).map((v) => str(v));
  const matrix = list(b["matrix"] ?? [], 20).map((r) => list(r, 20).map((v) => str(v)));
  if (matrix.some((r) => r.length !== (matrix[0]?.length ?? 0)))
    throw Error("All matrix rows must have the same number of columns.");
  const entries = list(b["entries"] ?? [], 150).map((v) => {
    const e = obj(v);
    return { id: id(e["id"]), key: str(e["key"]), value: str(e["value"]) };
  });
  unique(entries);
  if (new Set(entries.map((e) => e["key"])).size !== entries.length)
    throw Error("Hash table keys must be unique.");
  const nodes = list(b["nodes"] ?? [], 100).map((v, i) => {
    const n = obj(v);
    const shape = n["shape"] ?? "process";
    if (!["process", "decision", "start", "end", "input", "note"].includes(String(shape)))
      throw Error("Unknown flowchart block shape.");
    return {
      id: id(n["id"]),
      label: str(n["label"], "Node"),
      x: number(n["x"], Math.min(width - 65, 80 + (i % 4) * 150), 65, width - 65),
      y: number(n["y"], Math.min(height - 35, 65 + Math.floor(i / 4) * 85), 35, height - 35),
      parentId: n["parentId"] === null || n["parentId"] === undefined ? null : str(n["parentId"]),
      shape: shape as DiagramNode["shape"],
    };
  });
  unique(nodes);
  const ids = new Set(nodes.map((n) => n["id"]));
  const edges = list(b["edges"] ?? [], 250).map((v) => {
    const e = obj(v);
    const from = str(e["from"]),
      to = str(e["to"]);
    if (!ids.has(from) || !ids.has(to))
      throw Error("Every connection must point to existing nodes.");
    return { id: id(e["id"]), from, to, label: str(e["label"]) };
  });
  unique(edges);
  if (kind === "tree") {
    if (nodes.length && nodes.filter((n) => n["parentId"] === null).length !== 1)
      throw Error("A tree must have exactly one root.");
    const byId = new Map(nodes.map((n) => [n["id"], n]));
    for (const n of nodes) {
      let p: DiagramNode | undefined = n;
      const seen = new Set<string>();
      while (p) {
        if (seen.has(p.id)) throw Error("A tree cannot contain parent cycles.");
        seen.add(p.id);
        if (p.parentId && !ids.has(p.parentId)) throw Error("Choose an existing parent.");
        p = p.parentId ? byId.get(p.parentId) : undefined;
      }
    }
  }
  const o = b["options"] === undefined ? {} : obj(b["options"]);
  const collision = o["collision"] ?? "chaining";
  if (!["chaining", "linear", "quadratic", "double"].includes(String(collision)))
    throw Error("Choose a supported collision strategy.");
  const variant = o["variant"] ?? "standard";
  if (!["standard", "fixed", "bounded", "square", "binary"].includes(String(variant)))
    throw Error("Choose a supported structure variant.");
  const queueType = o["queueType"] ?? "linear";
  if (!["linear", "circular", "deque", "priority"].includes(String(queueType)))
    throw Error("Choose a supported queue type.");
  const capacity = Math.round(number(o["capacity"], 150, 1, 150));
  const queueFront = o["queueFront"] === undefined ? 0 : number(o["queueFront"], 0, 0, 149),
    queueRear =
      o["queueRear"] === undefined ? values.length - 1 : number(o["queueRear"], -1, -1, 149);
  if (!Number.isInteger(queueFront) || !Number.isInteger(queueRear))
    throw Error("Queue pointers must be whole cell indices.");
  if (
    kind === "queue" &&
    values.length &&
    o["queueEmpty"] !== true &&
    (queueFront >= values.length || queueRear < 0 || queueRear >= values.length)
  )
    throw Error("Choose existing cells for Front and Rear.");
  if (
    kind === "queue" &&
    !["circular", "deque"].includes(String(queueType)) &&
    o["queueEmpty"] !== true &&
    values.length &&
    queueFront > queueRear
  )
    throw Error("Use a circular queue or deque to wrap Front past Rear.");
  if (kind === "queue" && values.length > capacity)
    throw Error("Queue capacity cannot be smaller than its stored cells.");
  if (
    ((kind === "array" && variant === "fixed") || (kind === "stack" && variant === "bounded")) &&
    values.length > capacity
  )
    throw Error("Capacity cannot be smaller than the existing data.");
  if (kind === "matrix" && variant === "square" && matrix.length !== (matrix[0]?.length ?? 0))
    throw Error("A square matrix needs equal row and column counts.");
  if (kind === "tree" && variant === "binary") {
    const counts = new Map<string, number>();
    for (const n of nodes)
      if (n.parentId) {
        const count = (counts.get(n.parentId) ?? 0) + 1;
        counts.set(n.parentId, count);
        if (count > 2) throw Error("A binary tree allows at most two children per parent.");
      }
  }
  if (o["priorityOrder"] !== undefined && !["min", "max"].includes(String(o["priorityOrder"])))
    throw Error("Choose minimum or maximum priority first.");
  const options = {
    collision: collision as CollisionStrategy,
    ...(o["variant"] !== undefined
      ? { variant: variant as NonNullable<DiagramBlock["options"]["variant"]> }
      : {}),
    ...(o["capacity"] !== undefined ? { capacity } : {}),
    ...(o["queueType"] !== undefined
      ? { queueType: queueType as NonNullable<DiagramBlock["options"]["queueType"]> }
      : {}),
    ...(o["queueFront"] !== undefined ? { queueFront } : {}),
    ...(o["queueRear"] !== undefined ? { queueRear } : {}),
    ...(o["queueEmpty"] !== undefined ? { queueEmpty: o["queueEmpty"] === true } : {}),
    ...(o["queuePriorities"] !== undefined
      ? {
          queuePriorities: list(o["queuePriorities"], 150).map((p) =>
            number(p, 0, -1000000000, 1000000000),
          ),
        }
      : {}),
    ...(o["priorityOrder"] !== undefined
      ? { priorityOrder: o["priorityOrder"] as "min" | "max" }
      : {}),
    pointers: o["pointers"] !== false,
    indices: o["indices"] !== false,
    doubly: o["doubly"] === true,
    circular: o["circular"] === true,
    directed: o["directed"] !== false,
    weights: o["weights"] === true,
    buckets: Math.round(number(o["buckets"], 4, 1, 32)),
  };
  if (
    kind === "hash-table" &&
    !settings.allowUnplaced &&
    hashLayout(entries, options.buckets, options.collision).unplaced.length
  )
    throw Error(
      "Some keys cannot be placed. Increase buckets, use chaining, or choose another probing method.",
    );
  const common = {
    appearance: parseAppearance(b["appearance"], kind as StructureKind | "algorithm"),
    id: id_,
    title: str(
      b["title"],
      kind === "algorithm" ? "Algorithm" : STRUCTURE_NAMES[kind as StructureKind],
    ),
    values,
    matrix,
    entries,
    nodes,
    edges,
    options,
    width,
    height,
  };
  return kind === "algorithm"
    ? { ...common, type: "algorithm", kind }
    : { ...common, type: "structure", kind: kind as StructureKind };
}
export function arrangeDiagram(b: DiagramBlock): DiagramBlock {
  const slots = new Map<string, { x: number; y: number }>();
  if (b.kind === "tree") {
    const children = new Map<string | null, DiagramNode[]>();
    for (const n of b.nodes) children.set(n.parentId, [...(children.get(n.parentId) ?? []), n]);
    const levels: DiagramNode[][] = [];
    let layer = children.get(null) ?? [];
    while (layer.length) {
      levels.push(layer);
      layer = layer.flatMap((n) => children.get(n.id) ?? []);
    }
    levels.forEach((ns, depth) =>
      ns.forEach((n, i) =>
        slots.set(n.id, {
          x: 55 + ((b.width - 110) * (i + 1)) / (ns.length + 1),
          y: 45 + (depth * (b.height - 90)) / Math.max(1, levels.length - 1),
        }),
      ),
    );
  } else
    b.nodes.forEach((n, i) => {
      const cols = Math.max(1, Math.ceil(Math.sqrt(b.nodes.length)));
      slots.set(n.id, {
        x: 75 + ((i % cols) * (b.width - 150)) / Math.max(1, cols - 1),
        y:
          50 +
          (Math.floor(i / cols) * (b.height - 100)) /
            Math.max(1, Math.ceil(b.nodes.length / cols) - 1),
      });
    });
  return { ...b, nodes: b.nodes.map((n) => ({ ...n, ...slots.get(n.id) })) };
}
export function structuredText(b: ChecklistBlock | DiagramBlock): string {
  try {
    return b.type === "checklist"
      ? [b.title, ...b.items.map((i) => `${i.checked ? "[x]" : "[ ]"} ${i.text}`)].join("\n")
      : [
          b.title,
          b.kind,
          ...(b.kind === "queue" ? queueState(b).active.map((i) => b.values[i]!) : b.values),
          ...b.matrix.map((r) => r.join(" | ")),
          ...b.entries.map((e) => `${e.key}: ${e.value}`),
          ...b.nodes.map(
            (n) =>
              n.label +
              (n.parentId
                ? ` (parent: ${b.nodes.find((p) => p.id === n.parentId)?.label ?? n.parentId})`
                : ""),
          ),
          ...b.edges.map(
            (e) =>
              `${b.nodes.find((n) => n.id === e.from)?.label ?? e.from} → ${b.nodes.find((n) => n.id === e.to)?.label ?? e.to}${e.label ? ": " + e.label : ""}`,
          ),
        ].join("\n");
  } catch {
    return `${typeof b.title === "string" ? b.title : "Data structure"} · recovery available`;
  }
}
export const escapeXml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!,
  );
export function markerSvg(marker: ChecklistBlock["marker"], checked: boolean): string {
  const fill = checked ? "#176e60" : "none",
    stroke = "currentColor";
  let shape = "";
  if (marker === "square") shape = '<rect x="4" y="4" width="24" height="24" rx="4"';
  else if (marker === "circle") shape = '<circle cx="16" cy="16" r="12"';
  else if (marker === "heart") shape = '<path d="M16 28C-5 14 8 0 16 9C24 0 37 14 16 28Z"';
  else if (marker === "flag") shape = '<path d="M6 29V4H27L22 11L27 18H6Z"';
  else {
    const count = marker === "star" ? 10 : marker === "hexagon" ? 6 : marker === "diamond" ? 4 : 3;
    const pts = Array.from({ length: count }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / count,
        r = marker === "star" && i % 2 ? 6 : 13;
      return `${16 + Math.cos(a) * r},${16 + Math.sin(a) * r}`;
    }).join(" ");
    shape = `<polygon points="${pts}"`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">${shape} fill="${fill}" stroke="${stroke}" stroke-width="1.7" stroke-linejoin="round"/>${checked ? '<path d="M10 16l4 4l8-9" fill="none" stroke="white" stroke-width="2"/>' : ""}</svg>`;
}
/** Geometry shared by output, ports and live connection previews. */
export function diagramVariantLabel(b: DiagramBlock): string {
  const o = b.options;
  switch (b.kind) {
    case "array":
      return o.variant === "fixed"
        ? `Fixed-capacity array · ${b.values.length} / ${o.capacity ?? 150}`
        : "Dynamic array";
    case "matrix":
      return o.variant === "square" ? "Square matrix" : "Rectangular matrix";
    case "stack":
      return o.variant === "bounded"
        ? `Bounded stack · ${b.values.length} / ${o.capacity ?? 150}`
        : "Standard stack";
    case "queue":
      return `${o.queueType === "circular" ? "Circular queue" : o.queueType === "deque" ? "Deque" : o.queueType === "priority" ? "Priority queue" : "Linear queue"}${o.queueType === "priority" ? ` · ${o.priorityOrder === "max" ? "maximum" : "minimum"} first` : ""}`;
    case "linked-list":
      return `${o.circular ? "Circular " : ""}${o.doubly ? "doubly" : "singly"} linked list`;
    case "tree":
      return o.variant === "binary" ? "Binary tree" : "General rooted tree";
    case "graph":
      return `${o.directed ? "Directed" : "Undirected"}${o.weights ? " weighted" : ""} graph`;
    case "hash-table":
      return {
        chaining: "Separate chaining",
        linear: "Linear probing",
        quadratic: "Quadratic probing",
        double: "Double hashing",
      }[o.collision ?? "chaining"];
    default:
      return "Algorithm flowchart";
  }
}
export function diagramNodeGeometry(b: DiagramBlock, n: DiagramNode) {
  const a = b.appearance ?? defaultAppearance(b.kind),
    scale = a.scale * (a.items[n.id]?.scale ?? 1);
  const rx = (b.kind === "algorithm" ? 62 : 31) * scale,
    ry = 31 * scale;
  return {
    x: Math.max(Math.max(65, rx + 5), Math.min(Math.min(b.width - 65, b.width - rx - 5), n.x)),
    y: Math.max(Math.max(35, ry + 5), Math.min(Math.min(b.height - 35, b.height - ry - 5), n.y)),
    scale,
  };
}
export function diagramSvg(
  input: DiagramBlock,
  view?: { zoom: number; x: number; y: number },
  layoutWidth?: number,
): string {
  const b = parseDiagram(input, input.id, { allowUnplaced: true });
  const flexible = !["tree", "graph", "algorithm"].includes(b.kind);
  const w = flexible && layoutWidth ? Math.max(220, Math.min(b.width, layoutWidth)) : b.width,
    h = b.height,
    a = b.appearance ?? defaultAppearance(b.kind),
    esc = escapeXml,
    gap = a.spacing;
  const arrowId = "arrow-" + encodeURIComponent(b.id).replace(/%/g, "_");
  let body = "",
    contentHeight = 60;
  const style = (key: string) => ({ ...a, ...a.items[key], ...diagramItemColors(b, key) });
  const text = (x: number, y: number, value: string, size = a.fontSize, fill = a.text, max = 40) =>
    `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" fill="${fill}"><title>${esc(value)}</title>${esc(value.length > max ? value.slice(0, Math.max(1, max - 1)) + "…" : value)}</text>`;
  const cell = (
    x: number,
    y: number,
    width: number,
    height: number,
    value: string,
    key: string,
  ) => {
    const st = style(key),
      scale = a.items[key]?.scale ?? 1;
    const ww = width * scale,
      hh = height * scale,
      xx = x + (width - ww) / 2,
      yy = y + (height - hh) / 2;
    return `<g data-item-key="${esc(key)}"><rect x="${xx}" y="${yy}" width="${ww}" height="${hh}" rx="6" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${a.lineWidth}"/>${text(x + width / 2, y + height / 2 + a.fontSize * 0.35, value, a.fontSize, st.text, Math.max(3, Math.floor(ww / (a.fontSize * 0.56))))}</g>`;
  };
  const path = (d: string, directed = true, extra = "") =>
    `<path d="${d}" fill="none" stroke="${a.stroke}" stroke-width="${a.lineWidth}"${directed ? ` marker-end="url(#${arrowId})"` : ""} ${extra}/>`;
  const line = (x: number, y: number, xx: number, yy: number, directed = true) =>
    path(`M${x} ${y}L${xx} ${yy}`, directed);
  const pointers = b.options.pointers !== false;
  const pointer = (
    x: number,
    y: number,
    label: string,
    targetY: number,
    color: string,
    key: string,
  ) => {
    const width = Math.min(w - 12, Math.max(98, label.length * 6.2 + 18)),
      cx = Math.max(width / 2 + 5, Math.min(w - width / 2 - 5, x)),
      start = targetY > y ? y + 26 : y;
    return `<g data-pointer="${key}"><rect x="${cx - width / 2}" y="${y}" width="${width}" height="26" rx="8" fill="${color}14" stroke="${color}"/>${text(cx, y + 17, label, 11, color, 80)}<path d="M${cx} ${start}L${x} ${targetY}" fill="none" stroke="${color}" stroke-width="1.7" marker-end="url(#${arrowId})"/></g>`;
  };
  if (["array", "queue", "linked-list"].includes(b.kind)) {
    const marked = pointers && b.kind !== "array",
      maxScale = Math.max(1, ...Object.values(a.items).map((st) => st.scale ?? 1)),
      cw = Math.min(100 * a.scale, (w - 40) / maxScale),
      ch = 48 * a.scale,
      slotW = cw * maxScale,
      slotH = ch * maxScale,
      cols = Math.max(1, Math.floor((w - 40 + gap) / (slotW + gap))),
      rowH = slotH + gap + (b.kind === "queue" ? 22 : 38),
      top = marked ? 62 : 30;
    const queue = b.kind === "queue" ? queueState(b) : null,
      active = queue ? new Set(queue.active) : null;
    const positions: { x: number; y: number }[] = [];
    let lastX = 20 + slotW / 2,
      lastY = top + slotH;
    const indices = queue ? queue.active : b.values.map((_, i) => i);
    indices.forEach((i, position) => {
      const value = b.values[i]!;
      const col = position % cols,
        row = Math.floor(position / cols),
        x = 20 + col * (slotW + gap) + (slotW - cw) / 2,
        y = top + row * rowH + (slotH - ch) / 2,
        scale = a.items["value:" + i]?.scale ?? 1,
        from = x + cw / 2 + (cw * scale) / 2;
      lastX = x + cw / 2;
      lastY = y + ch / 2 + (ch * scale) / 2;
      if (queue)
        body += `<g data-queue-cell="${i}" data-queue-active="${active?.has(i)}" opacity="${active?.has(i) ? 1 : 0.35}"><title>${active?.has(i) ? "Active" : "Inactive"} cell [${i}]: ${esc(value)}</title>`;
      body += cell(x, y, cw, ch, value, "value:" + i);
      if (queue?.type === "priority")
        body += text(x + cw / 2, y + 11, `P: ${b.options.queuePriorities?.[i] ?? 0}`, 9);
      if (b.options.indices)
        body +=
          b.kind === "array"
            ? text(x + cw / 2, y + ch / 2 - (ch * scale) / 2 - 8, String(i), 11)
            : `<text x="${x + cw / 2 + (cw * scale) / 2 - 6}" y="${y + ch / 2 + (ch * scale) / 2 - 5}" text-anchor="end" font-size="10" fill="${a.text}">${i}</text>`;
      if (queue) body += "</g>";
      positions[i] = { x: lastX, y: lastY };
      if ((b.kind === "linked-list" || queue) && position < indices.length - 1) {
        const nextIndex = indices[position + 1]!;
        if (col < cols - 1) {
          const to =
            20 +
            (col + 1) * (slotW + gap) +
            slotW / 2 -
            (cw * (a.items["value:" + nextIndex]?.scale ?? 1)) / 2;
          body += line(from, y + ch / 2, to - 4, y + ch / 2);
          if (b.kind === "linked-list" && b.options.doubly)
            body += line(to, y + ch / 2 + 8, from + 4, y + ch / 2 + 8);
        } else {
          const ny = top + (row + 1) * rowH + slotH / 2;
          body += path(
            `M${from} ${y + ch / 2}H${w - 7}V${top + row * rowH + slotH + gap / 2}H7V${ny}H17`,
          );
        }
      }
      if ((queue ? !queue.empty && i === queue.front : i === 0) && marked)
        body += pointer(
          x + cw / 2,
          queue ? Math.max(2, y + ch / 2 - (ch * scale) / 2 - 52) : 2,
          b.kind === "queue" ? "FRONT · dequeue" : "HEAD",
          y + ch / 2 - (ch * scale) / 2 - 3,
          "#0f766e",
          b.kind === "queue" ? "front" : "head",
        );
    });
    contentHeight = indices.length ? lastY + (marked ? 60 : 22) : 112;
    if (marked && indices.length && !queue?.empty)
      body += pointer(
        positions[queue?.rear ?? -1]?.x ?? lastX,
        (positions[queue?.rear ?? -1]?.y ?? lastY) + 24,
        b.kind === "queue" ? "REAR · enqueue" : "TAIL",
        (positions[queue?.rear ?? -1]?.y ?? lastY) + 3,
        "#2563eb",
        b.kind === "queue" ? "rear" : "tail",
      );
    if (queue?.wrap && queue.front > queue.rear && indices.length) {
      body += text(
        w / 2,
        contentHeight + 10,
        `Wrapped order: [${queue.front}] → [${queue.rear}]`,
        11,
      );
      contentHeight += 26;
    }
    if (b.kind === "linked-list" && b.values.length) {
      contentHeight += 32;
      if (b.options.circular) {
        body += path(
          `M${lastX} ${lastY}V${contentHeight - 22}H3V38H${20 + slotW / 2}V${top - 5}`,
          true,
          'stroke-dasharray="5 3"',
        );
      }
      body += text(
        w / 2,
        contentHeight - 4,
        b.options.circular
          ? "Tail.next → Head"
          : `Tail.next → null${b.options.doubly ? " · Head.prev → null" : ""}`,
        11,
      );
    }
    if (!indices.length) {
      body += `<rect x="20" y="12" width="${w - 40}" height="70" rx="12" fill="${a.fill}" stroke="${a.stroke}" stroke-dasharray="5 4"/>${text(w / 2, 42, b.kind === "queue" ? "Empty queue" : b.kind === "linked-list" ? "Empty list" : "Empty array", a.fontSize)}${text(w / 2, 65, b.kind === "queue" ? "FRONT = REAR = ∅" : b.kind === "linked-list" ? "HEAD = TAIL = null" : "No values", 11)}`;
    }
  } else if (b.kind === "stack") {
    const maxScale = Math.max(1, ...Object.values(a.items).map((st) => st.scale ?? 1)),
      cw = Math.min((w - 60) / maxScale, 180 * a.scale),
      ch = 44 * a.scale,
      rowH = ch * maxScale + gap,
      top = pointers ? 66 : 20,
      left = (w - cw * maxScale) / 2 - 8,
      count = b.values.length;
    contentHeight = Math.max(145, top + Math.max(1, count) * rowH + (pointers ? 48 : 18));
    body += path(`M${left} ${top - 8}V${contentHeight - 34}H${w - left}V${top - 8}`, false);
    b.values
      .slice()
      .reverse()
      .forEach((value, i) => {
        const y = top + i * rowH + (ch * maxScale - ch) / 2;
        body += cell((w - cw) / 2, y, cw, ch, value, "value:" + (count - 1 - i));
        if (pointers && i === 0)
          body += pointer(
            w / 2,
            4,
            `TOP [${count - 1}] · push / pop`,
            y + ch / 2 - (ch * (a.items["value:" + (count - 1)]?.scale ?? 1)) / 2 - 3,
            "#7c3aed",
            "top",
          );
      });
    if (count && pointers) body += text(w / 2, contentHeight - 8, "BOTTOM [0]", 11);
    if (!count) {
      body += text(w / 2, top + 32, "Empty stack", a.fontSize);
      if (pointers) body += pointer(w / 2, 4, "TOP = −1", top - 5, "#7c3aed", "top");
    }
  } else if (b.kind === "matrix") {
    const cols = b.matrix[0]?.length ?? 0,
      rows = b.matrix.length,
      maxScale = Math.max(1, ...Object.values(a.items).map((st) => st.scale ?? 1)),
      cw = Math.max(
        8,
        Math.min(100 * a.scale, (w - 40) / Math.max(1, cols) / maxScale - Math.min(gap, 5)),
      ),
      ch = 48 * a.scale,
      slotW = (w - 40) / Math.max(1, cols),
      slotH = ch * maxScale + gap;
    b.matrix.forEach((r, ri) =>
      r.forEach((v, ci) => {
        body += cell(
          20 + ci * slotW + (slotW - cw) / 2,
          20 + ri * slotH,
          cw,
          ch,
          v,
          `cell:${ri}:${ci}`,
        );
      }),
    );
    contentHeight = Math.max(64, rows * slotH + 30);
  } else if (b.kind === "hash-table") {
    const { slots, unplaced } = hashLayout(b.entries, b.options.buckets, b.options.collision),
      cw = Math.min(
        140 * a.scale,
        (w - 100) / Math.max(1, ...Object.values(a.items).map((st) => st.scale ?? 1)),
      ),
      ch = 40 * a.scale,
      maxScale = Math.max(1, ...Object.values(a.items).map((st) => st.scale ?? 1)),
      cols = Math.max(1, Math.floor((w - 100) / (cw * maxScale + gap)));
    let y = 20;
    slots.forEach((entries, index) => {
      body += cell(10, y, 44, 36, String(index), "bucket:" + index);
      if (!entries.length) body += text(110, y + 24, "∅", a.fontSize);
      entries.forEach((entry, j) => {
        const x = 85 + (j % cols) * (cw * maxScale + gap) + (cw * maxScale - cw) / 2,
          yy = y + Math.floor(j / cols) * (ch * maxScale + gap) + (ch * maxScale - ch) / 2;
        const left = x + cw / 2 - (cw * (a.items[entry.id]?.scale ?? 1)) / 2;
        if (j % cols === 0) body += line(58, yy + ch / 2, left - 4, yy + ch / 2, false);
        else
          body += line(
            85 + (j % cols) * (cw * maxScale + gap) - gap + 3,
            yy + ch / 2,
            left - 3,
            yy + ch / 2,
          );
        body += cell(x, yy, cw, ch, `${entry.key}: ${entry.value}`, entry.id);
      });
      y += Math.max(1, Math.ceil(entries.length / cols)) * (ch * maxScale + gap) + 8;
    });
    if (unplaced.length) {
      body += text(
        w / 2,
        y + 15,
        "Unplaced: " + unplaced.map((e) => e.key).join(", "),
        a.fontSize,
        "#b42318",
        90,
      );
      y += 40;
    }
    contentHeight = y + 10;
  } else {
    const nodes = b.nodes.map((n) => ({ ...n, ...diagramNodeGeometry(b, n) })),
      byId = new Map(nodes.map((n) => [n.id, n]));
    const edges =
      b.kind === "tree"
        ? nodes
            .filter((n) => n.parentId)
            .map((n) => ({ id: n.id, from: n.parentId!, to: n.id, label: "" }))
        : b.edges;
    for (const e of edges) {
      const from = byId.get(e.from),
        to = byId.get(e.to);
      if (!from || !to) continue;
      const dx = to.x - from.x,
        dy = to.y - from.y,
        len = Math.hypot(dx, dy) || 1,
        ux = Math.abs(dx) / len,
        uy = Math.abs(dy) / len,
        cut =
          (b.kind !== "algorithm"
            ? 34
            : to.shape === "decision"
              ? 4 + 1 / (ux / 62 + uy / 31)
              : 4 + Math.min(57 / (ux || 0.0001), 24 / (uy || 0.0001))) * to.scale;
      const d =
        from.id === to.id
          ? `M${from.x - 16} ${from.y - 22}c-45 -70 80 -70 34 0`
          : `M${from.x} ${from.y}L${to.x - (dx / len) * cut} ${to.y - (dy / len) * cut}`;
      body += `<g data-edge-id="${esc(e.id)}" tabindex="0" role="button" aria-label="Connection ${esc(e.label || from.label + " to " + to.label)}"><path d="${d}" fill="none" stroke="transparent" stroke-width="18"/>${path(d, b.kind !== "tree" && b.options.directed)}${e.label && (b.options.weights || b.kind === "algorithm") ? text((from.x + to.x) / 2, (from.y + to.y) / 2 - 10, e.label, 12) : ""}</g>`;
    }
    // Flowchart steps are sentences, so long labels wrap onto a second line.
    const flowLabel = (label: string, fill: string) => {
      const max = Math.max(5, Math.floor(104 / (a.fontSize * 0.55)));
      let first = label,
        second = "";
      if (label.length > max) {
        const at = label.lastIndexOf(" ", max);
        first = label.slice(0, at > 3 ? at : max);
        second = label.slice(first.length).trim();
      }
      return second
        ? text(0, -a.fontSize * 0.25, first, a.fontSize, fill, max) +
            text(0, a.fontSize * 0.95, second, a.fontSize, fill, max)
        : text(0, a.fontSize * 0.35, first, a.fontSize, fill, max);
    };
    for (const n of nodes) {
      const st = style(n.id),
        sc = n.scale;
      let shape = "";
      if (b.kind !== "algorithm") shape = `<circle cx="0" cy="0" r="31"`;
      else if (n.shape === "decision") shape = '<polygon points="0,-31 62,0 0,31 -62,0"';
      else if (n.shape === "input") shape = '<polygon points="-46,-24 62,-24 46,24 -62,24"';
      else
        shape = `<rect x="-57" y="-24" width="114" height="48" rx="${["start", "end"].includes(n.shape) ? 24 : 6}"`;
      body += `<g data-node-id="${esc(n.id)}" tabindex="0" role="button" aria-label="Node ${esc(n.label)}"><g transform="translate(${n.x} ${n.y}) scale(${sc})">${shape} fill="${st.fill}" stroke="${st.stroke}" stroke-width="${a.lineWidth}"/>${b.kind === "algorithm" ? flowLabel(n.label, st.text) : text(0, a.fontSize * 0.35, n.label, a.fontSize, st.text, Math.max(3, Math.floor(52 / (a.fontSize * 0.55))))}${
        view
          ? (
              [
                ["top", 0, -(b.kind === "algorithm" ? 31 : 31)],
                ["right", b.kind === "algorithm" ? 62 : 31, 0],
                ["bottom", 0, 31],
                ["left", -(b.kind === "algorithm" ? 62 : 31), 0],
              ] as const
            )
              .map(
                ([side, x, y]) =>
                  `<circle data-port="${esc(n.id)}" data-port-side="${side}" aria-label="Connect from ${esc(n.label)} ${side}" cx="${x}" cy="${y}" r="8" fill="white" stroke="${st.stroke}" stroke-width="2"/>`,
              )
              .join("")
          : ""
      }</g></g>`;
    }
    if (b.kind === "tree" && pointers) {
      const root = nodes.find((n) => n.parentId === null);
      if (root && root.y - 31 * root.scale > 32)
        body += pointer(
          root.x,
          Math.max(2, root.y - 31 * root.scale - 38),
          "ROOT",
          root.y - 31 * root.scale - 3,
          "#15803d",
          "root",
        );
    }
    contentHeight =
      view || b.kind === "algorithm" ? h : Math.max(70, ...nodes.map((n) => n.y + 36 * n.scale));
  }
  const transform = view ? ` transform="translate(${view.x} ${view.y}) scale(${view.zoom})"` : "";
  if (!view)
    body = body
      .replace(/ tabindex="0" role="button"/g, "")
      .replace(/<circle data-port="[^>]*\/>/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${contentHeight}" width="${w}" height="${contentHeight}" role="img" aria-label="${esc(b.title || b.kind)}" style="font-family:system-ui,sans-serif;max-width:100%;height:auto"><defs><marker id="${arrowId}" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="${a.stroke}"/></marker></defs><g${transform}>${body || text(w / 2, 35, "Add items to see a preview")}</g></svg>`;
}
export function structuredHtml(b: ChecklistBlock | DiagramBlock): string {
  return b.type === "checklist"
    ? `<section><h3>${parseMarkdown(b.title)}</h3><ul style="list-style:none;padding:0">${b.items.map((i) => `<li>${markerSvg(b.marker, i.checked)} ${parseMarkdown(i.text)}</li>`).join("")}</ul></section>`
    : `<section style="width:${b.appearance?.displayWidth ?? 100}%;max-width:100%"><h3>${escapeXml(b.title)}</h3><p>${escapeXml(diagramVariantLabel(b))}</p>${diagramSvg(b)}</section>`;
}
