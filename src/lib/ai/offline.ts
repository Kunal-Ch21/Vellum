import { replaceInBlock } from "./replace";
/** Offline mode: organises and quotes your own words. It never writes new facts. */
import { blocksToText } from "@/lib/blocks";
import type { Block, Task } from "@/types/board";
import type { Context } from "./agent";
import { guessLanguage, separateCode } from "./code";
import { dot, vectors } from "./embed";
import type { BlockSpec, Operation } from "./protocol";
import { flowchart, parseReply } from "./protocol";
import { hybrid, passages, rank, words, type Passage } from "./retrieval";

export type OfflineResult = { message: string; operations: Operation[] };

export const PRESETS = {
  note: [
    "Summarize",
    "Key points",
    "Quiz me (10 questions)",
    "Quiz me (20 questions)",
    "Fill in the blanks",
    "Flashcards table",
    "Study checklist",
    "Make a table",
    "Make a chart",
    "Make algorithm blocks",
    "Put the code into code blocks",
    "Move the code to the bottom",
  ],
  many: [
    "Combine into one note",
    "Summarize into one note",
    "Summarize each note",
    "Quiz me into one note",
  ],
  canvas: [
    "Organize canvas by topic",
    "Connect related notes",
    "Group by status",
    "Group by priority",
    "Group by tag",
    "Arrange as a tree",
    "Arrange as a grid",
  ],
};

const say = (message: string): OfflineResult => ({ message, operations: [] });
const titled = (t: Task) => t.title || "Untitled";

/** Most important passages, in note order (word-frequency scoring with repeat removal). */
function keyPoints(list: Passage[], count: number): Passage[] {
  const frequency = new Map<string, number>();
  for (const p of list)
    for (const w of new Set(words(p.text))) frequency.set(w, (frequency.get(w) ?? 0) + 1);
  const scored = list
    .map((p) => {
      const w = [...new Set(words(p.text))];
      const score =
        w.reduce((n, x) => n + frequency.get(x)!, 0) / Math.sqrt(w.length || 1) +
        (p.id < 2 ? 1 : 0);
      return { p, w, score: w.length < 3 ? score / 3 : score };
    })
    .sort((a, b) => b.score - a.score);
  const chosen: typeof scored = [];
  for (const s of scored) {
    if (chosen.length >= count) break;
    if (!chosen.some((c) => s.w.filter((x) => c.w.includes(x)).length > 0.7 * s.w.length))
      chosen.push(s);
  }
  return chosen.map((s) => s.p).sort((a, b) => a.id - b.id);
}

/** Groups list items under the words they share most. */
function themes(list: Passage[]): { name: string; items: Passage[] }[] {
  const generic = new Set(["program", "list", "basic", "implementation", "operation", "end"]);
  const left = new Set(list);
  const out: { name: string; items: Passage[] }[] = [];
  while (left.size && out.length < 5) {
    const count = new Map<string, Passage[]>();
    for (const p of left)
      for (const w of new Set(words(p.text)))
        if (!generic.has(w)) count.set(w, [...(count.get(w) ?? []), p]);
    const best = [...count].sort((a, b) => b[1].length - a[1].length)[0];
    if (!best || best[1].length < 3) break;
    out.push({ name: best[0][0]!.toUpperCase() + best[0].slice(1), items: best[1] });
    best[1].forEach((p) => left.delete(p));
  }
  if (left.size) out.push({ name: out.length ? "Other" : "Items", items: [...left] });
  return out;
}

/** Headings in the note are better groups than guessed words. */
function sections(list: Passage[]) {
  const by = new Map<string, Passage[]>();
  for (const p of list) by.set(p.heading, [...(by.get(p.heading) ?? []), p]);
  return by.size > 1
    ? [...by].map(([name, items]) => ({ name: name || "General", items }))
    : themes(list);
}

