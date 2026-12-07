/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { Board, Folder, Task } from "@/types/board";

export function notebookOrder(board: Board): string[] {
  return [...new Set([...(board.noteOrder ?? []), ...Object.keys(board.tasks)])].filter(
    (id) => !!board.tasks[id],
  );
}
export function shiftItem<T>(items: T[], from: T, target: T): T[] {
  const next = items.filter((id) => id !== from),
    index = items.indexOf(target);
  if (!items.includes(from) || index < 0 || from === target) return items;
  next.splice(index, 0, from);
  return next;
}
export function moveNote(board: Board, id: string, folderId: string | null): Board {
  if (
    !board.tasks[id] ||
    (folderId && !(board.folders ?? []).some((f) => f.id === folderId && !f.deleted))
  )
    return board;
  return {
    ...board,
    tasks: { ...board.tasks, [id]: { ...board.tasks[id]!, folderId, previousFolderId: undefined } },
  };
}
export function deleteFolder(board: Board, id: string, deleted = true): Board {
  // Notes are retained; deleting a folder moves its notes to Unfiled. Restore rehomes notes
  // only if they were not explicitly moved elsewhere while the folder was in Trash.
  const tasks = { ...board.tasks };
  Object.values(tasks).forEach((t) => {
    if (deleted && t.folderId === id) tasks[t.id] = { ...t, folderId: null, previousFolderId: id };
    if (!deleted && t.previousFolderId === id && !t.folderId)
      tasks[t.id] = { ...t, folderId: id, previousFolderId: undefined };
  });
  return {
    ...board,
    tasks,
    folders: (board.folders ?? []).map((f) => (f.id === id ? { ...f, deleted } : f)),
  };
}
export function normalizeNotebook(raw: Partial<Board>, tasks: Record<string, Task>) {
  const seen = new Set<string>();
  const folders: Folder[] = Array.isArray(raw.folders)
    ? raw.folders.flatMap((f) => {
        if (
          !f ||
          typeof f.id !== "string" ||
          !f.id ||
          seen.has(f.id) ||
          typeof f.name !== "string" ||
          !f.name.trim()
        )
          return [];
        seen.add(f.id);
        return [{ id: f.id, name: f.name.trim().slice(0, 100), deleted: !!f.deleted }];
      })
    : [];
  const valid = new Set(folders.filter((f) => !f.deleted).map((f) => f.id));
  Object.values(tasks).forEach((t) => {
    if (t.folderId && !valid.has(t.folderId)) t.folderId = null;
  });
  const noteOrder = [
    ...new Set([
      ...(Array.isArray(raw.noteOrder) ? raw.noteOrder.filter((id) => typeof id === "string") : []),
      ...Object.keys(tasks),
    ]),
  ].filter((id) => !!tasks[id]);
  return { folders, noteOrder };
}

/** Find a free initial slot immediately; Notes-created cards must not stack at the origin. */
export function nextNotePosition(board: Board) {
  const tasks = Object.values(board.tasks).filter((t) => !t.deleted && t.pos);
  for (let i = 0; i < 10000; i++) {
    const x = 120 + (i % 4) * 430,
      y = 120 + Math.floor(i / 4) * 410;
    if (
      !tasks.some(
        (t) =>
          x < t.pos!.x + (t.width ?? 360) + 30 &&
          x + 390 > t.pos!.x &&
          y < t.pos!.y + (t.height ?? 320) + 30 &&
          y + 360 > t.pos!.y,
      )
    )
      return { x, y };
  }
  return { x: 120, y: Math.max(120, ...tasks.map((t) => t.pos!.y + (t.height ?? 320))) + 80 };
}
