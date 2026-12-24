import { beforeEach, describe, expect, it } from "vitest";
import { chatPrompt, pastePrompt, readPaste, runTurn, type Context } from "./agent";
import { historyRequest } from "./intent";
import { applyAiChange, revertAiChange } from "./board";
import { positionsFor } from "./canvas";
import { history, memory, type Chat } from "./chats";
import { separateCode } from "./code";
import { findAlgorithms, offlineReply, PRESETS } from "./offline";
import { applyOperations, parseReply, refs, type Operation } from "./protocol";
import { askProvider, requestBody, usage, validUrl, type Bridge, type Provider } from "./providers";
import { normalizeBlocks } from "@/lib/blocks";
import type { Block, Board, Task } from "@/types/board";

const note = (id: string, title: string, ...blocks: unknown[]) =>
  ({
    id,
    title,
    blocks,
    tags: [],
    status: "todo",
    priority: "low",
    deleted: false,
  }) as unknown as Task;
const text = (id: string, value: string) => ({ id, type: "text", text: value });
const heading = (id: string, value: string) => ({ id, type: "heading", text: value });
const table = {
  id: "tb",
  type: "table",
  name: "Scores",
  columns: [
    { id: "c1", name: "Subject", type: "text", options: [] },
    { id: "c2", name: "Marks", type: "number", options: [] },
  ],
  rows: [
    { id: "r1", cells: { c1: "Data Structures", c2: "91" } },
    { id: "r2", cells: { c1: "Operating Systems", c2: "84" } },
  ],
  variables: [],
};
const JAVA =
  "public class A {\n  public static void main(String[] a) {\n    System.out.println(1);\n  }\n}";
const context = (selected: Task[], others: Task[] = []): Context => ({
  selected,
  others,
  edges: [],
  memory: [],
  history: "",
});
const reply = (value: object) => parseReply({ text: JSON.stringify(value), truncated: false });
const run = (notes: Task[], operations: Operation[], editable?: string[]) => {
  const map = refs(notes);
  return applyOperations(notes, [], operations, map, editable ?? Object.keys(map));
};
const apply = (notes: Task[], value: object) => {
  const parsed = reply(value);
  if (!parsed.ok) throw new Error(parsed.reason);
  const result = run(notes, parsed.operations);
  if (!result.ok) throw new Error(result.reason);
  return result.changes;
};
const blocksOf = (notes: Task[], value: object) => apply(notes, value).edits[0]!.blocks;
const ids = (blocks: Block[]) => blocks.map((b) => b.id);
const offline = async (notes: Task[], request: string, others: Task[] = []) => {
  const result = await offlineReply(request, context(notes, others));
  const all = [...notes, ...others];
  const applied = result.operations.length ? run(all, result.operations) : null;
  if (applied && !applied.ok) throw new Error(applied.reason);
  return { ...result, changes: applied?.ok ? applied.changes : null };
};