function definitions(list: Passage[]): { term: string; meaning: string }[] {
  const out: { term: string; meaning: string }[] = [];
  for (const p of list) {
    if (p.row) continue;
    const match =
      /^([^:—–.!?]{2,60}?)\s*(?::|—|–| - )\s*(.{8,})$/.exec(p.text) ??
      /^((?:An? |The )?[\p{L}\p{N} ()+#-]{2,50}?) (?:is|are|means|refers to|follows|stores?) (.{8,})$/iu.exec(
        p.text,
      );
    if (
      match &&
      !/^(it|this|that|they|there|these|he|she|we|you|answers?|note)$/i.test(match[1]!.trim())
    )
      out.push({ term: match[1]!.trim(), meaning: p.text });
  }
  return out;
}

interface Question {
  q: string;
  a: string;
}

/** Questions of several kinds, mixed so one kind does not fill the quiz. */
function questions(task: Task, all: Passage[], count: number, only?: "blank"): Question[] {
  const rows: Question[] = [];
  const listing: Question[] = [];
  for (const block of task.blocks) {
    if (block.type !== "table") continue;
    const own = all.filter((p) => p.row?.table === block.name);
    for (const p of own) {
      const { columns, values } = p.row!;
      for (let i = 1; i < values.length; i++)
        rows.push({
          q: `For “${values[0]}”, what is the ${columns[i]!.toLowerCase()}?`,
          a: values[i]!,
        });
    }
    for (const p of own.slice(0, 6)) {
      const { columns, values } = p.row!;
      if (values.length > 1)
        rows.push({
          q: `Which ${columns[0]!.toLowerCase()} has ${columns.at(-1)!.toLowerCase()} “${values.at(-1)}”?`,
          a: values[0]!,
        });
    }
  }
  const prose = all.filter((p) => !p.row);
  const defs = definitions(prose).map((d) => ({
    q: `What is meant by “${d.term}”?`,
    a: d.meaning,
  }));
  const groups = new Map<string, string[]>();
  for (const p of prose)
    if (p.listItem && p.heading) groups.set(p.heading, [...(groups.get(p.heading) ?? []), p.text]);
  for (const [name, items] of groups)
    if (items.length > 1)
      listing.push({ q: `Name the ${items.length} items under “${name}”.`, a: items.join(", ") });
  const frequency = new Map<string, number>();
  for (const p of all)
    for (const w of new Set(words(p.text))) frequency.set(w, (frequency.get(w) ?? 0) + 1);
  const blanks: Question[] = [];
  for (const p of prose) {
    const parts = p.text.split(/\s+/);
    if (parts.length < 3) continue;
    // Blank the most distinctive word that carries meaning.
    const pick = parts
      .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, ""))
      .filter((w) => w.length > 3 && words(w).length)
      .sort(
        (a, b) =>
          (frequency.get(words(b)[0]!) ?? 0) - (frequency.get(words(a)[0]!) ?? 0) ||
          b.length - a.length,
      )[0];
    if (pick) blanks.push({ q: `Fill in the blank: ${p.text.replace(pick, "_____")}`, a: pick });
  }
  const recall: Question[] = prose
    .filter((p) => p.listItem && words(p.text).length > 1)
    .map((p) => ({
      q: `Explain or write: ${p.text.replace(/[.]$/, "")}`,
      a: p.heading ? `See “${p.heading}” in your note.` : "See your note.",
    }));
  const pools = only === "blank" ? [blanks] : [defs, rows, blanks, listing, recall];
  const out: Question[] = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < count && pools.some((p) => p.length > i); i++)
    for (const pool of pools) {
      const item = pool[i];
      if (item && out.length < count && !seen.has(item.q)) {
        seen.add(item.q);
        out.push(item);
      }
    }
  return out;
}

const checklist = (title: string, items: string[]): BlockSpec => ({
  type: "checklist",
  title,
  items: items.slice(0, 60),
});

