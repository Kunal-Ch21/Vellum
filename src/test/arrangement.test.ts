import { describe, it, expect } from "vitest";
import { treeLayout, connectionPairs, extentFor } from "@/lib/canvas-layout";
import { boardHistory, applyHistory } from "@/lib/board-history";
import { DEMO_BOARD } from "@/lib/demo-board";
const task = (id: string) => ({
  ...structuredClone(DEMO_BOARD.tasks["welcome"]!),
  id,
  title: id,
  pos: { x: 120, y: 120 },
});
describe("finite directed canvas and safe move history", () => {
  const tasks = ["a", "b", "c", "d"].map(task),
    edges = [
      { id: "ab", source: "a", target: "b" },
      { id: "ac", source: "a", target: "c" },
      { id: "cd", source: "c", target: "d" },
    ];
  it("positions directed children below their parents", () => {
    const p = new Map(treeLayout(tasks, edges).map((p) => [p.id, p.position]));
    expect(p.get("b")!.y).toBeGreaterThan(p.get("a")!.y);
    expect(p.get("c")!.y).toBe(p.get("b")!.y);
    expect(p.get("d")!.y).toBeGreaterThan(p.get("c")!.y);
    expect(p.get("b")!.x).not.toBe(p.get("c")!.x);
  });
  it("horizontal layout follows arrows left to right", () => {
    const p = new Map(treeLayout(tasks, edges, true).map((p) => [p.id, p.position]));
    expect(p.get("b")!.x).toBeGreaterThan(p.get("a")!.x);
    expect(p.get("d")!.x).toBeGreaterThan(p.get("c")!.x);
  });
  it("handles cycles, shared children and disconnected notes without losing a node", () => {
    const all = [
      ...edges,
      { id: "da", source: "d", target: "a" },
      { id: "bc", source: "b", target: "c" },
    ];
    const p = treeLayout([...tasks, task("isolated")], all);
    expect(new Set(p.map((p) => p.id)).size).toBe(5);
    expect(p.every((p) => Number.isFinite(p.position.x) && Number.isFinite(p.position.y))).toBe(
      true,
    );
  });
  it("handles long chains without recursive stack overflow", () => {
    const list = Array.from({ length: 4000 }, (_, i) => task(String(i)));
    const links = list.slice(1).map((t, i) => ({ id: t.id, source: String(i), target: t.id }));
    expect(treeLayout(list, links)).toHaveLength(4000);
  });
  it("expands finite initial bounds to retain legacy distant notes", () => {
    const t = { ...task("far"), pos: { x: 80000, y: -30000 } };
    const b = extentFor([t]);
    expect(b[1][0]).toBeGreaterThan(80000);
    expect(b[0][1]).toBeLessThan(-30000);
    expect(b.flat().every(Number.isFinite)).toBe(true);
  });
  it("fans out and fans in without reversing dragged arrow direction", () => {
    expect(connectionPairs("a", "outside", ["a", "b"])).toEqual([
      { source: "a", target: "outside" },
      { source: "b", target: "outside" },
    ]);
    expect(connectionPairs("outside", "a", ["a", "b"])).toEqual([
      { source: "outside", target: "a" },
      { source: "outside", target: "b" },
    ]);
    expect(connectionPairs("a", "a", ["a", "b"])).toEqual([]);
  });
  it("undoes positions without erasing subsequent typing", () => {
    const before = { ...structuredClone(DEMO_BOARD), tasks: { a: task("a") } };
    const after = { ...before, tasks: { a: { ...before.tasks["a"], pos: { x: 700, y: 300 } } } };
    const entry = boardHistory(before, after)!;
    const edited = { ...after, tasks: { a: { ...after.tasks["a"], title: "Typed after moving" } } };
    const undone = applyHistory(edited, entry, "before");
    expect(undone.tasks["a"]!.title).toBe("Typed after moving");
    expect(undone.tasks["a"]!.pos).toEqual(before.tasks["a"].pos);
    expect(applyHistory(undone, entry, "after").tasks["a"]!.pos).toEqual(after.tasks["a"].pos);
  });
  it("undoes folder membership and note order without removing newly created notes", () => {
    const before = {
      ...structuredClone(DEMO_BOARD),
      tasks: { a: task("a"), b: task("b") },
      noteOrder: ["a", "b"],
    };
    const after = {
      ...before,
      tasks: { ...before.tasks, a: { ...before.tasks["a"], folderId: "f" } },
      noteOrder: ["b", "a"],
    };
    const entry = boardHistory(before, after)!;
    const undo = applyHistory(
      { ...after, tasks: { ...after.tasks, new: task("new") } },
      entry,
      "before",
    );
    expect(undo.tasks["a"]!.folderId).toBeUndefined();
    expect(undo.noteOrder).toEqual(["a", "b", "new"]);
  });
});
