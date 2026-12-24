/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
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
function treeComponentLayout(tasks: Task[], edges: BoardEdge[], horizontal = false) {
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

/** Place a selection around its existing center, leaving other notes and the camera unchanged. */
export function centeredLayout(
  tasks: Task[],
  positions: { id: string; position: { x: number; y: number } }[],
) {
  if (!tasks.length) return positions;
  const center = (items: { x: number; y: number; w: number; h: number }[]) => ({
    x: (Math.min(...items.map((t) => t.x)) + Math.max(...items.map((t) => t.x + t.w))) / 2,
    y: (Math.min(...items.map((t) => t.y)) + Math.max(...items.map((t) => t.y + t.h))) / 2,
  });
  const old = center(
    tasks.map((t) => ({
      x: t.pos?.x ?? 120,
      y: t.pos?.y ?? 120,
      w: t.width ?? 288,
      h: t.height ?? 240,
    })),
  );
  const next = center(
    positions.map((p) => {
      const t = tasks.find((t) => t.id === p.id)!;
      return { x: p.position.x, y: p.position.y, w: t.width ?? 288, h: t.height ?? 240 };
    }),
  );
  return positions.map((p) => ({
    ...p,
    position: { x: p.position.x + old.x - next.x, y: p.position.y + old.y - next.y },
  }));
}
/** Directed radial forest: each source-side handle determines the branch quadrant. */
function radialComponentLayout(tasks: Task[], edges: BoardEdge[]) {
  const byId = new Map(tasks.map((t) => [t.id, t])),
    seen = new Set<string>(),
    positions = new Map<string, { x: number; y: number }>(),
    result: { id: string; position: { x: number; y: number } }[] = [];
  const roots = tasks.filter((t) => !edges.some((e) => e.target === t.id && byId.has(e.source)));
  let component = 0;
  const free = (id: string, p: { x: number; y: number }) => {
    const t = byId.get(id)!;
    for (const [other, q] of positions) {
      const u = byId.get(other)!;
      if (
        p.x < q.x + (u.width ?? 288) + 70 &&
        p.x + (t.width ?? 288) + 70 > q.x &&
        p.y < q.y + (u.height ?? 240) + 70 &&
        p.y + (t.height ?? 240) + 70 > q.y
      )
        return false;
    }
    return true;
  };
  for (const root of [...roots, ...tasks]) {
    if (seen.has(root.id)) continue;
    // Multiple directed roots can belong to the same connected component.
    // Search nearby space, not a fixed 2200px strip per root.
    let origin = { x: 0, y: 0 };
    while (!free(root.id, origin)) {
      component++;
      const angle = component * 2.399963229728653;
      const radius = 420 * Math.sqrt(component);
      origin = { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    }
    positions.set(root.id, origin);
    seen.add(root.id);
    component++;
    const queue = [root.id];
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]!,
        p = positions.get(id)!;
      result.push({ id, position: p });
      const children = edges.filter(
          (e) => e.source === id && byId.has(e.target) && !seen.has(e.target),
        ),
        counts: Record<string, number> = {};
      for (const edge of children) {
        if (seen.has(edge.target)) continue;
        const side = edge.sourceHandle?.split("-").at(-1) ?? "right",
          j = counts[side] ?? 0;
        counts[side] = j + 1;
        const siblings = children.filter(
            (e) => (e.sourceHandle?.split("-").at(-1) ?? "right") === side,
          ).length,
          offset = (j - (siblings - 1) / 2) * 400;
        let distance = 600,
          position = { x: 0, y: 0 };
        do {
          position = {
            x: p.x + (side === "left" ? -distance : side === "right" ? distance : offset),
            y: p.y + (side === "top" ? -distance : side === "bottom" ? distance : offset),
          };
          distance += 420;
        } while (!free(edge.target, position));
        positions.set(edge.target, position);
        seen.add(edge.target);
        queue.push(edge.target);
      }
    }
  }
  return result;
}

/** Pack disconnected groups as measured rectangles, rather than one endless row.
 * Connections only influence nodes in their own group; unrelated/hidden edges
 * cannot create empty radial branches. All traversals are iterative for cycles.
 */
function componentLayout(
  tasks: Task[],
  edges: BoardEdge[],
  layout: (tasks: Task[], edges: BoardEdge[]) => ReturnType<typeof treeComponentLayout>,
) {
  if (!tasks.length) return [];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const links = new Map(tasks.map((t) => [t.id, new Set<string>()]));
  const valid = edges.filter(
    (e) => e.source !== e.target && byId.has(e.source) && byId.has(e.target),
  );
  for (const e of valid) {
    links.get(e.source)!.add(e.target);
    links.get(e.target)!.add(e.source);
  }
  const seen = new Set<string>();
  const groups: { tasks: Task[]; edges: BoardEdge[] }[] = [];
  const groupOf = new Map<string, number>();
  for (const task of tasks) {
    if (seen.has(task.id)) continue;
    const ids = [task.id];
    seen.add(task.id);
    for (let i = 0; i < ids.length; i++) {
      for (const id of links.get(ids[i]!)!) {
        if (!seen.has(id)) {
          seen.add(id);
          ids.push(id);
        }
      }
    }
    for (const id of ids) groupOf.set(id, groups.length);
    groups.push({ tasks: ids.map((id) => byId.get(id)!), edges: [] });
  }
  for (const edge of valid) groups[groupOf.get(edge.source)!]!.edges.push(edge);
  const boxes = groups.map((group) => {
    const positions = layout(group.tasks, group.edges);
    const x = Math.min(...positions.map((p) => p.position.x));
    const y = Math.min(...positions.map((p) => p.position.y));
    const width =
      Math.max(...positions.map((p) => p.position.x + (byId.get(p.id)!.width ?? 248))) - x;
    const height =
      Math.max(...positions.map((p) => p.position.y + (byId.get(p.id)!.height ?? 240))) - y;
    return { positions, x, y, width, height };
  });
  if (boxes.length === 1) return boxes[0]!.positions;
  const gap = 100;
  const targetWidth = Math.max(
    ...boxes.map((b) => b.width),
    Math.sqrt(boxes.reduce((sum, b) => sum + (b.width + gap) * (b.height + gap), 0)),
  );
  let x = 0,
    y = 0,
    rowHeight = 0;
  return boxes.flatMap((b) => {
    if (x > 0 && x + b.width > targetWidth) {
      x = 0;
      y += rowHeight + gap;
      rowHeight = 0;
    }
    const positions = b.positions.map((p) => ({
      id: p.id,
      position: { x: p.position.x - b.x + x, y: p.position.y - b.y + y },
    }));
    x += b.width + gap;
    rowHeight = Math.max(rowHeight, b.height);
    return positions;
  });
}

export function treeLayout(tasks: Task[], edges: BoardEdge[], horizontal = false) {
  return componentLayout(tasks, edges, (group, links) =>
    treeComponentLayout(group, links, horizontal),
  );
}
export function radialLayout(tasks: Task[], edges: BoardEdge[]) {
  return componentLayout(tasks, edges, radialComponentLayout);
}
