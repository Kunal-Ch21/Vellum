/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { Board, Config, Task, Folder } from "@/types/board";
import { normalizeBoard, normalizeConfig, DEFAULT_CONFIG } from "./board-helpers";
import { noteText, parseNote } from "./nlm-note";
export const META = ".vellum/workspace.json";
export interface TreeFile {
  path: string;
  text: string;
}
export interface TreeSnapshot {
  files: TreeFile[];
  directories: string[];
}
export interface TreeWrite {
  path: string;
  text: string;
  expected: string | null;
}
export interface TreePlan {
  writes: TreeWrite[];
  remove: { path: string; expected: string }[];
  directories: string[];
  removeDirectories: string[];
}
export const emptyTree = (): TreeSnapshot => ({ files: [], directories: [] });
export function safeName(value: string) {
  let name =
    value
      .normalize("NFC")
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
      .replace(/[. ]+$/g, "")
      .trim()
      .slice(0, 90) || "Untitled";
  if (name.startsWith(".") || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(name))
    name = "_" + name;
  return name;
}
export function safeTreePath(p: string) {
  return (
    p === META ||
    /^(?:[^./\\][^/\\]*\/)?[^./\\][^/\\]*\.nlm$/i.test(p) ||
    /^\.vellum\/trash\/[^./\\][^/\\]*\.nlm$/i.test(p)
  );
}
function metadata(tree: TreeSnapshot) {
  const f = tree.files.find((f) => f.path === META);
  if (!f) return null;
  const m = JSON.parse(f.text);
  if (
    m.format !== "vellum-directory" ||
    m.version !== 1 ||
    !m.board ||
    !m.config ||
    !Array.isArray(m.folders) ||
    !Array.isArray(m.owned)
  )
    throw Error("Unrecognized directory metadata. Originals have not been changed.");
  return m;
}
export function readDirectory(
  tree: TreeSnapshot,
): { version: string; board: Board; config: Config } | null {
  const m = metadata(tree);
  if (!m && !tree.files.some((f) => /\.nlm$/i.test(f.path)) && !tree.directories.length)
    return null;
  const folders: Folder[] = (m?.board.folders ?? []).map((f: Folder) => ({ ...f }));
  const dirMap = new Map<string, string>();
  for (const path of tree.directories) {
    if (path.startsWith(".")) continue;
    const saved = m?.folders.find((f: { path: string }) => f.path === path);
    let f = saved ? folders.find((f) => f.id === saved.id) : undefined;
    if (!f) {
      f = { id: crypto.randomUUID(), name: path };
      folders.push(f);
    }
    dirMap.set(path, f.id);
  }
  // Missing on-disk folders are not resurrected. Trashed folders remain recoverable metadata.
  const present = new Set(dirMap.values());
  const kept = folders.filter((f) => f.deleted || present.has(f.id));
  const tasks: Record<string, Task> = Object.create(null);
  for (const file of tree.files) {
    if (!/\.nlm$/i.test(file.path)) continue;
    if (!safeTreePath(file.path)) throw Error("Unsafe note path.");
    let n: Task;
    try {
      n = parseNote(file.text);
    } catch {
      throw Error(
        "Cannot read " +
          file.path +
          ". Fix or move this file before reconnecting; it was not overwritten.",
      );
    }
    if (Object.hasOwn(tasks, n.id))
      throw Error(
        "Duplicate note identity in " +
          file.path +
          ". Import copies through the app to assign new identities.",
      );
    const trash = file.path.startsWith(".vellum/trash/");
    const dir = file.path.includes("/") ? file.path.split("/")[0]! : null;
    tasks[n.id] = {
      ...n,
      folderId: trash ? (n.folderId ?? null) : dir ? (dirMap.get(dir) ?? null) : null,
      deleted: trash,
      deletedAt: trash ? (n.deletedAt ?? Date.now()) : null,
    };
  }
  const columns = { todo: [] as string[], inprogress: [] as string[], done: [] as string[] };
  for (const key of ["todo", "inprogress", "done"] as const) {
    const old: string[] = m?.board.columns?.[key] ?? [];
    columns[key] = [
      ...new Set([
        ...old.filter((id) => tasks[id]?.status === key && !tasks[id]?.deleted),
        ...Object.values(tasks)
          .filter((t) => t.status === key && !t.deleted)
          .map((t) => t.id),
      ]),
    ];
  }
  const board = normalizeBoard({ ...m?.board, columns, folders: kept, tasks });
  return { version: "v6", board, config: normalizeConfig(m?.config ?? DEFAULT_CONFIG) };
}
function unique(base: string, extension: string, used: Map<string, string>, owner: string) {
  let name = base + extension,
    i = 2;
  while (used.has(name.toLowerCase()) && used.get(name.toLowerCase()) !== owner)
    name = base + " (" + i++ + ")" + extension;
  used.set(name.toLowerCase(), owner);
  return name;
}
export function planDirectory(
  payload: { board: Board; config: Config },
  tree: TreeSnapshot,
): { plan: TreePlan; snapshot: TreeSnapshot } {
  const m = metadata(tree),
    before = new Map(tree.files.map((f) => [f.path, f.text])),
    owners = new Map<string, string>();
  for (const f of tree.files) {
    if (/\.nlm$/i.test(f.path)) owners.set(f.path.toLowerCase(), parseNote(f.text).id);
  }
  const usedDirs = new Map<string, string>();
  for (const p of tree.directories)
    usedDirs.set(
      p.toLowerCase(),
      m?.folders.find((f: { path: string }) => f.path === p)?.id ??
        payload.board.folders?.find((f) => !f.deleted && safeName(f.name) === p)?.id ??
        "external:" + p,
    );
  const folderPaths = new Map<string, string>();
  for (const folder of payload.board.folders ?? []) {
    if (folder.deleted) continue;
    folderPaths.set(folder.id, unique(safeName(folder.name), "", usedDirs, folder.id));
  }
  const next = new Map<string, string>();
  const owned: { path: string; id: string }[] = [];
  for (const task of Object.values(payload.board.tasks)) {
    const folder = task.folderId ? folderPaths.get(task.folderId) : null;
    const prefix = task.deleted ? ".vellum/trash/" : folder ? folder + "/" : "";
    const names = new Map<string, string>();
    for (const [p, id] of owners) {
      const i = p.lastIndexOf("/");
      if (p.slice(0, i + 1).toLowerCase() === prefix.toLowerCase()) names.set(p.slice(i + 1), id);
    }
    const filename = unique(safeName(task.title), ".nlm", names, task.id),
      wanted = prefix + filename;
    const path =
      tree.files.find(
        (f) =>
          f.path.toLowerCase() === wanted.toLowerCase() &&
          /\.nlm$/i.test(f.path) &&
          parseNote(f.text).id === task.id,
      )?.path ?? wanted;
    owners.set(path.toLowerCase(), task.id);
    next.set(path, noteText(task));
    owned.push({ path, id: task.id });
  }
  const folders = [...folderPaths].map(([id, path]) => ({ id, path }));
  const meta =
    JSON.stringify(
      {
        format: "vellum-directory",
        version: 1,
        board: { ...payload.board, tasks: undefined },
        config: payload.config,
        folders,
        owned,
      },
      null,
      2,
    ) + "\n";
  next.set(META, meta);
  const sizes = [...next.values()].map((text) => new TextEncoder().encode(text).byteLength);
  if (
    sizes.length > 10000 ||
    sizes.some((n) => n > 32 * 1024 * 1024) ||
    sizes.reduce((a, b) => a + b, 0) > 128 * 1024 * 1024
  )
    throw Error(
      "Workspace exceeds directory safety limits. Export or split large notes before saving to this folder; local recovery has been kept.",
    );
  const writes = [...next]
    .filter(([p, text]) => before.get(p) !== text)
    .map(([path, text]) => ({ path, text, expected: before.get(path) ?? null }));
  const managed = new Set<string>((m?.owned ?? []).map((f: { path: string }) => f.path));
  // Explicitly adopted loose .nlm files are managed after first successful load/write as well.
  for (const file of tree.files) if (/\.nlm$/i.test(file.path)) managed.add(file.path);
  const remove = [...managed]
    .filter((path) => before.has(path) && !next.has(path))
    .map((path) => ({ path, expected: before.get(path)! }));
  const dirs = [...folderPaths.values()];
  if (Object.values(payload.board.tasks).some((t) => t.deleted)) dirs.push(".vellum/trash");
  dirs.push(".vellum");
  const removeDirectories = (m?.folders ?? [])
    .map((f: { path: string }) => f.path)
    .filter((p: string) => !dirs.includes(p));
  return {
    plan: { writes, remove, directories: dirs, removeDirectories },
    snapshot: {
      files: [...next].map(([path, text]) => ({ path, text })),
      directories: dirs.filter((p) => !p.startsWith(".")),
    },
  };
}