describe("every block type", () => {
  const n = note("T1", "DS", text("x1", "Intro"));
  it("creates each type as a block the app itself accepts", () => {
    const made = blocksOf([n], {
      operations: [
        {
          op: "add",
          blocks: [
            { type: "heading", text: "H" },
            { type: "text", text: "T" },
            { type: "code", language: "Java", code: JAVA },
            { type: "checklist", title: "L", items: ["a", { text: "b", checked: true }] },
            { type: "table", name: "M", columns: ["k", "v"], rows: [["x", "=2"]] },
            { type: "chart", kind: "pie", title: "C", columns: ["k", "v"], rows: [["x", "2"]] },
            { type: "graph", title: "G", functions: ["y = x^2"] },
            { type: "algorithm", title: "Search", steps: ["Start", { label: "Found?" }, "End"] },
            { type: "structure", kind: "stack", title: "S", values: ["1", "2"] },
            {
              type: "structure",
              kind: "tree",
              title: "Tr",
              nodes: [{ label: "A" }, { label: "B", parent: "A" }],
            },
            {
              type: "structure",
              kind: "graph",
              title: "Gr",
              nodes: ["A", "B"],
              edges: [{ from: "A", to: "B" }],
            },
            { type: "structure", kind: "queue", title: "Q", values: ["1"] },
            {
              type: "structure",
              kind: "hash-table",
              title: "H",
              entries: [{ key: "a", value: "1" }],
            },
            { type: "structure", kind: "matrix", title: "Mx", matrix: [["1"]] },
          ],
        },
      ],
    }).slice(1);
    expect(() => normalizeBlocks(made, "", true)).not.toThrow();
    expect(made.map((b) => b.type)).toContain("algorithm");
    const chart = made.find((b) => b.type === "chart")!;
    expect(chart.type === "chart" && made.some((b) => b.id === chart.tableId)).toBe(true);
    expect(JSON.stringify(made)).not.toContain('"=2"');
  });
  it("turns fences and Markdown tables inside text into real blocks", () => {
    const made = blocksOf([n], {
      operations: [
        {
          op: "add",
          block: {
            type: "text",
            text: "D\n| A | B |\n|---|---|\n| 1 | =2 |\n```py\nprint(1)\n```",
          },
        },
      ],
    });
    expect(made.map((b) => b.type)).toEqual(["text", "text", "table", "code"]);
  });
  it("refuses images, HTML and unknown commands", () => {
    expect(
      reply({ operations: [{ op: "add", block: { type: "text", text: "![x](http://a)" } }] }).ok,
    ).toBe(false);
    expect(reply({ operations: [{ op: "add", block: { type: "image", src: "x" } }] }).ok).toBe(
      false,
    );
    expect(reply({ operations: [{ op: "format_disk" }] }).ok).toBe(false);
  });
});

describe("position", () => {
  const n = note("T1", "P", heading("h", "Sorting"), text("a", "one"), text("b", "two"), table);
  const add = (place: object) =>
    ids(
      blocksOf([n], {
        operations: [{ op: "add", ...place, blocks: [{ type: "text", text: "new" }] }],
      }),
    );
  it("adds before, after, at the start and at the end", () => {
    expect(add({ before: "b2" }).indexOf("a")).toBe(2);
    expect(add({ after: "b2" }).indexOf("b")).toBe(3);
    expect(add({ position: "start" }).indexOf("h")).toBe(1);
    expect(add({}).indexOf("tb")).toBe(3);
  });
  it("moves blocks and keeps several in order", () => {
    expect(ids(blocksOf([n], { operations: [{ op: "move", id: "b4", after: "b1" }] }))).toEqual([
      "h",
      "tb",
      "a",
      "b",
    ]);
    expect(
      ids(blocksOf([n], { operations: [{ op: "move", ids: ["b3", "b4"], position: "start" }] })),
    ).toEqual(["b", "tb", "h", "a"]);
  });
  it("understands move requests offline", async () => {
    for (const [request, expected] of [
      ["move the table to the top", ["tb", "h", "a", "b"]],
      ["move block 3 below block 1", ["h", "b", "a", "tb"]],
      ["put the table under the sorting heading", ["h", "tb", "a", "b"]],
    ] as const) {
      const result = await offline([n], request);
      expect(ids(result.changes!.edits[0]!.blocks)).toEqual(expected);
    }
  });
});

describe("several notes", () => {
  const a = note("A", "Arrays", text("a1", "An array stores items in order."));
  const b = note(
    "B",
    "Stacks",
    text("b1", "A stack is a last in first out structure."),
    text("b2", "A queue is first in first out."),
  );
  it("copies blocks into a new note and leaves the originals", () => {
    const changes = apply([a, b], {
      operations: [
        {
          op: "new_note",
          title: "All",
          blocks: [
            { type: "copy", id: "n1.b1" },
            { type: "copy", id: "n2.b1" },
          ],
        },
      ],
    });
    expect(changes.edits).toEqual([]);
    expect(changes.creates[0]!.blocks).toHaveLength(2);
    expect(changes.creates[0]!.blocks[0]!.id).not.toBe("a1");
  });
  it("combines and summarises offline", async () => {
    expect(
      (await offline([a, b], "Combine into one note")).changes!.creates[0]!.blocks,
    ).toHaveLength(5);
    expect((await offline([a, b], "Summarize into one note")).changes!.creates).toHaveLength(1);
    const each = await offline([b, note("C", "Q", ...b.blocks)], "Summarize each note");
    expect(each.changes!.edits).toHaveLength(2);
  });
});

