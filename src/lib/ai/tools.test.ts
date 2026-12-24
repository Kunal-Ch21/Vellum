import { describe, expect, it } from "vitest";
import type { Task } from "@/types/board";
import { runTool, TOOLS } from "./tools";

const note = (title: string, blocks: unknown[], more: Partial<Task> = {}) =>
  ({
    id: title || "x",
    title,
    blocks,
    tags: [],
    due: "",
    status: "todo",
    priority: "low",
    ...more,
  }) as unknown as Task;
const context = (selected: Task[], others: Task[] = []) => ({
  selected,
  others,
  edges: [],
  tags: [],
  memory: [],
  history: "",
});

describe("device tools", () => {
  const list = {
    id: "c",
    type: "checklist",
    title: "List",
    items: [
      { id: "1", text: "b", checked: true },
      { id: "2", text: "a", checked: false },
      { id: "3", text: "a", checked: false },
    ],
  };

  it("every tool answers, with or without notes", () => {
    for (const { id } of TOOLS) {
      expect(runTool(id, context([])).message).toBeTruthy();
      expect(runTool(id, context([note("N", [list])])).message).toBeTruthy();
    }
  });

  it("changes only attached blocks and keeps their ids", () => {
    const result = runTool("sink", context([note("N", [list])]));
    expect(result.operations).toMatchObject([{ op: "update", id: "n1.b1" }]);
    expect(runTool("sink", context([], [note("N", [list])])).operations).toEqual([]);
  });

  it("removes repeated lines", () => {
    const result = runTool(
      "lines",
      context([note("N", [{ id: "t", type: "text", text: "one\ntwo\nOne" }])]),
    );
    expect(result.operations).toMatchObject([{ blocks: [{ type: "text", text: "one\ntwo" }] }]);
  });

  it("names untitled notes from their first line", () => {
    const result = runTool(
      "name",
      context([note("", [{ id: "t", type: "text", text: "## Stacks\nmore" }])]),
    );
    expect(result.operations).toEqual([{ op: "note", notes: ["n1"], title: "Stacks" }]);
  });

  it("lists due dates", () => {
    const result = runTool("due", context([note("N", [], { due: "2026-01-01" })]), "2026-02-01");
    expect(result.message).toContain("Overdue");
  });
});
