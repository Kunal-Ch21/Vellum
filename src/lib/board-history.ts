/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { Board, Task, BoardEdge, Folder } from "@/types/board";
type Delta<T> = { id: string; before: Partial<T>; after: Partial<T> };
export interface BoardHistoryEntry {
  tasks: Delta<Task>[];
  folders: Delta<Folder>[];
  noteOrder?: { before: string[]; after: string[] };
  folderOrder?: { before: string[]; after: string[] };
  edges?: { before: BoardEdge[]; after: BoardEdge[] };
}
export function boardHistory(before: Board, after: Board): BoardHistoryEntry | null {
  const tasks: Delta<Task>[] = [];
  for (const [id, next] of Object.entries(after.tasks)) {
    const old = before.tasks[id];
    if (!old) continue;
    const a: Partial<Task> = {},
      b: Partial<Task> = {};
    for (const key of [
      "pos",
      "folderId",
      "previousFolderId",
      "width",
      "height",
      "title",
      "blocks",
      "priority",
      "tags",
      "due",
      "status",
      "deleted",
      "deletedAt",
    ] as const) {
      if (JSON.stringify(old[key]) !== JSON.stringify(next[key])) {
        Object.assign(a, { [key]: old[key] });
        Object.assign(b, { [key]: next[key] });
      }
    }
    if (Object.keys(a).length) tasks.push({ id, before: a, after: b });
  }
  const folders: Delta<Folder>[] = [];
  for (const next of after.folders ?? []) {
    const old = before.folders?.find((f) => f.id === next.id);
    if (old && (old.deleted !== next.deleted || old.name !== next.name))
      folders.push({
        id: next.id,
        before: { deleted: !!old.deleted, name: old.name },
        after: { deleted: !!next.deleted, name: next.name },
      });
  }
  const oldOrder = (before.folders ?? []).map((f) => f.id),
    newOrder = (after.folders ?? []).map((f) => f.id);
  const entry: BoardHistoryEntry = {
    tasks,
    folders,
    ...(JSON.stringify(before.noteOrder) !== JSON.stringify(after.noteOrder)
      ? { noteOrder: { before: before.noteOrder ?? [], after: after.noteOrder ?? [] } }
      : {}),
    ...(oldOrder.join() !== newOrder.join()
      ? { folderOrder: { before: oldOrder, after: newOrder } }
      : {}),
    ...(JSON.stringify(before.edges) !== JSON.stringify(after.edges)
      ? { edges: { before: before.edges ?? [], after: after.edges ?? [] } }
      : {}),
  };
  return tasks.length || folders.length || entry.noteOrder || entry.folderOrder || entry.edges
    ? entry
    : null;
}
export function applyHistory(
  board: Board,
  entry: BoardHistoryEntry,
  side: "before" | "after",
): Board {
  const tasks = { ...board.tasks };
  for (const delta of entry.tasks)
    if (tasks[delta.id]) tasks[delta.id] = { ...tasks[delta.id]!, ...delta[side] };
  let folders = (board.folders ?? []).map((f) => ({
    ...f,
    ...entry.folders.find((d) => d.id === f.id)?.[side],
  }));
  if (entry.folderOrder) {
    const order = entry.folderOrder[side];
    folders = [
      ...order.map((id) => folders.find((f) => f.id === id)).filter((f): f is Folder => !!f),
      ...folders.filter((f) => !order.includes(f.id)),
    ];
  }
  let edges = board.edges;
  if (entry.edges) {
    const touched = new Set(
      [...entry.edges.before, ...entry.edges.after]
        .filter(
          (e) =>
            JSON.stringify(entry.edges!.before.find((x) => x.id === e.id)) !==
            JSON.stringify(entry.edges!.after.find((x) => x.id === e.id)),
        )
        .map((e) => e.id),
    );
    edges = [
      ...(edges ?? []).filter((e) => !touched.has(e.id)),
      ...entry.edges[side].filter(
        (e) =>
          touched.has(e.id) &&
          tasks[e.source] &&
          !tasks[e.source]!.deleted &&
          tasks[e.target] &&
          !tasks[e.target]!.deleted,
      ),
    ];
  }
  return {
    ...board,
    tasks,
    folders,
    columns: Object.fromEntries(
      (["todo", "inprogress", "done"] as const).map((status) => [
        status,
        [
          ...board.columns[status].filter(
            (id) => tasks[id] && !tasks[id]!.deleted && tasks[id]!.status === status,
          ),
          ...Object.values(tasks)
            .filter(
              (t) => !t.deleted && t.status === status && !board.columns[status].includes(t.id),
            )
            .map((t) => t.id),
        ],
      ]),
    ) as Board["columns"],
    ...(entry.noteOrder
      ? {
          noteOrder: [
            ...entry.noteOrder[side].filter((id) => tasks[id]),
            ...Object.keys(tasks).filter((id) => !entry.noteOrder![side].includes(id)),
          ],
        }
      : {}),
    ...(edges ? { edges } : {}),
  };
}