describe("canvas", () => {
  const notes = [
    note("A", "Stack arrays", text("1", "stack arrays push pop")),
    note("B", "Stack linked", text("2", "stack arrays push pop linked")),
    note("C", "Recipes", text("3", "tomato soup onion garlic")),
  ];
  it("connects related notes and groups by status without selecting any", async () => {
    const linked = await offline([], "Connect related notes", notes);
    expect(linked.changes!.connect).toEqual([{ source: "A", target: "B" }]);
    const grouped = await offline([], "Group by status", notes);
    expect(grouped.changes!.arrange!.groups).toEqual([["A", "B", "C"]]);
    const positions = positionsFor(notes, [], { layout: "columns", groups: [["A", "B"], ["C"]] });
    expect(new Set(positions.map((p) => p.position.x)).size).toBe(2);
  });
  it("applies in one step and takes exactly that step back", () => {
    const board = {
      tasks: { A: notes[0]!, B: notes[1]! },
      columns: { todo: ["A", "B"], inprogress: [], done: [] },
      columnOrder: [],
      noteOrder: ["A", "B"],
      edges: [],
    } as unknown as Board;
    let n = 0;
    const result = applyAiChange(
      board,
      {
        edits: [{ id: "A", blocks: [] }],
        creates: [{ title: "New", blocks: [] }],
        connect: [{ source: "A", target: "B" }],
        disconnect: [],
        positions: [{ id: "B", position: { x: 5, y: 5 } }],
      },
      () => `id${n++}`,
      () => ({ x: 0, y: 0 }),
    );
    expect(Object.keys(result.board.tasks)).toHaveLength(3);
    expect(result.board.edges).toHaveLength(1);
    const back = revertAiChange(result.board, result.inverse);
    delete back.tasks["A"]!.updatedAt;
    expect(back).toEqual(board);
  });
});

describe("offline study tools", () => {
  const n = note(
    "T1",
    "Exam",
    heading("h", "Structures"),
    text(
      "x",
      "- Stack: last in first out order\n- Queue: first in first out order\nArrays keep elements in contiguous memory. A linked list connects nodes using pointers. Trees organise values hierarchically. Graphs contain vertices joined by edges.",
    ),
    table,
  );
  it("makes as many varied questions as asked, using table columns properly", async () => {
    const result = await offline([n], "Quiz me (10 questions)");
    const blocks = result.changes!.edits[0]!.blocks;
    const quiz = blocks.find((b) => b.type === "checklist")!;
    expect(quiz.type === "checklist" && quiz.items.length).toBe(10);
    const all = JSON.stringify(blocks);
    expect(all).toContain("For “Data Structures”, what is the marks?");
    expect(all).toContain("Fill in the blank");
    expect(all).not.toContain("about: Subject");
  });
  it("answers every preset for a note without failing", async () => {
    for (const preset of PRESETS.note) expect((await offline([n], preset)).message).toBeTruthy();
  });
  it("charts a number column and plots a function", async () => {
    expect(JSON.stringify((await offline([n], "Make a chart")).changes)).toContain(
      '"type":"chart"',
    );
    expect(JSON.stringify((await offline([n], "plot y = x^2")).changes)).toContain(
      '"type":"graph"',
    );
  });
  it("turns numbered algorithms written as code into algorithm blocks", async () => {
    const source =
      "--- Algorithm 1: Merge Sort ---\n1. Split the list.\n2. Sort halves.\n\n--- Algorithm 2: Binary Search ---\n1. Set low.\n2. Repeat:\n    a. Find mid.";
    expect(findAlgorithms(source).map((a) => a.title)).toEqual(["Merge Sort", "Binary Search"]);
    const result = await offline(
      [note("T", "A", { id: "c", type: "code", language: "text", code: source })],
      "convert into algorithm blocks not text",
    );
    expect(result.changes!.edits[0]!.blocks.map((b) => b.type)).toEqual(["algorithm", "algorithm"]);
  });
  it("moves typed code into code blocks", async () => {
    expect(separateCode(JAVA)).toEqual([{ code: true, text: JAVA }]);
    const result = await offline(
      [note("T", "J", text("t", JAVA))],
      "Put the code into code blocks",
    );
    expect(result.changes!.edits[0]!.blocks[0]).toMatchObject({ type: "code", language: "java" });
  });
});