function summary(task: Task, all: Passage[], short: boolean): BlockSpec[] {
  const prose = all.filter((p) => !p.row);
  const listed = prose.filter((p) => p.listItem);
  const lines: string[] = [];
  const headings = task.blocks.flatMap((b) => (b.type === "heading" && b.text ? [b.text] : []));
  if (headings.length > 1 && !short) lines.push(`Covers: ${headings.join(", ")}.`, "");
  if (listed.length >= 5 && listed.length / (prose.length || 1) > 0.6)
    for (const g of sections(listed))
      lines.push(
        `- ${g.name} (${g.items.length}): ${g.items
          .slice(0, 4)
          .map((p) => p.text)
          .join(", ")}${g.items.length > 4 ? ", …" : ""}`,
      );
  else
    for (const p of keyPoints(
      prose,
      Math.min(short ? 5 : 8, Math.max(2, Math.ceil(prose.length / 3))),
    ))
      lines.push(`- ${p.text}`);
  for (const block of task.blocks) {
    if (block.type === "table")
      lines.push(
        `- Table “${block.name}”: ${block.rows.length} rows of ${block.columns.map((c) => c.name).join(", ")}.`,
      );
    if (block.type === "algorithm" || block.type === "structure")
      lines.push(`- Diagram: ${block.title}.`);
  }
  const code = task.blocks.filter((b) => b.type === "code").length;
  if (code) lines.push(`- Also contains ${code} code block${code > 1 ? "s" : ""}.`);
  return lines.length
    ? [
        { type: "heading", text: short ? "Key points" : "Summary" },
        { type: "text", text: lines.join("\n") },
      ]
    : [];
}

/** Blocks for one note, or a message explaining why it cannot be done offline. */
function study(task: Task, request: string): { message: string; blocks: BlockSpec[] } | string {
  const all = passages(task);
  if (all.length < 2) return `“${titled(task)}” has too little text to work with offline.`;
  const prose = all.filter((p) => !p.row);
  const listed = prose.filter((p) => p.listItem);
  const asked = Number(/(\d+)/.exec(request)?.[1] ?? 10);
  const count = Math.min(40, Math.max(3, asked));

  if (/flash ?card/i.test(request)) {
    const made = questions(task, all, /\d/.test(request) ? count : 20);
    return made.length
      ? {
          message: `Made ${made.length} flashcards.`,
          blocks: [
            {
              type: "table",
              name: "Flashcards",
              columns: ["Question", "Answer"],
              rows: made.map((m) => [m.q, m.a]),
            },
          ],
        }
      : "I could not find enough facts for flashcards.";
  }
  if (/quiz|question|test me|blank|mcq|viva/i.test(request)) {
    const made = questions(task, all, count, /blank/i.test(request) ? "blank" : undefined);
    if (!made.length) return "I could not find enough facts for a quiz.";
    return {
      message: `Made ${made.length} question${made.length === 1 ? "" : "s"} from your note${made.length < count ? " (that is all it has material for)" : ""}.`,
      blocks: [
        { type: "heading", text: "Practice questions" },
        checklist(
          "Try without looking",
          made.map((m) => m.q),
        ),
        { type: "heading", text: "Answers" },
        { type: "text", text: made.map((m, i) => `${i + 1}. ${m.a}`).join("\n") },
      ],
    };
  }
  if (/table|tabular/i.test(request)) {
    const found = definitions(prose);
    const rows = found.length
      ? found.map((d) => [d.term, d.meaning])
      : listed.map((p, i) => [String(i + 1), p.text]);
    return rows.length > 1
      ? {
          message: "Made a table from your note.",
          blocks: [
            {
              type: "table",
              name: "From this note",
              columns: found.length ? ["Term", "Details"] : ["No.", "Item"],
              rows,
            },
          ],
        }
      : "Offline mode can only make a table from lists or definitions already in the note.";
  }
  if (/study|revis|check ?list|plan|to.?do/i.test(request)) {
    const items =
      listed.length >= 5
        ? sections(listed)
        : [
            {
              name: "To revise",
              items: keyPoints(
                all.filter((p) => !p.row),
                12,
              ),
            },
          ];
    const tables = task.blocks.flatMap((b) =>
      b.type === "table"
        ? [
            checklist(
              b.name,
              all
                .filter((p) => p.row?.table === b.name)
                .map((p) => p.row!.values.slice(0, 2).join(" – ")),
            ),
          ]
        : [],
    );
    return {
      message: "Made a revision checklist from your note.",
      blocks: [
        { type: "heading", text: "Revision plan" },
        ...items
          .filter((g) => g.items.length)
          .map((g) =>
            checklist(
              `${g.name} (${g.items.length})`,
              g.items.map((p) => p.text),
            ),
          ),
        ...tables.filter((t) => t.type === "checklist" && t.items.length),
      ],
    };
  }
  const short = /key ?points|tl;?dr|gist|short/i.test(request);
  const blocks = summary(task, all, short);
  return blocks.length
    ? { message: "Summary built from your note's own words.", blocks }
    : "There is nothing to summarise in this note.";
}

