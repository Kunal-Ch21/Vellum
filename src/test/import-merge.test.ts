/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, expect, it } from "vitest";
import { mergeImportedTasks, replaceImportedTasks } from "@/lib/import-merge";
import type { Board, Config, Task } from "@/types/board";

const task = (id: string, overrides: Partial<Task> = {}): Task => ({
  id,
  title: id,
  blocks: [],
  priority: "medium",
  tags: [],
  due: "",
  status: "todo",
  deleted: false,
  deletedAt: null,
  ...overrides,
});

const board = (tasks: Task[], todo: string[] = tasks.map((item) => item.id)): Board => ({
  columnOrder: ["todo", "inprogress", "done"],
  columns: { todo, inprogress: [], done: [] },
  tasks: Object.fromEntries(tasks.map((item) => [item.id, item])),
});

const config: Config = {
  theme: "midnight",
  colColors: { todo: "#123456", inprogress: "#234567", done: "#345678" },
  tagColors: { kept: "#456789" },
  tagTextColors: { kept: "#ffffff" },
  allTags: [{ name: "Kept", color: "#456789", textColor: "#ffffff" }],
  background: "data:image/png;base64,old-background",
  shortcuts: { newTask: "Alt+N" },
  shortcutsEnabled: false,
};

describe("mergeImportedTasks", () => {
  it("adds imported tasks, preserves settings, and reuses duplicate tags", () => {
    const imported = board([
      task("new", {
        tags: [
          { name: "kept", color: "#ff0000", textColor: "#ffffff" },
          { name: " Fresh ", color: "#00ff00", textColor: "#000000" },
          { name: "FRESH", color: "#ffffff", textColor: "#000000" },
        ],
      }),
    ]);

    const result = mergeImportedTasks(board([task("old")]), imported, config);

    expect(Object.keys(result.board.tasks)).toEqual(["old", "new"]);
    expect(result.board.columns.todo).toEqual(["old", "new"]);
    expect(result.board.tasks["new"]?.tags.map((tag) => tag.name)).toEqual(["Kept", "Fresh"]);
    expect(result.board.tasks["new"]?.tags[0]?.color).toBe("#456789");
    expect(result.config).toEqual({
      ...config,
      allTags: [
        ...config.allTags,
        { name: "Fresh", color: "#00ff00", textColor: "#000000" },
      ],
    });
  });

  it("keeps existing tasks when imported task ids collide", () => {
    const result = mergeImportedTasks(
      board([task("same", { title: "Existing task" })]),
      board([task("same", { title: "Imported task" })]),
      config,
    );

    expect(result.board.tasks["same"]?.title).toBe("Existing task");
    expect(result.board.tasks["same-import-2"]?.title).toBe("Imported task");
    expect(result.board.columns.todo).toEqual(["same", "same-import-2"]);
  });

  it("replaces tasks without importing settings and reuses configured tag colors", () => {
    const imported = board([
      task("new", {
        tags: [
          { name: "kept", color: "#ff0000", textColor: "#ffffff" },
          { name: "Fresh", color: "#00ff00", textColor: "#000000" },
        ],
      }),
    ]);
    const result = replaceImportedTasks(imported, config);

    expect(Object.keys(result.board.tasks)).toEqual(["new"]);
    expect(result.board.tasks["new"]?.tags[0]?.color).toBe("#456789");
    expect(result.config).toEqual({
      ...config,
      allTags: [...config.allTags, { name: "Fresh", color: "#00ff00", textColor: "#000000" }],
    });
  });
});