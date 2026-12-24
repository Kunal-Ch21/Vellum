/** Turns an AI "arrange" command into note positions, using Vellum's own layouts. */
import { centeredLayout, radialLayout, treeLayout } from "@/lib/canvas-layout";
import type { BoardEdge, Task } from "@/types/board";
import type { Changes, Spot } from "./protocol";

export type Position = { id: string; position: { x: number; y: number } };

/** `tasks` must carry their on-screen width and height. */
export function positionsFor(
  tasks: Task[],
  edges: BoardEdge[],
  arrange: NonNullable<Changes["arrange"]>,
): Position[] {
  const columns = arrange.layout === "columns" || arrange.layout === "grid" || !!arrange.groups;
  if (!columns) {
    const layout =
      arrange.layout === "radial"
        ? radialLayout(tasks, edges)
        : treeLayout(tasks, edges, arrange.layout === "horizontal");
    return centeredLayout(tasks, layout);
  }
  const byId = new Map(tasks.map((t) => [t.id, t]));
  let groups = (arrange.groups ?? [])
    .map((g) => g.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])))
    .filter((g) => g.length);
  // Notes left out of the groups get a column too, so nothing ends up underneath.
  if (groups.length) {
    const used = new Set(groups.flat().map((t) => t.id));
    const rest = tasks.filter((t) => !used.has(t.id));
    if (rest.length) groups.push(rest);
  }
  if (!groups.length) {
    const count = Math.ceil(Math.sqrt(tasks.length));
    groups = Array.from({ length: count }, (_, c) =>
      tasks.filter((_, i) => i % count === c),
    ).filter((g) => g.length);
  }
  let x = 0;
  const out: Position[] = [];
  const seen = new Set<string>();
  for (const group of groups) {
    let y = 0,
      width = 0;
    for (const task of group) {
      if (seen.has(task.id)) continue;
      seen.add(task.id);
      out.push({ id: task.id, position: { x, y } });
      y += (task.height ?? 240) + 50;
      width = Math.max(width, task.width ?? 288);
    }
    if (width) x += width + 110;
  }
  return centeredLayout(
    tasks.filter((t) => seen.has(t.id)),
    out,
  );
}

const GAP = 110;

/** Moves some notes to one side of the rest, or next to a note. They keep their own order. */
export function placedAt(tasks: Task[], ids: string[], spot: Spot): Position[] {
  const at = (t: Task) => t.pos ?? { x: 0, y: 0 };
  const box = (list: Task[]) => ({
    left: Math.min(...list.map((t) => at(t).x)),
    top: Math.min(...list.map((t) => at(t).y)),
    right: Math.max(...list.map((t) => at(t).x + (t.width ?? 288))),
    bottom: Math.max(...list.map((t) => at(t).y + (t.height ?? 240))),
  });
  const moving = tasks.filter((t) => ids.includes(t.id) && t.id !== spot.near?.of);
  if (!moving.length) return [];
  const near = tasks.find((t) => t.id === spot.near?.of);
  if (near && spot.near) {
    // A tidy row or column beside the chosen note.
    const where = spot.near.where;
    const stack = where === "left" || where === "right";
    const anchor = box([near]);
    let x = stack ? 0 : anchor.left,
      y = stack ? anchor.top : 0;
    return moving.map((t) => {
      const width = t.width ?? 288,
        height = t.height ?? 240;
      if (where === "right") x = anchor.right + GAP;
      if (where === "left") x = anchor.left - GAP - width;
      if (where === "bottom") y = anchor.bottom + GAP;
      if (where === "top") y = anchor.top - GAP - height;
      const position = { x, y };
      if (stack) y += height + 50;
      else x += width + 50;
      return { id: t.id, position };
    });
  }
  if (!spot.side) return [];
  const group = box(moving);
  const others = tasks.filter((t) => !ids.includes(t.id));
  const rest = box(others.length ? others : moving);
  const centre = { x: (rest.left + rest.right) / 2, y: (rest.top + rest.bottom) / 2 };
  const size = { w: group.right - group.left, h: group.bottom - group.top };
  const target = {
    x: centre.x - size.w / 2,
    y: centre.y - size.h / 2,
  };
  // With nothing else to measure against, the notes shift one screen over.
  if (spot.side === "left") target.x = others.length ? rest.left - GAP - size.w : group.left - 600;
  if (spot.side === "right") target.x = others.length ? rest.right + GAP : group.left + 600;
  if (spot.side === "top") target.y = others.length ? rest.top - GAP - size.h : group.top - 500;
  if (spot.side === "bottom") target.y = others.length ? rest.bottom + GAP : group.top + 500;
  return moving.map((t) => ({
    id: t.id,
    position: { x: at(t).x - group.left + target.x, y: at(t).y - group.top + target.y },
  }));
}
