/** Things about whole notes, worked out on the device so nothing has to be guessed. */
import { blocksToText } from "@/lib/blocks";
import type { Block, BoardEdge, Task } from "@/types/board";

export const STATUSES = ["todo", "inprogress", "done"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;

export interface NotePatch {
  title?: string;
  status?: (typeof STATUSES)[number];
  priority?: (typeof PRIORITIES)[number];
  /** YYYY-MM-DD, or "" to clear. */
  due?: string;
  /** Replaces the whole list. */
  tags?: string[];
  addTags?: string[];
  removeTags?: string[];
}

export const statusName = { todo: "To Do", inprogress: "In Progress", done: "Done" } as const;

export function patchText(p: NotePatch): string {
  return [
    p.title !== undefined && `title “${p.title}”`,
    p.status && `status ${statusName[p.status]}`,
    p.priority && `priority ${p.priority}`,
    p.due !== undefined && (p.due ? `due ${p.due}` : "no due date"),
    p.tags && `tags ${p.tags.join(", ") || "none"}`,
    p.addTags?.length && `add tag ${p.addTags.join(", ")}`,
    p.removeTags?.length && `remove tag ${p.removeTags.join(", ")}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

const words = (t: Task) =>
  new Set(
    blocksToText(t.blocks)
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [],
  );

export interface Twin {
  a: Task;
  b: Task;
  /** 0–100: share of words the two notes have in common. */
  same: number;
}

/** Pairs of notes with nearly the same words, and notes with nothing in them. */
export function duplicates(notes: Task[]): { pairs: Twin[]; empty: Task[] } {
  const list = notes.slice(0, 300).map((t) => ({ t, w: words(t) }));
  const pairs: Twin[] = [];
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const x = list[i]!,
        y = list[j]!;
      if (!x.w.size || !y.w.size) continue;
      let both = 0;
      for (const word of x.w) if (y.w.has(word)) both++;
      const same = Math.round((both / (x.w.size + y.w.size - both)) * 100);
      // Very short notes need to match exactly, or two one-line notes look alike.
      if (same >= (Math.min(x.w.size, y.w.size) < 6 ? 100 : 60))
        pairs.push({ a: x.t, b: y.t, same });
    }
  return {
    pairs: pairs.sort((a, b) => b.same - a.same),
    empty: list
      .filter((x) => !x.w.size && !x.t.blocks.some((b) => b.type === "image"))
      .map((x) => x.t),
  };
}

export interface Stats {
  title: string;
  rows: [string, string][];
  bars: { title: string; data: [string, number][] }[];
}

const tally = (list: string[]): [string, number][] => {
  const count = new Map<string, number>();
  for (const item of list) count.set(item, (count.get(item) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 8);
};

const numberIn = (value: string) => {
  const clean = value.replace(/[,%$₹ ]/g, "");
  return clean && Number.isFinite(Number(clean)) ? Number(clean) : null;
};

const round = (n: number) => String(Math.round(n * 100) / 100);

export function statistics(notes: Task[], edges: BoardEdge[]): Stats {
  const blocks: Block[] = notes.flatMap((t) => t.blocks);
  const text = notes.map((t) => blocksToText(t.blocks)).join("\n");
  const count = (text.match(/[\p{L}\p{N}]+/gu) ?? []).length;
  const items = blocks.flatMap((b) => (b.type === "checklist" ? b.items : []));
  const rows: [string, string][] = [
    ["Notes", String(notes.length)],
    ["Blocks", String(blocks.length)],
    ["Words", count.toLocaleString("en")],
    ["Characters", text.length.toLocaleString("en")],
    ["Reading time", `${Math.max(1, Math.round(count / 200))} min`],
  ];
  if (items.length) {
    const done = items.filter((i) => i.checked).length;
    rows.push([
      "Checklist items done",
      `${done} of ${items.length} (${Math.round((done / items.length) * 100)}%)`,
    ]);
  }
  if (notes.length > 1) {
    const ids = new Set(notes.map((t) => t.id));
    rows.push([
      "Canvas connections",
      String(edges.filter((e) => ids.has(e.source) && ids.has(e.target)).length),
    ]);
  }
  for (const block of blocks) {
    if (block.type !== "table") continue;
    for (const column of block.columns) {
      const values = block.rows.flatMap((r) => {
        const n = numberIn(r.cells[column.id] ?? "");
        return n === null ? [] : [n];
      });
      if (values.length < 2 || values.length < block.rows.length / 2) continue;
      const sum = values.reduce((a, b) => a + b, 0);
      rows.push([
        `${block.name} · ${column.name}`,
        `total ${round(sum)} · average ${round(sum / values.length)} · lowest ${round(Math.min(...values))} · highest ${round(Math.max(...values))}`,
      ]);
    }
  }
  const bars: Stats["bars"] = [{ title: "Blocks by kind", data: tally(blocks.map((b) => b.type)) }];
  if (notes.length > 1) {
    bars.push({ title: "Status", data: tally(notes.map((t) => statusName[t.status])) });
    bars.push({ title: "Priority", data: tally(notes.map((t) => t.priority)) });
  }
  const tags = tally(notes.flatMap((t) => t.tags.map((g) => g.name)));
  if (tags.length) bars.push({ title: "Tags", data: tags });
  return {
    title: notes.length === 1 ? notes[0]!.title || "Untitled" : `${notes.length} notes`,
    rows,
    bars: bars.filter((b) => b.data.length),
  };
}
