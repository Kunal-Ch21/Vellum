import type { Block, Task } from "@/types/board";

/**
 * Board search: every word of the query must be found somewhere in the task.
 * Every query token must match a complete word. No fuzzy or letter-sequence
 * matches are used, so unrelated terms cannot appear as search results.
 */

export interface SearchField {
  label: string;
  text: string;
  weight: number;
}

export interface SearchHit {
  task: Task;
  score: number;
  field: string;
  snippet: string;
  /** Character ranges in `snippet` to highlight. */
  marks: [number, number][];
}

const blockText = (b: Block): string => {
  switch (b.type) {
    case "text":
    case "heading":
      return b.text;
    case "code":
      return b.code;
    case "image":
      return [b.caption, ...b.images.map((i) => i.caption)].join(" ");
    case "table":
      return [
        b.name,
        ...b.columns.map((c) => c.name),
        ...b.rows.flatMap((r) => Object.values(r.cells).filter((v) => !v.startsWith("data:"))),
      ].join(" ");
    case "chart":
      return b.title;
    case "graph":
      return [b.title, ...b.series.map((s) => s.expr)].join(" ");
    default:
      return "";
  }
};

export const taskFields = (t: Task): SearchField[] => [
  { label: "Title", text: t.title, weight: 4 },
  { label: "Tag", text: t.tags.map((x) => x.name).join(" "), weight: 3 },
  ...t.blocks.map((b) => ({
    label: b.type[0]!.toUpperCase() + b.type.slice(1),
    text: blockText(b),
    weight: b.type === "heading" ? 2 : 1,
  })),
];

const tokenize = (q: string) => q.toLowerCase().trim().split(/\s+/).filter(Boolean);

/** Score one exact whole-word token; returns [score, start, end] or null. */
const matchToken = (tok: string, hay: string): [number, number, number] | null => {
  const h = hay.toLowerCase();
  let idx = h.indexOf(tok);
  while (idx >= 0) {
    const before = idx === 0 ? "" : (h[idx - 1] ?? "");
    const after = h[idx + tok.length] ?? "";
    const beginsWord = !before || !/[\p{L}\p{N}_]/u.test(before);
    const endsWord = !after || !/[\p{L}\p{N}_]/u.test(after);
    if (beginsWord && endsWord) return [10, idx, idx + tok.length];
    idx = h.indexOf(tok, idx + 1);
  }
  return null;
};

const makeSnippet = (text: string, start: number, end: number) => {
  const flat = text.replace(/\s+/g, " ");
  const from = Math.max(0, start - 30);
  const to = Math.min(flat.length, end + 50);
  const pre = from > 0 ? "…" : "";
  return {
    snippet: pre + flat.slice(from, to) + (to < flat.length ? "…" : ""),
    offset: pre.length - from,
  };
};

export const searchTask = (task: Task, query: string): SearchHit | null => {
  const tokens = tokenize(query);
  if (!tokens.length) return null;
  const fields = taskFields(task).filter((f) => f.text);
  let total = 0;
  let best: { f: SearchField; s: number; start: number; end: number } | null = null;
  for (const tok of tokens) {
    let tokBest: { f: SearchField; s: number; start: number; end: number } | null = null;
    for (const f of fields) {
      const m = matchToken(tok, f.text);
      if (!m) continue;
      const s = m[0] * f.weight;
      if (!tokBest || s > tokBest.s) tokBest = { f, s, start: m[1], end: m[2] };
    }
    if (!tokBest) return null; // every word must match
    total += tokBest.s;
    if (!best || tokBest.s > best.s) best = tokBest;
  }
  const { snippet, offset } = makeSnippet(
    best!.f.text.replace(/\s+/g, " "),
    best!.start,
    best!.end,
  );
  const marks: [number, number][] = [];
  const low = snippet.toLowerCase();
  for (const tok of tokens) {
    let i = low.indexOf(tok);
    while (i >= 0) {
      marks.push([i, i + tok.length]);
      i = low.indexOf(tok, i + tok.length);
    }
  }
  if (!marks.length && best!.s > 0) marks.push([best!.start + offset, best!.end + offset]);
  return {
    task,
    score: total,
    field: best!.f.label,
    snippet,
    marks: marks.sort((a, b) => a[0] - b[0]),
  };
};

export const searchTasks = (tasks: Task[], query: string, limit = 8): SearchHit[] =>
  tasks
    .filter((t) => !t.deleted)
    .map((t) => searchTask(t, query))
    .filter((h): h is SearchHit => !!h)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
