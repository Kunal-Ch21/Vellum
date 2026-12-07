/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect } from "vitest";
import { DEFAULT_BOARD, DEFAULT_CONFIG, normalizeBoard } from "@/lib/board-helpers";
import { deleteFolder, moveNote, notebookOrder, shiftItem } from "@/lib/notebook";
import { DEMO_BOARD } from "@/lib/demo-board";
import { validateImport } from "@/lib/import-validate";
import { mergeImportedTasks } from "@/lib/import-merge";
const board = () => ({
  ...structuredClone(DEMO_BOARD),
  folders: [{ id: "f", name: "Ideas" }],
  noteOrder: ["welcome", "weekend"],
  tasks: {
    ...structuredClone(DEMO_BOARD.tasks),
    welcome: { ...structuredClone(DEMO_BOARD.tasks["welcome"]!), folderId: "f" },
  },
});
describe("notebook model preservation", () => {
  it("moves items both directions without losing or duplicating them", () => {
    expect(shiftItem(["a", "b", "c"], "a", "b")).toEqual(["b", "a", "c"]);
    expect(shiftItem(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
    expect(shiftItem(["a"], "missing", "a")).toEqual(["a"]);
  });
  it("fills in missing note order and drops stale ids", () => {
    const b = board();
    b.noteOrder = ["missing", "welcome", "welcome"];
    expect(notebookOrder(b)).toHaveLength(5);
    expect(notebookOrder(b)[0]).toBe("welcome");
  });
  it("deletes folders without deleting notes and restores membership", () => {
    const b = board(),
      deleted = deleteFolder(b, "f");
    expect(deleted.tasks["welcome"]!.deleted).toBe(false);
    expect(deleted.tasks["welcome"]!.folderId).toBeNull();
    expect(deleted.folders![0]!.deleted).toBe(true);
    expect(deleteFolder(deleted, "f", false).tasks["welcome"]!.folderId).toBe("f");
  });
  it("rejects unknown destination folders", () => {
    const b = board();
    expect(moveNote(b, "welcome", "missing")).toBe(b);
    expect(moveNote(b, "welcome", null).tasks["welcome"]!.folderId).toBeNull();
  });
  it("normalizes and round-trips folder membership, order and every original content family", () => {
    const b = board();
    const loaded = normalizeBoard(b);
    expect(loaded.folders).toEqual(b.folders.map((f) => ({ ...f, deleted: false })));
    expect(loaded.tasks["welcome"]!.folderId).toBe("f");
    const result = validateImport(
      JSON.stringify({ version: "v6", board: b, config: DEFAULT_CONFIG }),
    );
    expect(result.ok).toBe(true);
    expect(result.board!.folders![0]!.id).toBe("f");
    expect(result.board!.tasks["welcome"]!.folderId).toBe("f");
    expect(result.board!.edges).toHaveLength(4);
    expect(result.board!.noteOrder![0]).toBe("welcome");
  });
  it("merges folders and connection ids without overwriting the existing workspace", () => {
    const b = board(),
      result = mergeImportedTasks(b, b, DEFAULT_CONFIG).board;
    expect(result.folders).toHaveLength(2);
    expect(result.tasks["welcome-import-2"]!.folderId).toBe("f-import");
    expect(Object.keys(result.tasks)).toHaveLength(10);
    expect(result.edges).toHaveLength(8);
    expect(new Set(result.noteOrder).size).toBe(10);
  });
  it("still accepts original boards with no folders", () => {
    const b = normalizeBoard(DEFAULT_BOARD);
    expect(b.folders).toEqual([]);
    expect(b.noteOrder).toEqual([]);
  });
});