const TYPE_WORDS: [RegExp, Block["type"]][] = [
  [/\bheading\b|\btitle\b|\bsection\b/i, "heading"],
  [/\bcode\b|\bprogram\b/i, "code"],
  [/\btable\b/i, "table"],
  [/\bcheck ?list\b/i, "checklist"],
  [/\bchart\b/i, "chart"],
  [/\bgraph\b|\bplot\b/i, "graph"],
  [/\balgorithm\b|\bflow ?chart\b/i, "algorithm"],
  [/\b(data )?structure\b|\bdiagram\b/i, "structure"],
  [/\bimages?\b|\bpicture\b|\bphoto\b/i, "image"],
  [/\btext\b|\bparagraph\b/i, "text"],
];

/** Finds the block the user described: by number, by type, or by meaning. */
async function findBlock(task: Task, phrase: string, skip = -1): Promise<number> {
  const numbered =
    /\b(?:block\s*(?:no\.?|number|#)?\s*|b)(\d+)\b/i.exec(phrase) ?? /^\s*#?(\d+)\s*$/.exec(phrase);
  if (numbered) return task.blocks[Number(numbered[1]) - 1] ? Number(numbered[1]) - 1 : -1;
  const type = TYPE_WORDS.find(([pattern]) => pattern.test(phrase));
  let candidates = task.blocks.map((_, i) => i).filter((i) => i !== skip);
  if (type) candidates = candidates.filter((i) => task.blocks[i]!.type === type[1]);
  if (!candidates.length) return -1;
  if (/\blast\b/i.test(phrase)) return candidates.at(-1)!;
  if (/\bfirst\b/i.test(phrase)) return candidates[0]!;
  if (/\bsecond\b/i.test(phrase)) return candidates[1] ?? -1;
  const rest = (type ? phrase.replace(type[0], "") : phrase)
    .replace(/\b(the|block|heading|section|my|of|with|about|that|one|a|an)\b/gi, " ")
    .trim();
  if (!rest) return candidates[0]!;
  const texts = candidates.map((i) => blocksToText([task.blocks[i]!]));
  const found = await hybrid(texts, rest);
  const best = found.order[0]!;
  const shares =
    rank([{ id: 0, text: texts[best]!, heading: "", listItem: false }], rest)[0]!.score > 0;
  return shares || found.semantic || type ? candidates[best]! : -1;
}

async function move(task: Task, request: string): Promise<OfflineResult | null> {
  const match =
    /^\s*(?:please\s+)?(?:move|put|shift|place|bring|send)\s+(.+?)\s+(?:to\s+(?:the\s+)?(top|bottom|start|end|beginning)|(above|below|before|after|under|beneath|over)\s+(.+?))\s*[.!]?$/i.exec(
      request,
    );
  if (!match) return null;
  const [, what, edge, side, anchor] = match;
  const from = await findBlock(task, what!);
  if (from < 0)
    return say(`I could not tell which block you mean by “${what}”. You can say “block 3”.`);
  if (edge)
    return {
      message: `Move block ${from + 1} to the ${/top|start|beginning/i.test(edge) ? "top" : "bottom"}.`,
      operations: [
        {
          op: "move",
          id: `n1.b${from + 1}`,
          position: /top|start|beginning/i.test(edge) ? "start" : "end",
        },
      ],
    };
  const to = await findBlock(task, anchor!, from);
  if (to < 0) return say(`I could not find “${anchor}”. You can say “block 3”.`);
  const after = /below|after|under|beneath/i.test(side!);
  return {
    message: `Move block ${from + 1} ${after ? "below" : "above"} block ${to + 1}.`,
    operations: [
      {
        op: "move",
        id: `n1.b${from + 1}`,
        ...(after ? { after: `n1.b${to + 1}` } : { before: `n1.b${to + 1}` }),
      },
    ],
  };
}

/** Numbered steps written as text or code, grouped under the nearest title line. */
export function findAlgorithms(text: string): { title: string; steps: string[] }[] {
  const out: { title: string; steps: string[] }[] = [];
  let title = "";
  let open = false;
  for (const raw of text.split("\n")) {
    const step = /^\s*(?:\d+[.)]|step\s*\d+\s*[:.)-])\s+(.*)/i.exec(raw);
    const sub = /^\s+(?:[a-z][.)]|[-*•])\s+(.*)/i.exec(raw);
    if (step) {
      if (!open || /^\s*(?:1[.)]|step\s*1\b)/i.test(raw)) {
        out.push({ title: title || `Algorithm ${out.length + 1}`, steps: [] });
        open = true;
      }
      out.at(-1)!.steps.push(step[1]!.trim());
    } else if (sub && open) out.at(-1)!.steps.push(sub[1]!.trim());
    else if (raw.trim()) {
      title = raw
        .replace(/^[\s#=*\-/]+|[\s=*\-/:]+$/g, "")
        .replace(/^algorithm\s*\d*\s*[:.)-]\s*/i, "")
        .slice(0, 80);
      open = false;
    }
  }
  return out.filter((a) => a.steps.length > 1);
}