describe("copy-paste mode", () => {
  const n = note("T1", "My note", text("x1", "Stacks are LIFO."));
  it("writes a complete prompt and applies the pasted reply", () => {
    const made = pastePrompt(context([n]), "add a heading");
    expect(made.prompt).toContain("Stacks are LIFO.");
    expect(made.prompt).toContain('"op":"add"');
    const turn = readPaste(
      context([n]),
      "add a heading",
      'Sure!\n```json\n{"message":"ok","operations":[{"op":"add","before":"b1","blocks":[{"type":"heading","text":"Stacks"}]}]}\n```',
      made.editable,
    );
    expect(turn.operations).toHaveLength(1);
  });
  it("sends the requested blocks back as a follow-up prompt", () => {
    const big = note(
      "T2",
      "Big",
      text("y1", "secret-one ".repeat(4000)),
      text("y2", "second-part ".repeat(3000)),
    );
    const made = pastePrompt(context([big]), "fix it");
    expect(made.prompt).not.toContain("second-part ".repeat(20));
    const next = readPaste(context([big]), "fix it", '{"need":["b2"]}', made.editable);
    expect(next.prompt).toContain("second-part ".repeat(20));
    expect(next.editable).toEqual(["n1.b2"]);
    expect(() => readPaste(context([big]), "fix it", "no json here", [])).toThrow(/JSON/);
  });
});

describe("memory", () => {
  it("remembers applied changes across chats and shows current ids", () => {
    const chats = [
      {
        updated: 1,
        messages: [
          {
            role: "ai",
            text: "",
            status: "applied",
            did: [{ note: "T1", block: "x2", what: 'added table "Costs"' }],
          },
        ],
      },
    ] as unknown as Chat[];
    const n = note("T1", "N", text("x1", "a"), text("x2", "b"));
    const made = pastePrompt(
      { ...context([n]), memory: memory(chats, ["T1"]) },
      "edit the table you made",
    );
    expect(made.prompt).toContain('added table "Costs" → b2');
    expect(history([{ role: "you", text: "hi" }])).toBe("User: hi");
  });
});

describe("API", () => {
  const provider = {
    id: "p",
    name: "P",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "m",
    inputPrice: 0,
    outputPrice: 0,
  } as Provider;
  beforeEach(() => {
    const data = new Map<string, string>();
    globalThis.localStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    } as Storage;
  });
  const answering = (content: unknown[]) => {
    const sent: string[] = [];
    const transport = {
      chat: async (_id: string, _url: string, body: string) => {
        sent.push(body);
        return {
          status: 200,
          body: JSON.stringify({
            choices: [{ message: { content: JSON.stringify(content[sent.length - 1]) } }],
            usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.001 },
          }),
        };
      },
    } as unknown as Bridge;
    return { sent, transport };
  };
  it("counts reported cost and only allows safe addresses", async () => {
    const { transport } = answering([{ message: "hi" }]);
    const answer = await askProvider(transport, provider, requestBody(provider, "s", "u"));
    expect(answer.cost).toBe(0.001);
    expect(usage().total).toBe(0.001);
    expect(validUrl("http://evil.com")).toBe(false);
  });
  it("asks for blocks of a large note, then repairs a change that cannot be applied", async () => {
    const big = note("T", "Big", text("1", "alpha ".repeat(2000)), text("2", "beta ".repeat(2000)));
    const { sent, transport } = answering([
      { need: ["b2"] },
      { operations: [{ op: "delete", id: "b9" }] },
      {
        message: "done",
        operations: [{ op: "update", id: "b2", blocks: [{ type: "text", text: "new" }] }],
      },
    ]);
    const turn = await runTurn({
      context: context([big]),
      request: "rewrite beta",
      provider,
      transport,
      onStep: () => {},
    });
    expect(sent).toHaveLength(3);
    expect(sent[2]).toContain("was rejected");
    expect(turn.operations).toHaveLength(1);
  });
});

