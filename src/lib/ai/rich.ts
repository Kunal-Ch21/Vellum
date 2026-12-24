/** Turns a reply written in Markdown into note blocks, so it looks the way it would in a note. */
import { makeColumn, makeRow, uid } from "@/lib/blocks";
import { makeChecklist } from "@/lib/structured";
import type { Block } from "@/types/board";

const cellsOf = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, "|"));
const RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const TASK = /^\s*(?:[-*]\s*)?\[([ xX])\]\s+(.*)$/;

export function richBlocks(message: string): Block[] {
  const lines = message.split("\n");
  const out: Block[] = [];
  let prose: string[] = [];
  const flush = () => {
    const text = prose.join("\n").trim();
    if (text) out.push({ id: uid(), type: "text", text });
    prose = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = line.match(/^\s*```(?!\{)\s*([\w+#-]*)\s*$/);
    if (fence) {
      flush();
      const code: string[] = [];
      while (++i < lines.length && !/^\s*```\s*$/.test(lines[i]!)) code.push(lines[i]!);
      out.push({
        id: uid(),
        type: "code",
        language: fence[1]!.toLowerCase() || "text",
        code: code.join("\n"),
      });
    } else if (line.includes("|") && RULE.test(lines[i + 1] ?? "")) {
      flush();
      const columns = cellsOf(line).map((name) => makeColumn(name));
      const rows = [];
      for (i += 2; i < lines.length && lines[i]!.includes("|"); i++) {
        const values = cellsOf(lines[i]!);
        const row = makeRow(columns);
        columns.forEach((c, j) => (row.cells[c.id] = values[j] ?? ""));
        rows.push(row);
      }
      i--;
      out.push({ id: uid(), type: "table", name: "", columns, rows, variables: [] });
    } else if (TASK.test(line)) {
      flush();
      const items = [];
      for (; i < lines.length && TASK.test(lines[i]!); i++) {
        const [, mark, text] = lines[i]!.match(TASK)!;
        items.push({ id: uid("i"), text: text!, checked: mark !== " " });
      }
      i--;
      out.push({ ...makeChecklist(uid()), title: "", items });
    } else prose.push(line);
  }
  flush();
  return out;
}
