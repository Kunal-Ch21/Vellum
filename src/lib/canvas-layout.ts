import type { Task, BoardEdge } from "@/types/board";
export type CanvasExtent = [[number, number], [number, number]];
export const BASE_EXTENT: CanvasExtent = [
  [-24000, -18000],
  [24000, 18000],
];
/** Finite bounds, expanded once when opening/importing legacy coordinates. */
export function extentFor(tasks: Task[]): CanvasExtent {
  let [[x1, y1], [x2, y2]] = BASE_EXTENT.map((p) => [...p]) as CanvasExtent;
  for (const t of tasks) {
    if (!t.pos || t.deleted) continue;
    x1 = Math.min(x1, t.pos.x - 1000);
    y1 = Math.min(y1, t.pos.y - 1000);
    x2 = Math.max(x2, t.pos.x + (t.width ?? 248) + 1000);
    y2 = Math.max(y2, t.pos.y + (t.height ?? 240) + 1000);
  }
  return [
    [x1, y1],
    [x2, y2],
  ];
}
/** Directed spanning forest. Cross-links/cycles remain in data, never cause recursion. */
export function treeLayout(tasks: Task[], edges: BoardEdge[], horizontal = false) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const ids = tasks.map((t) => t.id);
  const links = new Map(ids.map((id) => [id, [] as string[]]));
  const incoming = new Map(ids.map((id) => [id, 0]));
  for (const e of edges)
    if (byId.has(e.source) && byId.has(e.target) && e.source !== e.target) {
      if (!links.get(e.source)!.includes(e.target)) {
        links.get(e.source)!.push(e.target);
        incoming.set(e.target, incoming.get(e.target)! + 1);
      }
    }
  const children = new Map(ids.map((id) => [id, [] as string[]]));
  const depths = new Map<string, number>(),
    roots: string[] = [],
    order: string[] = [],
    seen = new Set<string>();
  const visit = (root: string) => {
    if (seen.has(root)) return;
    roots.push(root);
    seen.add(root);
    depths.set(root, 0);
    const queue = [root];
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]!;
      order.push(id);
      for (const next of links.get(id)!) {
        if (seen.has(next)) continue;
        seen.add(next);
        depths.set(next, depths.get(id)! + 1);
        children.get(id)!.push(next);
        queue.push(next);
      }
    }
  };
  ids.filter((id) => !incoming.get(id)).forEach(visit);
  ids
    .slice()
    .sort((a, b) => links.get(b)!.length - links.get(a)!.length)
    .forEach(visit);
  const spans = new Map<string, number>(),
    levels: number[] = [];
  const across = (id: string) =>
    horizontal ? (byId.get(id)!.height ?? 240) : (byId.get(id)!.width ?? 248);
  for (const id of order.slice().reverse()) {
    const kids = children.get(id)!;
    spans.set(
      id,
      Math.max(
        across(id),
        kids.reduce((n, k) => n + spans.get(k)!, 0) + Math.max(0, kids.length - 1) * 64,
      ),
    );
    const depth = depths.get(id)!;
    levels[depth] = Math.max(
      levels[depth] ?? 0,
      horizontal ? (byId.get(id)!.width ?? 248) : (byId.get(id)!.height ?? 240),
    );
  }
  const offsets = [120];
  for (let i = 0; i < levels.length; i++) offsets.push(offsets[i]! + levels[i]! + 140);
  const starts = new Map<string, number>();
  let cursor = 120;
  for (const root of roots) {
    starts.set(root, cursor);
    cursor += spans.get(root)! + 120;
  }
  return order.map((id) => {
    const start = starts.get(id)!,
      span = spans.get(id)!;
    const kids = children.get(id)!;
    let childCursor =
      start +
      (span - (kids.reduce((n, k) => n + spans.get(k)!, 0) + Math.max(0, kids.length - 1) * 64)) /
        2;
    for (const k of kids) {
      starts.set(k, childCursor);
      childCursor += spans.get(k)! + 64;
    }
    const axis = start + (span - across(id)) / 2,
      level = offsets[depths.get(id)!]!;
    return { id, position: horizontal ? { x: level, y: axis } : { x: axis, y: level } };
  });
}
export function connectionPairs(source: string, target: string, selected: string[]) {
  const from = selected.includes(source) && !selected.includes(target) ? selected : [source];
  const to = !selected.includes(source) && selected.includes(target) ? selected : [target];
  return from.flatMap((s) => to.filter((t) => s !== t).map((t) => ({ source: s, target: t })));
}
