/** On-device retrieval: splits a note into passages and ranks them with BM25. */
import type { Task } from "@/types/board";
import { separateCode } from "./code";
import { similarity } from "./embed";

export interface Passage {
  id: number;
  text: string;
  heading: string;
  listItem: boolean;
  /** Set for table rows, so they are never mistaken for sentences. */
  row?: { table: string; columns: string[]; values: string[] };
}

const STOP = new Set(
  "a an and are as at be by for from has have in into is it its of on or that the their this to was were will with you your we our not can may using use used about what which how why when where who explain note give me make please summarize summary study quiz".split(
    " ",
  ),
);

export function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [])
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) =>
      w.length > 4 && w.endsWith("ies")
        ? `${w.slice(0, -3)}y`
        : w.length > 3 && w.endsWith("s") && !w.endsWith("ss")
          ? w.slice(0, -1)
          : w,
    );
}

/** Removes markdown marks and links so passages are plain, safe text. */
export const plain = (line: string) =>
  line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(https?:\/\/|data:|javascript:)\S*/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\*\*|__|`|^\s*#{1,6}\s*|^\s*>\s*/g, "")
    .trim();

export function passages(task: Task): Passage[] {
  const out: Passage[] = [];
  let heading = "";
  const add = (raw: string, listItem = false) => {
    const marker = /^\s*(\d+[.)]|[-*•])\s+/;
    const isList = listItem || marker.test(raw);
    const line = plain(raw.replace(marker, ""));
    if (!line) return;
    const parts = isList ? [line] : line.split(/(?<=[.!?])\s+(?=[\p{Lu}\d])/u);
    for (const part of parts)
      out.push({ id: out.length, text: part.slice(0, 400), heading, listItem: isList });
  };
  for (const block of task.blocks) {
    if (block.type === "heading") heading = plain(block.text);
    else if (block.type === "text")
      for (const line of separateCode(block.text)
        .filter((r) => !r.code)
        .flatMap((r) => r.text.split("\n"))) {
        const title = /^\s*#{1,6}\s+(.*)/.exec(line);
        if (title) heading = plain(title[1]!);
        else add(line);
      }
    else if (block.type === "checklist") for (const item of block.items) add(item.text, true);
    else if (block.type === "table")
      for (const row of block.rows) {
        const used = block.columns.filter((c) => c.type !== "image" && row.cells[c.id]?.trim());
        const columns = used.map((c) => c.name),
          values = used.map((c) => plain(row.cells[c.id]!));
        if (values.length)
          out.push({
            id: out.length,
            text: columns
              .map((c, i) => `${c}: ${values[i]}`)
              .join("; ")
              .slice(0, 400),
            heading,
            listItem: true,
            row: { table: block.name, columns, values },
          });
      }
    // Code is left out: it is not prose to summarise or quiz on.
  }
  return out;
}

/** BM25 score of each passage for the query. Zero means no shared words. */
export function rank(list: Passage[], query: string): { passage: Passage; score: number }[] {
  const docs = list.map((p) => words(`${p.heading} ${p.text}`));
  const average = docs.reduce((n, d) => n + d.length, 0) / (docs.length || 1) || 1;
  const terms = [...new Set(words(query))];
  // Counted once, not once per passage, so large notes stay quick.
  const sets = docs.map((d) => new Set(d));
  const containingAll = new Map(terms.map((t) => [t, sets.filter((d) => d.has(t)).length]));
  return list
    .map((passage, i) => {
      const doc = docs[i]!;
      let score = 0;
      for (const term of terms) {
        const count = doc.filter((w) => w === term).length;
        if (!count) continue;
        const containing = containingAll.get(term)!;
        const idf = Math.log(1 + (docs.length - containing + 0.5) / (containing + 0.5));
        score += (idf * count * 2.2) / (count + 1.2 * (0.25 + (0.75 * doc.length) / average));
      }
      return { passage, score };
    })
    .sort((a, b) => b.score - a.score || a.passage.id - b.passage.id);
}

/** Hybrid search: merges keyword (BM25) and meaning (embedding) rankings. Returns best first. */
export async function hybrid(
  texts: string[],
  query: string,
): Promise<{ order: number[]; semantic: boolean }> {
  const keyword = rank(
    texts.map((text, id) => ({ id, text, heading: "", listItem: false })),
    query,
  ).filter((r) => r.score > 0);
  const meaning = await similarity(query, texts);
  const fused = texts.map(() => 0);
  keyword.forEach((r, i) => (fused[r.passage.id]! += 1 / (10 + i)));
  meaning
    ?.map((score, id) => ({ score, id }))
    .sort((a, b) => b.score - a.score)
    .forEach((r, i) => (fused[r.id]! += 1 / (10 + i)));
  return {
    order: texts.map((_, i) => i).sort((a, b) => fused[b]! - fused[a]! || a - b),
    semantic: !!meaning,
  };
}