function algorithms(task: Task, request: string): OfflineResult {
  const operations: Operation[] = [];
  let total = 0;
  task.blocks.forEach((block, i) => {
    const source = block.type === "text" ? block.text : block.type === "code" ? block.code : "";
    const found = findAlgorithms(source);
    if (!found.length) return;
    total += found.length;
    const blocks: BlockSpec[] = found.map((a) => ({
      type: "diagram",
      block: flowchart(a.title, [
        "Start",
        ...a.steps.slice(0, 57).map((s) => s.slice(0, 200)),
        "End",
      ]),
    }));
    // A code block holding only written steps was never real code, so it is replaced.
    const replace =
      block.type === "code" && /not|replace|instead|convert|into|change/i.test(request);
    operations.push(
      replace
        ? { op: "update", id: `n1.b${i + 1}`, blocks }
        : { op: "add", after: `n1.b${i + 1}`, blocks },
    );
  });
  return operations.length
    ? {
        message: `Made ${total} algorithm block${total === 1 ? "" : "s"} from your numbered steps.`,
        operations,
      }
    : say("I found no numbered steps (1. 2. 3.) to build an algorithm block from.");
}

function chart(task: Task, request: string): OfflineResult {
  const fn = /(?:y\s*=|f\(x\)\s*=)\s*([^,;]+)/i.exec(request)?.[1];
  if (fn) {
    try {
      // The same checks used for model replies apply to the typed function.
      return {
        message: "Added a graph.",
        operations: [{ op: "add", blocks: [{ type: "graph", block: graphOf(fn.trim()) }] }],
      };
    } catch {
      return say("I could not read that function. Try something like y = x^2 + 1.");
    }
  }
  const kind = /pie|donut|line|area|radar|scatter/i.exec(request)?.[0]?.toLowerCase() ?? "bar";
  for (const [i, block] of task.blocks.entries()) {
    if (block.type !== "table") continue;
    const value = block.columns.find(
      (c) =>
        block.rows.some((r) => r.cells[c.id]?.trim()) &&
        block.rows.every((r) => !r.cells[c.id]?.trim() || Number.isFinite(Number(r.cells[c.id]))),
    );
    if (value)
      return {
        message: `Added a ${kind} chart of “${value.name}” from “${block.name}”.`,
        operations: [
          {
            op: "add",
            after: `n1.b${i + 1}`,
            blocks: [
              {
                type: "chart",
                kind: kind as never,
                title: value.name,
                table: block.name,
                value: value.name,
              },
            ],
          },
        ],
      };
  }
  const listed = passages(task).filter((p) => p.listItem && !p.row);
  const groups = listed.length >= 4 ? sections(listed) : [];
  if (groups.length < 2)
    return say(
      "A chart needs numbers. Add a table with a number column, or a list under two or more headings.",
    );
  return {
    message: "Added a chart counting the items in each group, with its table.",
    operations: [
      {
        op: "add",
        blocks: [
          {
            type: "table",
            name: "Items per group",
            columns: ["Group", "Items"],
            rows: groups.map((g) => [g.name, String(g.items.length)]),
          },
          {
            type: "chart",
            kind: kind as never,
            title: "Items per group",
            table: "Items per group",
          },
        ],
      },
    ],
  };
}