describe("replace, history words and the copied system prompt", () => {
  const lesson = () =>
    note(
      "n",
      "Lesson",
      heading("h", "Stack basics"),
      text("t1", "A stack is LIFO. Stacks hold items."),
      text("t2", "Another stack here."),
      table,
    );
  const blocksAfter = (task: Task, operations: Operation[]) => {
    const applied = run([task], operations);
    if (!applied.ok) throw new Error(applied.reason);
    return applied.changes.edits[0]!.blocks;
  };
  const words = (blocks: Block[]) => blocks.map((b) => ("text" in b ? b.text : "")).join("|");

  it("replaces only inside the requested blocks, offline", async () => {
    const task = lesson();
    const result = await offlineReply(
      'replace "stack" with "queue" from block 2 to 2',
      context([task]),
    );
    const changed = words(blocksAfter(task, result.operations));
    expect(changed).toContain("A queue is LIFO. queues hold items.");
    expect(changed).toContain("Another stack here.");
    expect(changed).toContain("Stack basics");
  });

  it("honours whole words and match case, and names a missing block", async () => {
    const task = lesson();
    const result = await offlineReply(
      "replace stack with queue whole word match case",
      context([task]),
    );
    const changed = words(blocksAfter(task, result.operations));
    expect(changed).toContain("A queue is LIFO. Stacks hold items.");
    expect(changed).toContain("Stack basics");
    const missing = await offlineReply("replace stack with queue in block 40", context([task]));
    expect(missing.operations).toEqual([]);
    expect(missing.message).toContain("no block 40");
  });

  it("reads history requests without treating ordinary requests as history", () => {
    expect(historyRequest("undo")).toEqual({ kind: "undo" });
    expect(historyRequest("Redo that")).toEqual({ kind: "redo" });
    expect(historyRequest("i meant undo the deleted image")).toEqual({
      kind: "restore",
      type: "image",
    });
    expect(historyRequest("restore the deleted block")).toEqual({ kind: "restore" });
    expect(historyRequest("explain how undo works with a stack")).toBeNull();
    expect(historyRequest("add an image of a graph")).toBeNull();
  });

  it("writes a prompt with the instructions and notes but no question", () => {
    const made = chatPrompt(context([lesson()]), false);
    expect(made.prompt).toContain("You are the assistant inside Vellum");
    expect(made.prompt).toContain("A stack is LIFO.");
    expect(made.operations).toEqual([]);
  });

  it("sends only ticked blocks and maps a reply to the right one", () => {
    const task = lesson();
    const part = { ...task, blocks: [task.blocks[2]!] };
    const made = chatPrompt({ ...context([part]), manual: true }, false);
    expect(made.prompt).toContain("Another stack here.");
    expect(made.prompt).not.toContain("LIFO");
    const pasted = readPaste(
      { ...context([part]), manual: true },
      "",
      JSON.stringify({ message: "ok", operations: [{ op: "delete", id: "n1.b1" }] }),
      made.editable!,
      made.map!,
    );
    const applied = applyOperations([task], [], pasted.operations, made.map!, made.editable!);
    expect(applied.ok && applied.changes.edits[0]!.blocks.map((b) => b.id)).toEqual([
      "h",
      "t1",
      "tb",
    ]);
  });
});

it("accepts common structure names and grows a search tree from values", () => {
  const reply = parseReply({
    text: JSON.stringify({
      message: "ok",
      operations: [
        {
          op: "add",
          blocks: [
            { type: "structure", kind: "binary-tree", values: ["50", "30", "70", "2", "1"] },
          ],
        },
      ],
    }),
    truncated: false,
  });
  expect(reply.ok).toBe(true);
  const block = JSON.parse(JSON.stringify(reply.ok && reply.operations[0])).blocks[0].block;
  expect(block.options.variant).toBe("binary");
  const label = (id: string) => block.nodes.find((n: { id: string }) => n.id === id)?.label;
  expect(block.nodes.map((n: { parentId: string }) => label(n.parentId) ?? null)).toEqual([
    null,
    "50",
    "50",
    "30",
    "2",
  ]);
});
