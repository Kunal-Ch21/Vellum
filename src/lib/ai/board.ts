/** Applies an AI reply to the board in one step, and can take exactly that step back. */
import type { Block, Board, BoardEdge, Tag, Task } from "@/types/board";
import type { NotePatch } from "./notes";
import { deleteFolder, moveNote } from "@/lib/notebook";
import type { Position } from "./canvas";

export interface AiChange {
  edits: { id: string; blocks: Block[] }[];
  creates: { title: string; blocks: Block[] }[];
  positions: Position[];
  connect: { source: string; target: string }[];
  disconnect: string[];
  folderId?: string | null;
  meta?: { id: string; patch: NotePatch }[];
  trash?: string[];
  tagStyles?: Tag[];
  tagDelete?: string[];
  folders?: { ids: string[]; folder: string }[];
  folderRenames?: { from: string; to: string }[];
  folderDeletes?: string[];
  sizes?: { id: string; width: number; height: number }[];
  theme?: string;
  /** Colours for tag names, existing or new. */
  tagFor?: (name: string) => Tag;
}
export interface AiInverse {
  /** Notes as they were before a title, status, tag or Trash change. */
  notes: Task[];
  tags: { id: string; tags: Tag[] }[];
  homes: { id: string; folderId: string | null | undefined }[];
  sizes: { id: string; width: number | undefined; height: number | undefined }[];
  folders?: Board["folders"];
  blocks: { id: string; blocks: Block[] }[];
  positions: { id: string; pos: Task["pos"] }[];
  created: string[];
  added: string[];
  removed: BoardEdge[];
}

export function applyAiChange(
  board: Board,
  change: AiChange,
  newId: () => string,
  place: (board: Board) => { x: number; y: number },
): { board: Board; inverse: AiInverse } {
  const inverse: AiInverse = {
    notes: [],
    tags: [],
    homes: [],
    sizes: [],
    blocks: [],
    positions: [],
    created: [],
    added: [],
    removed: [],
  };
  let next: Board = { ...board, tasks: { ...board.tasks } };
  const now = Date.now();
  for (const edit of change.edits) {
    const task = next.tasks[edit.id];
    if (!task) continue;
    inverse.blocks.push({ id: task.id, blocks: task.blocks });
    next.tasks[edit.id] = { ...task, blocks: edit.blocks, updatedAt: now };
  }
  for (const { id, position } of change.positions) {
    const task = next.tasks[id];
    if (!task) continue;
    inverse.positions.push({ id, pos: task.pos });
    next.tasks[id] = { ...task, pos: position };
  }
  for (const create of change.creates) {
    const id = newId();
    inverse.created.push(id);
    next.tasks[id] = {
      id,
      title: create.title,
      blocks: create.blocks,
      priority: "medium",
      tags: [],
      due: "",
      status: "todo",
      deleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      folderId: change.folderId ?? null,
      pos: place(next),
    };
    next = {
      ...next,
      columns: { ...next.columns, todo: [...next.columns.todo, id] },
      noteOrder: [id, ...(next.noteOrder ?? [])],
    };
  }
  const keepNote = (task: Task) => {
    if (!inverse.notes.some((t) => t.id === task.id)) inverse.notes.push(task);
  };
  /** Puts a note at the end of a status column, or in none. */
  const column = (id: string, status: Task["status"] | null) => {
    const columns = { ...next.columns };
    for (const key of ["todo", "inprogress", "done"] as const)
      columns[key] = columns[key].filter((x) => x !== id);
    if (status) columns[status] = [...columns[status], id];
    next = { ...next, columns };
  };
  const tag =
    change.tagFor ?? ((name: string): Tag => ({ name, color: "#e2e8f0", textColor: "#1e293b" }));
  for (const { id, patch } of change.meta ?? []) {
    const task = next.tasks[id];
    if (!task) continue;
    keepNote(task);
    const low = (v: string) => v.toLowerCase();
    let tags = patch.tags ? patch.tags.map(tag) : task.tags;
    if (patch.removeTags) {
      const gone = patch.removeTags.map(low);
      tags = tags.filter((t) => !gone.includes(low(t.name)));
    }
    for (const name of patch.addTags ?? [])
      if (!tags.some((t) => low(t.name) === low(name))) tags = [...tags, tag(name)];
    next.tasks[id] = {
      ...task,
      tags,
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.priority ? { priority: patch.priority } : {}),
      ...(patch.due !== undefined ? { due: patch.due } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      updatedAt: now,
    };
    if (patch.status && patch.status !== task.status) column(id, patch.status);
  }
  for (const id of change.trash ?? []) {
    const task = next.tasks[id];
    if (!task || task.deleted) continue;
    keepNote(task);
    next.tasks[id] = { ...task, deleted: true, deletedAt: now };
    column(id, null);
  }
  const low = (v: string) => v.trim().toLowerCase();
  if (change.tagStyles || change.tagDelete) {
    const styles = new Map((change.tagStyles ?? []).map((t) => [low(t.name), t]));
    const gone = new Set((change.tagDelete ?? []).map(low));
    for (const task of Object.values(next.tasks)) {
      if (!task.tags.some((t) => styles.has(low(t.name)) || gone.has(low(t.name)))) continue;
      inverse.tags.push({ id: task.id, tags: task.tags });
      next.tasks[task.id] = {
        ...task,
        tags: task.tags
          .filter((t) => !gone.has(low(t.name)))
          .map((t) => ({ ...t, ...(styles.get(low(t.name)) ?? {}), name: t.name })),
      };
    }
  }
  if (change.folders || change.folderRenames || change.folderDeletes) {
    inverse.folders = next.folders ?? [];
    const before = new Map(Object.values(next.tasks).map((t) => [t.id, t.folderId]));
    const find = (name: string) =>
      (next.folders ?? []).find((f) => !f.deleted && low(f.name) === low(name));
    const make = (name: string) => {
      const found = find(name);
      if (found) return found.id;
      const id = newId();
      next = { ...next, folders: [...(next.folders ?? []), { id, name: name.slice(0, 100) }] };
      return id;
    };
    for (const { from, to } of change.folderRenames ?? []) {
      const found = find(from);
      if (found)
        next = {
          ...next,
          folders: next.folders!.map((f) => (f.id === found.id ? { ...f, name: to } : f)),
        };
    }
    for (const { ids, folder } of change.folders ?? []) {
      const folderId = folder ? make(folder) : null;
      for (const id of ids) next = moveNote(next, id, folderId);
    }
    for (const name of change.folderDeletes ?? []) {
      const found = find(name);
      if (found) next = deleteFolder(next, found.id);
    }
    for (const task of Object.values(next.tasks))
      if (before.has(task.id) && before.get(task.id) !== task.folderId)
        inverse.homes.push({ id: task.id, folderId: before.get(task.id) });
    next = { ...next, tasks: { ...next.tasks } };
  }
  for (const { id, width, height } of change.sizes ?? []) {
    const task = next.tasks[id];
    if (!task) continue;
    inverse.sizes.push({ id, width: task.width, height: task.height });
    next.tasks[id] = { ...task, width, height };
  }
  let edges = next.edges ?? [];
  inverse.removed = edges.filter((e) => change.disconnect.includes(e.id));
  edges = edges.filter((e) => !change.disconnect.includes(e.id));
  for (const { source, target } of change.connect) {
    if (edges.some((e) => e.source === source && e.target === target)) continue;
    // Join the two sides that face each other.
    const a = next.tasks[source]?.pos,
      b = next.tasks[target]?.pos;
    const [out, into] =
      !a || !b
        ? ["right", "left"]
        : Math.abs(b.x - a.x) > Math.abs(b.y - a.y)
          ? b.x > a.x
            ? ["right", "left"]
            : ["left", "right"]
          : b.y > a.y
            ? ["bottom", "top"]
            : ["top", "bottom"];
    const edge = {
      id: "E" + newId(),
      source,
      target,
      sourceHandle: `s-${out}`,
      targetHandle: `t-${into}`,
    };
    inverse.added.push(edge.id);
    edges = [...edges, edge];
  }
  return { board: { ...next, edges }, inverse };
}