function graphOf(expr: string) {
  const reply = parseReply({
    text: JSON.stringify({
      operations: [{ op: "add", block: { type: "graph", functions: [expr] } }],
    }),
    truncated: false,
  });
  if (!reply.ok) throw new Error(reply.reason);
  const op = reply.operations[0]!;
  const spec = op.op === "add" ? op.blocks[0] : null;
  if (spec?.type !== "graph") throw new Error("No graph");
  return spec.block;
}

/** Groups notes whose meaning (or, without the model, words) is close. */
async function cluster(notes: Task[]): Promise<number[][]> {
  const texts = notes.map((t) => `${t.title}. ${blocksToText(t.blocks).slice(0, 600)}`);
  const found = await vectors(texts);
  const bags = texts.map((t) => new Set(words(t)));
  const alike = (a: number, b: number) =>
    found
      ? dot(found[a]!, found[b]!)
      : [...bags[a]!].filter((w) => bags[b]!.has(w)).length /
        (Math.min(bags[a]!.size, bags[b]!.size) || 1);
  const limit = found ? 0.63 : 0.2; // measured on bge-small: unrelated notes score 0.4-0.6
  const groups = notes.map((_, i) => [i]);
  for (;;) {
    let best = limit,
      pair: [number, number] | null = null;
    for (let i = 0; i < groups.length; i++)
      for (let j = i + 1; j < groups.length; j++) {
        const score =
          groups[i]!.reduce((n, a) => n + groups[j]!.reduce((m, b) => m + alike(a, b), 0), 0) /
          (groups[i]!.length * groups[j]!.length);
        if (score > best) {
          best = score;
          pair = [i, j];
        }
      }
    if (!pair) return groups.sort((a, b) => b.length - a.length);
    groups[pair[0]]!.push(...groups[pair[1]]!);
    groups.splice(pair[1], 1);
  }
}

async function canvas(context: Context, request: string): Promise<OfflineResult> {
  const all = [...context.selected, ...context.others];
  const notes = context.selected.length > 1 ? context.selected : all;
  if (notes.length < 2) return say("There are not enough notes to organise.");
  const ref = (t: Task) => `n${all.indexOf(t) + 1}`;
  const names = (list: Task[]) => list.map(titled).join(", ");
  const plain = /tree|radial|grid|horizontal/i.exec(request)?.[0]?.toLowerCase();
  const field = /status|priority|tag/i.exec(request)?.[0]?.toLowerCase();
  if (field) {
    const groups = new Map<string, Task[]>();
    for (const t of notes) {
      const key =
        field === "tag"
          ? (t.tags[0]?.name ?? "No tag")
          : field === "status"
            ? t.status
            : t.priority;
      groups.set(key, [...(groups.get(key) ?? []), t]);
    }
    return {
      message: `Grouped by ${field}:\n${[...groups].map(([k, list]) => `• ${k}: ${names(list)}`).join("\n")}`,
      operations: [
        { op: "arrange", layout: "columns", groups: [...groups.values()].map((l) => l.map(ref)) },
      ],
    };
  }
  if (plain && !/connect|topic|related/i.test(request))
    return {
      message: `Arrange ${notes.length} notes as a ${plain} layout.`,
      operations: [{ op: "arrange", layout: plain as "tree" }],
    };
  const groups = (await cluster(notes)).map((g) => g.map((i) => notes[i]!));
  const related = groups.filter((g) => g.length > 1);
  const links: Operation[] = related.flatMap((g) =>
    g.slice(1).map((t): Operation => ({ op: "connect", from: ref(g[0]!), to: ref(t) })),
  );
  const described = groups.map((g, i) => `• Group ${i + 1}: ${names(g)}`).join("\n");
  if (/connect|link/i.test(request))
    return links.length
      ? {
          message: `Connect notes that look related:\n${described}`,
          operations: [
            ...links,
            { op: "arrange", layout: plain === "horizontal" ? "horizontal" : "tree" },
          ],
        }
      : say("I found no clearly related notes to connect.");
  return {
    message: `Grouped by topic:\n${described}`,
    operations: [{ op: "arrange", layout: "columns", groups: groups.map((g) => g.map(ref)) }],
  };
}

