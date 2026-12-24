/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { notebookOrder } from "./notebook";
import type { Board, ColumnKey, Config, Tag, Task } from "@/types/board";
import { normalizeEdges } from "./board-helpers";

const COLUMN_KEYS: ColumnKey[] = ["todo", "inprogress", "done"];

const normalizeTaskTags = (task: Task, tagRegistry: Map<string, Tag>): Task => {
  const seenTaskTags = new Set<string>();
  const tags = task.tags.flatMap((tag) => {
    const name = tag.name.trim();
    const key = name.toLocaleLowerCase();
    if (!key || seenTaskTags.has(key)) return [];
    seenTaskTags.add(key);
    const existing = tagRegistry.get(key);
    const canonical = existing ?? { ...tag, name };
    if (!existing) tagRegistry.set(key, canonical);
    return [canonical];
  });
  return { ...task, tags };
};

const createTagRegistry = (config: Config) => {
  const tagRegistry = new Map<string, Tag>();
  config.allTags.forEach((tag) => {
    const key = tag.name.trim().toLocaleLowerCase();
    if (key && !tagRegistry.has(key)) tagRegistry.set(key, tag);
  });
  return tagRegistry;
};

/** Replace tasks while retaining the current settings and canonical tag colors. */
export const replaceImportedTasks = (
  importedBoard: Board,
  currentConfig: Config,
): { board: Board; config: Config } => {
  const tagRegistry = createTagRegistry(currentConfig);
  const tasks = Object.fromEntries(
    Object.entries(importedBoard.tasks).map(([id, task]) => [
      id,
      normalizeTaskTags(task, tagRegistry),
    ]),
  );

  return {
    board: { ...importedBoard, tasks },
    config: { ...currentConfig, allTags: [...tagRegistry.values()] },
  };
};

/** Add imported tasks without importing settings or replacing existing task ids. */
export const mergeImportedTasks = (
  currentBoard: Board,
  importedBoard: Board,
  currentConfig: Config,
  targetFolderId?: string | null,
): { board: Board; config: Config } => {
  const tasks: Record<string, Task> = { ...currentBoard.tasks };
  const columns: Record<ColumnKey, string[]> = {
    todo: [...currentBoard.columns.todo],
    inprogress: [...currentBoard.columns.inprogress],
    done: [...currentBoard.columns.done],
  };

  const folders = [...(currentBoard.folders ?? [])];
  const folderMap = new Map<string, string>();
  for (const source of importedBoard.folders ?? []) {
    let id = source.id;
    while (folders.some((f) => f.id === id)) id += "-import";
    folderMap.set(source.id, id);
    folders.push({ ...source, id });
  }
  const tagRegistry = createTagRegistry(currentConfig);

  const orderedIds = COLUMN_KEYS.flatMap((column) => importedBoard.columns[column]);
  Object.keys(importedBoard.tasks).forEach((id) => {
    if (!orderedIds.includes(id)) orderedIds.push(id);
  });

  const uploadedAt = Date.now();
  const idMap = new Map<string, string>();
  orderedIds.forEach((sourceId) => {
    const source = importedBoard.tasks[sourceId];
    if (!source) return;

    let targetId = sourceId;
    let suffix = 2;
    while (tasks[targetId]) {
      targetId = `${sourceId}-import-${suffix}`;
      suffix += 1;
    }

    const task = normalizeTaskTags(source, tagRegistry);
    task.id = targetId;
    task.createdAt = uploadedAt;
    task.folderId =
      targetFolderId !== undefined
        ? targetFolderId
        : source.folderId
          ? (folderMap.get(source.folderId) ?? null)
          : null;
    task.previousFolderId = source.previousFolderId
      ? folderMap.get(source.previousFolderId)
      : undefined;
    idMap.set(sourceId, targetId);
    tasks[targetId] = task;
    if (!task.deleted) columns[task.status].push(targetId);
  });

  // Mentions use stable ids. Remap imported links after the complete id map exists.
  for (const targetId of idMap.values()) {
    const task = tasks[targetId]!;
    tasks[targetId] = {
      ...task,
      blocks: task.blocks.map((block) =>
        block.type === "text"
          ? {
              ...block,
              text: block.text.replace(/\(#note=([^\s)]+)\)/g, (match, encoded: string) => {
                try {
                  const id = idMap.get(decodeURIComponent(encoded));
                  return id ? `(#note=${encodeURIComponent(id)})` : match;
                } catch {
                  return match;
                }
              }),
            }
          : block,
      ),
    };
  }
  // Remap saved connections onto the renamed ids and drop any that dangle.
  const remappedEdges = (importedBoard.edges ?? []).flatMap((edge) => {
    const source = idMap.get(edge.source);
    const target = idMap.get(edge.target);
    if (!source || !target) return [];
    return [{ ...edge, id: `${edge.id}-import-${source}`, source, target }];
  });

  return {
    board: {
      ...currentBoard,
      columns,
      tasks,
      folders,
      noteOrder: [
        ...notebookOrder(importedBoard)
          .map((id) => idMap.get(id))
          .filter((id): id is string => !!id),
        ...notebookOrder(currentBoard),
      ],
      edges: normalizeEdges([...(currentBoard.edges ?? []), ...remappedEdges], tasks),
    },
    config: { ...currentConfig, allTags: [...tagRegistry.values()] },
  };
};
