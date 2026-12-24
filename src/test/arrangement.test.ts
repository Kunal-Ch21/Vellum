/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect } from "vitest";
import {
  treeLayout,
  connectionPairs,
  extentFor,
  centeredLayout,
  radialLayout,
} from "@/lib/canvas-layout";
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

describe("centered selection and radial branch layout", () => {
  const t = (id: string, x = 0, y = 0) => ({
    ...structuredClone(DEMO_BOARD.tasks["welcome"]!),
    id,
    pos: { x, y },
    width: 288,
    height: 240,
  });
  it("keeps the same bounding-box center when arranging a selection", () => {
    const tasks = [t("a", 1000, 2000), t("b", 1500, 2200)];
    const p = centeredLayout(tasks, treeLayout(tasks, [{ id: "e", source: "a", target: "b" }]));
    expect(
      (Math.min(...p.map((n) => n.position.x)) + Math.max(...p.map((n) => n.position.x + 288))) / 2,
    ).toBe(1394);
    expect(
      (Math.min(...p.map((n) => n.position.y)) + Math.max(...p.map((n) => n.position.y + 240))) / 2,
    ).toBe(2220);
  });
  it("places branches according to their source-handle directions", () => {
    const tasks = ["a", "l", "r", "t", "b"].map((id) => t(id)),
      edges = ["left", "right", "top", "bottom"].map((side, i) => ({
        id: side,
        source: "a",
        target: ["l", "r", "t", "b"][i]!,
        sourceHandle: "s-" + side,
      }));
    const p = new Map(radialLayout(tasks, edges).map((n) => [n.id, n.position]));
    expect(p.get("l")!.x).toBeLessThan(p.get("a")!.x);
    expect(p.get("r")!.x).toBeGreaterThan(p.get("a")!.x);
    expect(p.get("t")!.y).toBeLessThan(p.get("a")!.y);
    expect(p.get("b")!.y).toBeGreaterThan(p.get("a")!.y);
  });
  it("avoids overlap on reversing branches and preserves cyclic/disconnected nodes", () => {
    const tasks = ["a", "b", "c", "d"].map((id) => t(id)),
      edges = [
        { id: "ab", source: "a", target: "b", sourceHandle: "s-right" },
        { id: "bc", source: "b", target: "c", sourceHandle: "s-left" },
        { id: "ca", source: "c", target: "a" },
      ];
    const p = radialLayout(tasks, edges);
    expect(p).toHaveLength(4);
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i]!.position,
          b = p[j]!.position;
        expect(Math.abs(a.x - b.x) >= 288 || Math.abs(a.y - b.y) >= 240).toBe(true);
      }
  });
});

it("undoes note content and metadata across views while rebuilding status columns", () => {
  const b = {
    ...structuredClone(DEMO_BOARD),
    tasks: { a: task("a") },
    columns: { todo: [], inprogress: ["a"], done: [] },
  };
  const a = {
    ...b,
    tasks: { a: { ...b.tasks["a"], title: "Changed", status: "done" as const, blocks: [] } },
    columns: { todo: [], inprogress: [], done: ["a"] },
  };
  const e = boardHistory(b, a)!;
  const u = applyHistory(a, e, "before");
  expect(u.tasks["a"]!.title).toBe("a");
  expect(u.tasks["a"]!.blocks.length).toBeGreaterThan(0);
  expect(u.columns.inprogress).toEqual(["a"]);
  expect(u.columns.done).toEqual([]);
  expect(applyHistory(u, e, "after").tasks["a"]!.title).toBe("Changed");
});

describe("compact disconnected layouts", () => {
  const loose = Array.from({ length: 16 }, (_, i) => ({
    ...task(String(i)),
    width: 288,
    height: 240,
  }));
  const nonOverlap = (tasks: typeof loose, positions: ReturnType<typeof treeLayout>) => {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    expect(new Set(positions.map((p) => p.id)).size).toBe(tasks.length);
    for (let i = 0; i < positions.length; i++)
      for (let j = i + 1; j < positions.length; j++) {
        const a = positions[i]!,
          b = positions[j]!,
          ta = byId.get(a.id)!,
          tb = byId.get(b.id)!;
        expect(
          a.position.x + ta.width <= b.position.x ||
            b.position.x + tb.width <= a.position.x ||
            a.position.y + ta.height <= b.position.y ||
            b.position.y + tb.height <= a.position.y,
        ).toBe(true);
      }
  };
  for (const [name, layout] of [
    ["tree", treeLayout],
    ["radial", radialLayout],
  ] as const) {
    it(`${name} packs unattached notes in both axes, without empty branch gaps`, () => {
      const p = layout(loose, []);
      nonOverlap(loose, p);
      expect(new Set(p.map((n) => n.position.x)).size).toBeGreaterThan(1);
      expect(new Set(p.map((n) => n.position.y)).size).toBeGreaterThan(1);
      expect(
        Math.max(...p.map((n) => n.position.x)) - Math.min(...p.map((n) => n.position.x)),
      ).toBeLessThan(1800);
      expect(
        layout(loose, [
          { id: "external", source: "missing", target: "0" },
          { id: "self", source: "0", target: "0" },
        ]),
      ).toEqual(p);
      expect(layout([], [])).toEqual([]);
    });
    it(`${name} packs mixed-size connected groups and keeps the overall center`, () => {
      const mixed = loose.map((t, i) => ({
        ...t,
        width: i % 2 ? 500 : 288,
        height: i % 3 ? 240 : 540,
      }));
      const edges = [
        { id: "a", source: "0", target: "1" },
        { id: "b", source: "2", target: "3" },
      ];
      const p = centeredLayout(mixed, layout(mixed, edges));
      nonOverlap(mixed, p);
      const oldX =
        (Math.min(...mixed.map((t) => t.pos.x)) +
          Math.max(...mixed.map((t) => t.pos.x + t.width))) /
        2;
      const nextX =
        (Math.min(...p.map((n) => n.position.x)) +
          Math.max(...p.map((n) => n.position.x + mixed.find((t) => t.id === n.id)!.width))) /
        2;
      expect(nextX).toBeCloseTo(oldX);
    });
  }
});