/** "replace X with Y [from block 2 to 5 | in block 3 | under the Sorting heading]". */
export function replaceRequest(request: string, task: Task): Operation | string | null {
  let rest = request.trim().replace(/[.!]$/, "");
  const range: { from?: string; to?: string } = {};
  const take = (pattern: RegExp, use: (m: RegExpMatchArray) => void) => {
    const found = rest.match(pattern);
    if (!found) return;
    use(found);
    rest = rest.replace(pattern, "").trim();
  };
  take(
    /\s*\b(?:only\s+)?(?:from|between) blocks? (\d+) (?:to|and|until|through|-) (?:block )?(\d+)\b/i,
    (m) => {
      range.from = `b${m[1]}`;
      range.to = `b${m[2]}`;
    },
  );
  take(/\s*\bfrom block (\d+) (?:onwards?|to the end)\b/i, (m) => (range.from = `b${m[1]}`));
  take(/\s*\b(?:(?:up )?to|until) block (\d+)$/i, (m) => (range.to = `b${m[1]}`));
  take(/\s*\b(?:only )?in block (\d+)\b/i, (m) => (range.from = range.to = `b${m[1]}`));
  let section = "";
  take(
    /\s*\b(?:only )?(?:under|in) (?:the )?["“]?(.+?)["”]? (?:heading|section)$/i,
    (m) => (section = m[1]!),
  );
  const wholeWord = /\b(whole|exact) words?( only)?\b/i.test(rest);
  const matchCase = /\b(match(ing)? case|case[- ]sensitive)\b/i.test(rest);
  rest = rest
    .replace(
      /\s*\b(whole|exact) words?( only)?\b|\s*\b(match(ing)? case|case[- ]sensitive)\b/gi,
      "",
    )
    .replace(/\s+(everywhere|in (this|the) note)$/i, "")
    .trim();
  const quoted = rest.match(
    /\b(?:replace|change|rename|swap)\b[^"“]*["“](.+?)["”]\s*\b(?:with|to|by|into)\b\s*["“](.*?)["”]$/i,
  );
  const plain = rest.match(
    /^(?:please\s+)?(?:replace|(?:change|rename) (?:all|every))\s+(?:all\s+|every\s+)?(?:the\s+)?(?:words?\s+)?(.+?)\s+(?:with|to|by)\s+(.+)$/i,
  );
  const found = quoted ?? plain;
  if (!found) return null;
  if (section) {
    const start = task.blocks.findIndex(
      (b) => b.type === "heading" && b.text.toLowerCase().includes(section.toLowerCase()),
    );
    if (start < 0) return `I could not find a heading called “${section}”.`;
    const next = task.blocks.findIndex((b, i) => i > start && b.type === "heading");
    range.from = `b${start + 1}`;
    range.to = `b${next < 0 ? task.blocks.length : next}`;
  }
  for (const ref of [range.from, range.to])
    if (ref && !task.blocks[Number(ref.slice(1)) - 1])
      return `This note has ${task.blocks.length} blocks, so there is no block ${ref.slice(1)}.`;
  return {
    op: "replace",
    find: found[1]!,
    with: found[2]!,
    ...(range.from ? { from: `n1.${range.from}` } : {}),
    ...(range.to ? { to: `n1.${range.to}` } : {}),
    ...(wholeWord ? { wholeWord } : {}),
    ...(matchCase ? { matchCase } : {}),
  };
}

export async function offlineReply(request: string, context: Context): Promise<OfflineResult> {
  const { selected } = context;
  const task = selected[0];
  if (task && /\b(replace|change|rename|swap)\b/i.test(request)) {
    const found = replaceRequest(request, task);
    if (typeof found === "string") return say(found);
    if (found && found.op === "replace") {
      const where = selected.length > 1 && !found.from ? { note: "all" } : {};
      const notes = found.from ? [task] : selected;
      const hits = notes.some((t) => t.blocks.some((b) => replaceInBlock(b, found).count));
      return hits
        ? {
            message: `Replace “${found.find}” with “${found.with}”. Check it, then apply.`,
            operations: [{ ...found, ...where }],
          }
        : say(`I could not find “${found.find}” in your note.`);
    }
  }
  const canvasWords =
    /canvas|organi[sz]e|connect|cluster|group (by|my|the|these)|arrange|layout|mind ?map/i;
  if (canvasWords.test(request) && !/\bblock/i.test(request)) return canvas(context, request);
  if (!task)
    return say("Choose one or more notes with “+ Notes”, or ask me to organise the canvas.");

  if (selected.length > 1) {
    const one =
      /one|single|combin|merge|new note|together/i.test(request) && !/each/i.test(request);
    if (
      /combin|merge/i.test(request) ||
      (one && !/summar|quiz|question|key|study|table|card/i.test(request))
    )
      return {
        message: `Combine ${selected.length} notes into a new note. The originals stay as they are.`,
        operations: [
          {
            op: "new_note",
            title: `Combined: ${selected.map(titled).join(" + ")}`.slice(0, 200),
            blocks: selected.flatMap((t, n): BlockSpec[] => [
              { type: "heading", text: titled(t) },
              ...t.blocks.map((_, i): BlockSpec => ({ type: "copy", id: `n${n + 1}.b${i + 1}` })),
            ]),
          },
        ],
      };
    const results = selected.map((t) => study(t, request.replace(/\b(into|in) one note\b/i, "")));
    const done = results.flatMap((r, n) =>
      typeof r === "string" ? [] : [{ n, blocks: r.blocks }],
    );
    if (!done.length) return say(results.find((r) => typeof r === "string") as string);
    return one
      ? {
          message: `Collected from ${done.length} notes into a new note.`,
          operations: [
            {
              op: "new_note",
              title: `From ${done.length} notes`,
              blocks: done.flatMap((d): BlockSpec[] => [
                { type: "heading", text: titled(selected[d.n]!) },
                ...d.blocks,
              ]),
            },
          ],
        }
      : {
          message: `Added to each of ${done.length} notes.`,
          operations: done.map((d): Operation => ({
            op: "add",
            note: `n${d.n + 1}`,
            blocks: d.blocks,
          })),
        };
  }

  const moved = await move(task, request);
  if (moved) return moved;
  if (/code ?block|(in|into|as|to) (a )?code/i.test(request)) {
    const operations: Operation[] = [];
    task.blocks.forEach((block, i) => {
      if (block.type !== "text") return;
      const parts = separateCode(block.text);
      if (!parts.some((p) => p.code)) return;
      operations.push({
        op: "update",
        id: `n1.b${i + 1}`,
        blocks: parts.map((p) =>
          p.code
            ? {
                type: "code",
                language: guessLanguage(p.text),
                code: p.text.replace(/```\w*\n?/g, ""),
              }
            : { type: "text", text: p.text.trim() },
        ),
      });
    });
    return operations.length
      ? { message: "Moved the code in your text into code blocks.", operations }
      : say("I could not find code typed as ordinary text in this note.");
  }
  if (/algorithm|flow ?chart/i.test(request)) return algorithms(task, request);
  if (/\bchart\b|\bgraph\b|\bplot\b|y\s*=/i.test(request)) return chart(task, request);
  if (
    /summar|overview|key ?points|tl;?dr|gist|short|quiz|question|test me|blank|mcq|viva|flash ?card|table|tabular|study|revis|check ?list|plan|to.?do/i.test(
      request,
    )
  ) {
    const result = study(task, request);
    return typeof result === "string"
      ? say(result)
      : { message: result.message, operations: [{ op: "add", blocks: result.blocks }] };
  }

  // Anything else is a search over the note; the answer stays in the chat.
  const all = passages(task);
  if (!all.length) return say("This note has no text to search. Pick a preset above.");
  const found = await hybrid(
    all.map((p) => `${p.heading} ${p.text}`),
    request,
  );
  const matches = found.semantic
    ? found.order.slice(0, 5).map((i) => all[i]!)
    : rank(all, request)
        .filter((r) => r.score > 0)
        .slice(0, 5)
        .map((r) => r.passage);
  return say(
    matches.length
      ? `Closest parts of your note:\n${matches.map((p) => `• ${p.text}`).join("\n")}`
      : "Nothing in this note matches that. Offline mode cannot write new content; use a preset, Manual AI, or an API.",
  );
}