export function revertAiChange(board: Board, inverse: AiInverse): Board {
  const tasks = { ...board.tasks };
  for (const { id, blocks } of inverse.blocks) if (tasks[id]) tasks[id] = { ...tasks[id]!, blocks };
  let columns = board.columns;
  for (const { id, tags: old } of inverse.tags)
    if (tasks[id]) tasks[id] = { ...tasks[id]!, tags: old };
  for (const { id, folderId } of inverse.homes)
    if (tasks[id]) tasks[id] = { ...tasks[id]!, folderId: folderId ?? null };
  for (const { id, width, height } of inverse.sizes)
    if (tasks[id]) tasks[id] = { ...tasks[id]!, width: width!, height: height! };
  for (const before of inverse.notes) {
    const now = tasks[before.id];
    if (!now) continue;
    const { title, tags, priority, due, status, deleted, deletedAt } = before;
    tasks[before.id] = { ...now, title, tags, priority, due, status, deleted, deletedAt };
    if (!deleted && (now.deleted || now.status !== status)) {
      columns = Object.fromEntries(
        (["todo", "inprogress", "done"] as const).map((key) => [
          key,
          [...columns[key].filter((x) => x !== before.id), ...(key === status ? [before.id] : [])],
        ]),
      ) as Board["columns"];
    }
  }
  for (const { id, pos } of inverse.positions) {
    if (!tasks[id]) continue;
    const { pos: _now, ...rest } = tasks[id]!;
    tasks[id] = pos ? { ...rest, pos } : rest;
  }
  const gone = new Set(inverse.created);
  gone.forEach((id) => delete tasks[id]);
  const keep = (list: string[]) => list.filter((id) => !gone.has(id));
  return {
    ...board,
    tasks,
    columns: { ...columns, todo: keep(columns.todo) },
    ...(inverse.folders ? { folders: inverse.folders } : {}),
    ...(board.noteOrder ? { noteOrder: keep(board.noteOrder) } : {}),
    edges: [
      ...(board.edges ?? []).filter(
        (e) => !inverse.added.includes(e.id) && !gone.has(e.source) && !gone.has(e.target),
      ),
      ...inverse.removed,
    ],
  };
}
