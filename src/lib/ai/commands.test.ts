import { describe, expect, it } from "vitest";
import { complete } from "./agent";
import { avoided } from "./colors";
import { richBlocks } from "./rich";
import { titleFrom } from "./title";
import { command, cleanUp } from "./commands";
import { applyOperations, parseReply, refs } from "./protocol";
import { applyAiChange, revertAiChange } from "./board";
import { placedAt } from "./canvas";
import { duplicates, statistics } from "./notes";
import type { Context } from "./agent";
import type { Board, Task } from "@/types/board";

const note = (id: string, title: string, text: string, x = 0): Task => ({
  id,
  title,
  blocks: [{ id: `${id}t`, type: "text", text }],
  priority: "medium",
  tags: [],
  due: "",
  status: "todo",
  createdAt: 1,
  updatedAt: 1,
  pos: { x, y: 0 },
  deleted: false,
  deletedAt: null,
});
const a = note("a", "Shopping", "buy milk bread eggs butter and rice today", 0);
const b = note("b", "Shopping copy", "buy milk bread eggs butter and rice today", 400);
const c = note("c", "Ideas", "something else completely", 800);
const context: Context = { selected: [a], others: [b, c], edges: [], memory: [], history: "" };
const board: Board = {
  tasks: { a, b, c },
  columns: { todo: ["a", "b", "c"], inprogress: [], done: [] },
  columnOrder: ["todo", "inprogress", "done"],
  edges: [],
};
const reply = (operations: unknown[]) => {
  const parsed = parseReply({
    text: JSON.stringify({ message: "", operations }),
    truncated: false,
  });
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.operations;
};
const run = (operations: unknown[], notes = [a, b, c]) => {
  const result = applyOperations(notes, [], reply(operations), refs(notes), ["n1.b1"]);
  if (!result.ok) throw new Error(result.reason);
  return result.changes;
};

describe("note commands", () => {
  it("changes title, priority, status and tags, and takes it all back", () => {
    const changes = run([
      {
        op: "note",
        note: "n1",
        title: "Food",
        difficulty: "hard",
        status: "done",
        addTags: ["home"],
      },
      { op: "delete_note", notes: ["n2"] },
    ]);
    const done = applyAiChange(
      board,
      { ...changes, positions: [] },
      () => "x",
      () => ({ x: 0, y: 0 }),
    );
    expect(done.board.tasks["a"]).toMatchObject({
      title: "Food",
      priority: "high",
      status: "done",
    });
    expect(done.board.tasks["a"]!.tags.map((t) => t.name)).toEqual(["home"]);
    expect(done.board.tasks["b"]!.deleted).toBe(true);
    expect(done.board.columns).toEqual({ todo: ["c"], inprogress: [], done: ["a"] });
    const back = revertAiChange(done.board, done.inverse);
    expect(back.tasks["a"]).toMatchObject({
      title: "Shopping",
      priority: "medium",
      status: "todo",
    });
    expect(back.tasks["b"]!.deleted).toBeFalsy();
    expect([...back.columns.todo].sort()).toEqual(["a", "b", "c"]);
  });
  it("refuses to delete every note", () => {
    expect(() => reply([{ op: "delete_note", notes: "all" }])).toThrow();
  });
  it("appends without rewriting", () => {
    const changes = run([{ op: "append", id: "b1", text: "and tea" }], [a]);
    expect(changes.edits[0]!.blocks[0]).toMatchObject({
      text: expect.stringMatching(/today\nand tea$/),
    });
  });
  it("moves every note to one side together", () => {
    const moved = placedAt([a, b, c], ["a", "b"], { side: "right" });
    expect(Math.min(...moved.map((m) => m.position.x))).toBeGreaterThan(800 + 288);
    expect(moved[1]!.position.x - moved[0]!.position.x).toBe(400);
  });
  it("understands exact requests without a model", () => {
    expect(command("set priority to hard", context)?.operations[0]).toMatchObject({
      op: "note",
      priority: "high",
    });
    expect(command("rename this note to Groceries", context)?.operations[0]).toMatchObject({
      title: "Groceries",
    });
    expect(command("mark as done", context)?.operations[0]).toMatchObject({ status: "done" });
    expect(command("write a poem", context)).toBeNull();
  });
  it("finds repeated notes and proposes moving only the copy to Trash", () => {
    expect(duplicates([a, b, c]).pairs).toHaveLength(1);
    const found = cleanUp({ ...context, selected: [], others: [a, b, c] });
    expect(found.operations).toEqual([
      { op: "delete_note", notes: [expect.stringMatching(/n[12]/)] },
    ]);
  });
  it("counts", () => {
    expect(statistics([a], []).rows).toContainEqual(["Words", "8"]);
  });
});

describe("tags, folders and chat names", () => {
  const tags = ["a1", "b2", "c3", "d4"].map((name) => ({
    name,
    color: "#fbcfe8",
    textColor: "#000000",
  }));
  const tagged: Board = { ...board, tasks: { ...board.tasks, a: { ...a, tags: [tags[0]!] } } };
  it("turns a colouring request into different colours with no pink, and undoes it", () => {
    const found = command("fix the coloring of the tags u differnet colors and dont use pink", {
      ...context,
      tags,
    });
    const [op] = complete(found!.operations, { ...context, tags }, "dont use pink");
    if (op?.op !== "tag_color") throw new Error("not a colour change");
    const colors = op.tags.map((t) => t.color!);
    expect(new Set(colors).size).toBe(4);
    for (const color of colors) expect(avoided("no pink")(color)).toBe(false);
    const changes = applyOperations([a], [], [op], refs([a]), []);
    if (!changes.ok) throw new Error(changes.reason);
    const done = applyAiChange(
      tagged,
      { ...changes.changes, positions: [] },
      () => "x",
      () => ({ x: 0, y: 0 }),
    );
    expect(done.board.tasks["a"]!.tags[0]!.color).toBe(colors[0]);
    expect(revertAiChange(done.board, done.inverse).tasks["a"]!.tags[0]!.color).toBe("#fbcfe8");
  });
  it("deletes a tag from the app, or only from a note", () => {
    expect(command("delete the tag a1", { ...context, tags })?.operations[0]).toMatchObject({
      op: "tag_delete",
    });
    expect(
      command("delete tag a1 from this note", { ...context, tags })?.operations[0],
    ).toMatchObject({ op: "note" });
  });
  it("moves notes into a new folder and back", () => {
    const changes = run([{ op: "folder", notes: ["n1"], folder: "Exams" }]);
    const done = applyAiChange(
      board,
      { ...changes, positions: [] },
      () => "f1",
      () => ({ x: 0, y: 0 }),
    );
    expect(done.board.tasks["a"]!.folderId).toBe("f1");
    const back = revertAiChange(done.board, done.inverse);
    expect(back.tasks["a"]!.folderId).toBeNull();
    expect(back.folders).toEqual([]);
  });
  it("draws a Markdown reply as note blocks", () => {
    const blocks = richBlocks(
      "Hi\n- [x] one\n- [ ] two\n| a | b |\n|---|---|\n| 1 | 2 |\n```js\nx()\n```",
    );
    expect(blocks.map((x) => x.type)).toEqual(["text", "checklist", "table", "code"]);
    expect(titleFrom("can you please explain how a stack works in java with examples")).toBe(
      "Explain how a stack works",
    );
  });
});
