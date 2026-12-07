/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBoardStore } from "@/hooks/useBoardStore";
import { storage } from "@/lib/storage";
import { DEMO_BOARD } from "@/lib/demo-board";
import { DEFAULT_CONFIG } from "@/lib/board-helpers";
import { validateImport } from "@/lib/import-validate";
import type { Task } from "@/types/board";
beforeEach(() => {
  storage.flush();
  localStorage.clear();
  history.replaceState(null, "", "/app");
});
const blank = {
  title: "One",
  blocks: [],
  priority: "medium",
  status: "todo",
  due: "",
  tags: [],
} as Omit<Task, "id" | "deleted" | "deletedAt">;
describe("Vellum source preservation and persistence", () => {
  it("keeps rapid batched mutations instead of overwriting the previous change", async () => {
    const { result, unmount } = renderHook(() => useBoardStore());
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    act(() => {
      result.current.createTask(blank);
      result.current.createTask({ ...blank, title: "Two" });
    });
    expect(Object.keys(result.current.board.tasks)).toHaveLength(2);
    storage.flush();
    expect(Object.keys(storage.loadBoard()!.tasks)).toHaveLength(2);
    unmount();
  });
  it("isolates sample-board writes and never seeds the real workspace", () => {
    expect(storage.loadBoard()).toBeNull();
    history.replaceState(null, "", "/demo");
    expect(Object.keys(storage.loadBoard()!.tasks)).toHaveLength(5);
    storage.saveBoard(DEMO_BOARD);
    storage.saveConfig(DEFAULT_CONFIG);
    storage.flush();
    expect(localStorage.getItem("vellum-demo:kanban:v6")).not.toBeNull();
    expect(localStorage.getItem("kanban:v6")).toBeNull();
    history.replaceState(null, "", "/app");
    expect(storage.loadBoard()).toBeNull();
  });
  it("warns about a failed device write instead of silently pretending it saved", () => {
    const handler = vi.fn();
    window.addEventListener("vellum:storage-error", handler);
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    storage.saveBoard(DEMO_BOARD);
    storage.flush();
    expect(handler).toHaveBeenCalledOnce();
    spy.mockRestore();
    consoleSpy.mockRestore();
    window.removeEventListener("vellum:storage-error", handler);
  });
  it("retains original v6 backups, typed blocks and canvas connections", () => {
    const backup = JSON.stringify({
      version: "v6",
      board: DEMO_BOARD,
      config: DEFAULT_CONFIG,
      exportDate: new Date().toISOString(),
    });
    const imported = validateImport(backup);
    expect(imported.ok).toBe(true);
    expect(Object.keys(imported.board!.tasks)).toHaveLength(5);
    expect(imported.board!.edges).toHaveLength(4);
    const blocks = Object.values(imported.board!.tasks).flatMap((task) => task.blocks);
    for (const type of ["heading", "text", "code", "table", "chart", "graph"])
      expect(blocks.some((block) => block.type === type)).toBe(true);
  });
});
