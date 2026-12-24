/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { paint } from "@/lib/ai/colors";
import { applyAiChange, revertAiChange, type AiChange, type AiInverse } from "@/lib/ai/board";
import { importNotes } from "@/lib/import-notes";
import { packWorkspace } from "@/lib/vlm-package";
import { Capacitor } from "@capacitor/core";
import { boardHistory, applyHistory, type BoardHistoryEntry } from "@/lib/board-history";
import { applyPalette } from "@/lib/palettes";
import { playUISound } from "@/lib/ui-audio";
import { websiteDemoTheme, isDemo as isDemoStorage } from "@/lib/demo-board";
import {
  deleteFolder as changeFolder,
  moveNote,
  notebookOrder,
  nextNotePosition,
  shiftItem,
} from "@/lib/notebook";
import { saveExport } from "@/lib/platform";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Board, BoardEdge, ColumnKey, Config, Tag, Task, ThemeName } from "@/types/board";
import {
  DEFAULT_BOARD,
  DEFAULT_CONFIG,
  generateTaskId,
  layoutCanvasPositions,
} from "@/lib/board-helpers";
import { type ImportResult } from "@/lib/import-validate";
import { storage } from "@/lib/storage";

const COL_KEYS: ColumnKey[] = ["todo", "inprogress", "done"];

export const useBoardStore = () => {
  const [board, setBoard] = useState<Board>(DEFAULT_BOARD);
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);
  const [isLoaded, setIsLoaded] = useState(false);
  const boardRef = useRef(board);
  const configRef = useRef(config);
  boardRef.current = board;
  configRef.current = config;

  useEffect(() => {
    // Give tasks saved before the canvas era a tidy starting position.
    let alive = true;
    const load = () => {
      if (!alive) return;
      const b = layoutCanvasPositions(storage.loadBoard() ?? DEFAULT_BOARD),
        saved = storage.loadConfig() ?? DEFAULT_CONFIG,
        c = isDemoStorage()
          ? { ...saved, theme: websiteDemoTheme(), colorTheme: "forest", background: null }
          : saved;
      boardRef.current = b;
      configRef.current = c;
      setBoard(b);
      setConfig(c);
      setIsLoaded(true);
    };
    if (
      (typeof indexedDB === "undefined" && !window.vellumFiles && !Capacitor.isNativePlatform()) ||
      isDemoStorage()
    )
      load();
    else void storage.initialize().then(load);
    return () => {
      alive = false;
      storage.flush();
    };
  }, []);

  const saveBoard = useCallback((next: Board) => {
    boardRef.current = next;
    setBoard(next);
    storage.saveBoard(next);
    // Drop tags that no task uses any more.
    const used = new Set(Object.values(next.tasks).flatMap((t) => t.tags.map((g) => g.name)));
    const cfg = configRef.current;
    const kept = (cfg.allTags ?? []).filter((t) => used.has(t.name));
    if (kept.length !== (cfg.allTags ?? []).length) {
      const nextCfg = { ...cfg, allTags: kept };
      configRef.current = nextCfg;
      setConfig(nextCfg);
      storage.saveConfig(nextCfg);
    }
  }, []);

  const saveConfig = useCallback((next: Config) => {
    configRef.current = next;
    setConfig(next);
    storage.saveConfig(next);
  }, []);

  useEffect(() => {
    if (!isDemoStorage()) return;
    const sync = (theme: "light" | "dark") => {
      if (configRef.current.theme === theme && configRef.current.colorTheme === "forest") return;
      saveConfig({ ...configRef.current, theme, colorTheme: "forest", background: null });
    };
    const message = (event: MessageEvent) => {
      if (
        event.origin !== location.origin ||
        event.source !== window.parent ||
        event.data?.type !== "vellum:demo-theme" ||
        !["light", "dark"].includes(event.data.theme)
      )
        return;
      sync(event.data.theme);
    };
    const changed = (event: StorageEvent) => {
      if (event.key === "vellum-site-theme") sync(websiteDemoTheme());
    };
    window.addEventListener("message", message);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener("message", message);
      window.removeEventListener("storage", changed);
    };
  }, [saveConfig]);

  const updateBoard = useCallback(
    (fn: (b: Board) => Board) => saveBoard(fn(boardRef.current)),
    [saveBoard],
  );

  const history = useRef<{ past: BoardHistoryEntry[]; future: BoardHistoryEntry[] }>({
    past: [],
    future: [],
  });
  const [historyVersion, setHistoryVersion] = useState(0);
  const commitBoard = useCallback(
    (fn: (b: Board) => Board) => {
      const before = boardRef.current,
        after = fn(before),
        entry = boardHistory(before, after);
      if (entry) {
        history.current.past.push(entry);
        history.current.past = history.current.past.slice(-60);
        history.current.future = [];
        setHistoryVersion((v) => v + 1);
      }
      saveBoard(after);
    },
    [saveBoard],
  );
  const undo = () => {
    const entry = history.current.past.pop();
    if (!entry) return;
    history.current.future.push(entry);
    saveBoard(applyHistory(boardRef.current, entry, "before"));
    setHistoryVersion((v) => v + 1);
  };
  const redo = () => {
    const entry = history.current.future.pop();
    if (!entry) return;
    history.current.past.push(entry);
    saveBoard(applyHistory(boardRef.current, entry, "after"));
    setHistoryVersion((v) => v + 1);
  };
  void historyVersion;
  /** Puts back the blocks removed by the latest matching deletion. Returns how many. */
  const restoreDeleted = (noteIds: string[], type?: string) => {
    for (const entry of [...history.current.past].reverse()) {
      for (const delta of entry.tasks) {
        const now = boardRef.current.tasks[delta.id];
        const before = delta.before.blocks,
          after = delta.after.blocks;
        if (!now || !before || !after || (noteIds.length && !noteIds.includes(delta.id))) continue;
        const lost = before.filter(
          (b) =>
            (!type || b.type === type) &&
            !after.some((x) => x.id === b.id) &&
            !now.blocks.some((x) => x.id === b.id),
        );
        if (!lost.length) continue;
        const blocks = [...now.blocks];
        for (const block of lost)
          blocks.splice(Math.min(blocks.length, before.indexOf(block)), 0, block);
        commitBoard((b) => ({
          ...b,
          tasks: { ...b.tasks, [delta.id]: { ...b.tasks[delta.id]!, blocks } },
        }));
        return lost.length;
      }
    }
    return 0;
  };
  /* ---------- theme ---------- */
  useEffect(() => {
    if (typeof document === "undefined") return;
    return applyPalette(config.theme, config.colorTheme);
  }, [config.theme, config.colorTheme]);

  /* ---------- background image ---------- */
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (config.background) {
      root.style.setProperty("--app-bg-image", `url("${config.background}")`);
      root.classList.add("has-bg-image");
    } else {
      root.style.removeProperty("--app-bg-image");
      root.classList.remove("has-bg-image");
    }
  }, [config.background]);

  const setBackground = useCallback(
    (dataUrl: string | null) => saveConfig({ ...configRef.current, background: dataUrl }),
    [saveConfig],
  );

  const setTheme = useCallback(
    (theme: ThemeName) => saveConfig({ ...configRef.current, theme }),
    [saveConfig],
  );

  const setColumnColor = useCallback(
    (col: ColumnKey, color: string) =>
      saveConfig({
        ...configRef.current,
        colColors: { ...configRef.current.colColors, [col]: color },
      }),
    [saveConfig],
  );

  const setShortcuts = useCallback(
    (shortcuts: Record<string, string>, shortcutsEnabled?: boolean) =>
      saveConfig({
        ...configRef.current,
        shortcuts,
        shortcutsEnabled: shortcutsEnabled ?? configRef.current.shortcutsEnabled,
      }),
    [saveConfig],
  );

  /* ---------- tasks ---------- */
  const createTask = useCallback(
    (data: Omit<Task, "id" | "deleted" | "deletedAt">) => {
      const id = generateTaskId();
      updateBoard((b) => ({
        ...b,
        tasks: {
          ...b.tasks,
          [id]: {
            ...data,
            pos: data.pos ?? nextNotePosition(b),
            id,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            deleted: false,
            deletedAt: null,
          },
        },
        columns: { ...b.columns, [data.status]: [...b.columns[data.status], id] },
        noteOrder: [id, ...notebookOrder(b)],
      }));
      return id;
    },
    [updateBoard],
  );

  const editTask = useCallback(
    (taskId: string, updates: Partial<Task>) => {
      commitBoard((b) => {
        const existing = b.tasks[taskId];
        if (!existing) return b;
        const nextStatus = (updates.status ?? existing.status) as ColumnKey;
        const columns = { ...b.columns };
        if (nextStatus !== existing.status) {
          COL_KEYS.forEach((k) => {
            columns[k] = columns[k].filter((id) => id !== taskId);
          });
          columns[nextStatus] = [...columns[nextStatus], taskId];
        }
        return {
          ...b,
          columns,
          tasks: {
            ...b.tasks,
            [taskId]: { ...existing, ...updates, updatedAt: Date.now(), status: nextStatus },
          },
        };
      });
    },
    [commitBoard],
  );

  /** One AI reply applied in one step. Returns a function that takes it back. */
  const addTag = useCallback(
    (tag: Tag): { exists: boolean; tag: Tag } => {
      const existing = configRef.current.allTags.find(
        (t) => t.name.toLowerCase() === tag.name.trim().toLowerCase(),
      );
      if (existing) return { exists: true, tag: existing };
      const clean: Tag = { ...tag, name: tag.name.trim() };
      saveConfig({ ...configRef.current, allTags: [...configRef.current.allTags, clean] });
      return { exists: false, tag: clean };
    },
    [saveConfig],
  );

  const applyAi = useCallback(
    (change: AiChange) => {
      let inverse: AiInverse | null = null;
      // New tag names get a colour and join the tag list; known ones keep theirs.
      const before = { allTags: configRef.current.allTags, theme: configRef.current.theme };
      const tagFor = (name: string) => addTag(paint([{ name }], configRef.current.allTags)[0]!).tag;
      const tags = new Map(
        (change.meta ?? [])
          .flatMap((m) => [...(m.patch.tags ?? []), ...(m.patch.addTags ?? [])])
          .map((name) => [name.toLowerCase(), tagFor(name)]),
      );
      commitBoard((b) => {
        const result = applyAiChange(
          b,
          { ...change, tagFor: (name) => tags.get(name.toLowerCase()) ?? tagFor(name) },
          generateTaskId,
          nextNotePosition,
        );
        inverse = result.inverse;
        return result.board;
      });
      if (change.tagStyles || change.tagDelete || change.theme) {
        const low = (v: string) => v.toLowerCase();
        const styles = new Map((change.tagStyles ?? []).map((t) => [low(t.name), t]));
        const gone = new Set((change.tagDelete ?? []).map(low));
        const list = configRef.current.allTags;
        saveConfig({
          ...configRef.current,
          allTags: [
            ...list.map((t) => ({ ...t, ...(styles.get(low(t.name)) ?? {}), name: t.name })),
            ...[...styles.values()].filter((s) => !list.some((t) => low(t.name) === low(s.name))),
          ].filter((t) => !gone.has(low(t.name))),
          theme: change.theme ?? configRef.current.theme,
        });
      }
      return () => {
        if (inverse) commitBoard((b) => revertAiChange(b, inverse!));
        saveConfig({ ...configRef.current, allTags: before.allTags, theme: before.theme });
      };
    },
    [commitBoard, addTag, saveConfig],
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      playUISound("delete");
      commitBoard((b) => {
        const existing = b.tasks[taskId];
        if (!existing) return b;
        const columns = { ...b.columns };
        COL_KEYS.forEach((k) => {
          columns[k] = columns[k].filter((id) => id !== taskId);
        });
        return {
          ...b,
          columns,
          tasks: { ...b.tasks, [taskId]: { ...existing, deleted: true, deletedAt: Date.now() } },
        };
      });
    },
    [commitBoard],
  );

  const restoreTasks = useCallback(
    (ids: string[]) => {
      playUISound("restore");
      commitBoard((b) => {
        const tasks = { ...b.tasks };
        const columns = { ...b.columns };
        ids.forEach((id) => {
          const t = tasks[id];
          if (!t) return;
          const status = (t.status ?? "todo") as ColumnKey;
          tasks[id] = { ...t, deleted: false, deletedAt: null };
          if (!columns[status].includes(id)) columns[status] = [...columns[status], id];
        });
        return { ...b, tasks, columns };
      });
    },
    [commitBoard],
  );

  const purgeTasks = useCallback(
    (ids: string[]) => {
      updateBoard((b) => {
        const tasks = { ...b.tasks };
        ids.forEach((id) => delete tasks[id]);
        const columns = { ...b.columns };
        COL_KEYS.forEach((k) => {
          columns[k] = columns[k].filter((id) => !ids.includes(id));
        });
        return { ...b, tasks, columns };
      });
    },
    [updateBoard],
  );

  const moveTask = useCallback(
    (taskId: string, toColumn: ColumnKey, toIndex?: number) => {
      commitBoard((b) => {
        const existing = b.tasks[taskId];
        if (!existing) return b;
        const columns: Record<ColumnKey, string[]> = {
          todo: [...b.columns.todo],
          inprogress: [...b.columns.inprogress],
          done: [...b.columns.done],
        };
        COL_KEYS.forEach((k) => {
          columns[k] = columns[k].filter((id) => id !== taskId);
        });
        const idx =
          typeof toIndex === "number" && toIndex >= 0
            ? Math.min(toIndex, columns[toColumn].length)
            : columns[toColumn].length;
        columns[toColumn].splice(idx, 0, taskId);
        return {
          ...b,
          columns,
          tasks: { ...b.tasks, [taskId]: { ...existing, status: toColumn } },
        };
      });
    },
    [commitBoard],
  );

  /* ---------- canvas positions, widths and connections ---------- */
  const setPosition = useCallback(
    (taskId: string, pos: { x: number; y: number }) => {
      commitBoard((b) => {
        const task = b.tasks[taskId];
        if (!task) return b;
        if (task.pos && task.pos.x === pos.x && task.pos.y === pos.y) return b;
        return { ...b, tasks: { ...b.tasks, [taskId]: { ...task, pos } } };
      });
    },
    [commitBoard],
  );

  const setTaskWidth = useCallback(
    (taskId: string, width: number) => {
      commitBoard((b) => {
        const task = b.tasks[taskId];
        if (!task) return b;
        if (task.width === width) return b;
        return { ...b, tasks: { ...b.tasks, [taskId]: { ...task, width } } };
      });
    },
    [commitBoard],
  );

  const setTaskSize = useCallback(
    (taskId: string, size: { width: number; height: number }) => {
      commitBoard((b) => {
        const task = b.tasks[taskId];
        if (!task) return b;
        if (task.width === size.width && task.height === size.height) return b;
        return { ...b, tasks: { ...b.tasks, [taskId]: { ...task, ...size } } };
      });
    },
    [commitBoard],
  );

  const connectTasks = useCallback(
    (
      source: string,
      target: string,
      sourceHandle?: string | undefined,
      targetHandle?: string | undefined,
    ) => {
      commitBoard((b) => {
        const from = b.tasks[source];
        const to = b.tasks[target];
        if (!from || from.deleted || !to || to.deleted || source === target) return b;
        const exists = (b.edges ?? []).some((e) => e.source === source && e.target === target);
        if (exists) return b;
        const edge: BoardEdge = {
          id: "E" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100),
          source,
          target,
          ...(sourceHandle ? { sourceHandle } : {}),
          ...(targetHandle ? { targetHandle } : {}),
        };
        return { ...b, edges: [...(b.edges ?? []), edge] };
      });
    },
    [commitBoard],
  );

  const disconnectEdge = useCallback(
    (edgeId: string) =>
      commitBoard((b) => ({ ...b, edges: (b.edges ?? []).filter((e) => e.id !== edgeId) })),
    [commitBoard],
  );

  const reconnectEdge = useCallback(
    (
      edgeId: string,
      next: { source: string; target: string; sourceHandle?: string; targetHandle?: string },
    ) => {
      commitBoard((b) => {
        if (next.source === next.target) return b;
        const from = b.tasks[next.source];
        const to = b.tasks[next.target];
        if (!from || from.deleted || !to || to.deleted) return b;
        return {
          ...b,
          edges: (b.edges ?? []).map((e) =>
            e.id === edgeId
              ? {
                  ...e,
                  source: next.source,
                  target: next.target,
                  ...(next.sourceHandle ? { sourceHandle: next.sourceHandle } : {}),
                  ...(next.targetHandle ? { targetHandle: next.targetHandle } : {}),
                }
              : e,
          ),
        };
      });
    },
    [commitBoard],
  );

  /* ---------- tags ---------- */
  const allTags = useMemo(() => config.allTags ?? [], [config.allTags]);

  /** Colors only — tag names are immutable. Propagates to every task. */
  const updateTagColors = useCallback(
    (name: string, color: string, textColor: string) => {
      saveConfig({
        ...configRef.current,
        allTags: configRef.current.allTags.map((t) =>
          t.name === name ? { ...t, color, textColor } : t,
        ),
      });
      const b = boardRef.current;
      const tasks: Record<string, Task> = {};
      Object.entries(b.tasks).forEach(([id, task]) => {
        tasks[id] = {
          ...task,
          tags: task.tags.map((t) => (t.name === name ? { ...t, color, textColor } : t)),
        };
      });
      saveBoard({ ...b, tasks });
    },
    [saveBoard, saveConfig],
  );

  const deleteTag = useCallback(
    (name: string) => {
      saveConfig({
        ...configRef.current,
        allTags: configRef.current.allTags.filter((t) => t.name !== name),
      });
      const b = boardRef.current;
      const tasks: Record<string, Task> = {};
      Object.entries(b.tasks).forEach(([id, task]) => {
        tasks[id] = { ...task, tags: task.tags.filter((t) => t.name !== name) };
      });
      saveBoard({ ...b, tasks });
    },
    [saveBoard, saveConfig],
  );

  /* ---------- import / export ---------- */
  const exportData = useCallback(async () => {
    const board = boardRef.current;
    const tasks: Record<string, Task> = {};
    Object.entries(board.tasks).forEach(([id, task]) => {
      const { desc: _legacyDesc, ...savedTask } = task as Task & { desc?: unknown };
      tasks[id] = savedTask;
    });
    const payload = {
      version: "v6",
      exportDate: new Date().toISOString(),
      board: { ...board, tasks },
      config: configRef.current,
    };
    const blob = packWorkspace(payload);
    const fileName = `vellum-${new Date().toISOString().slice(0, 10)}.vlm`;
    await saveExport(blob, fileName);
    return fileName;
  }, []);

  const importQueue = useRef<Promise<unknown>>(Promise.resolve());
  const importData = useCallback(
    async (file: File): Promise<ImportResult> => {
      const operation = importQueue.current
        .catch(() => {})
        .then(async () => {
          const { result, imported } = await importNotes(file, boardRef.current, configRef.current);
          if (result.ok && imported) {
            history.current = { past: [], future: [] };
            setHistoryVersion((v) => v + 1);
            saveBoard(imported.board);
            saveConfig(imported.config);
            await storage.settled();
          }
          return result;
        });
      importQueue.current = operation;
      return operation;
    },
    [saveBoard, saveConfig],
  );

  const setLayout = (layout: "notes" | "canvas") => saveConfig({ ...configRef.current, layout });
  const addFolder = (name: string) => {
    const id = crypto.randomUUID();
    updateBoard((b) => ({
      ...b,
      folders: [...(b.folders ?? []), { id, name: name.trim().slice(0, 100) || "Untitled folder" }],
    }));
    return id;
  };
  const renameFolder = (id: string, name: string) => {
    if (name.trim())
      commitBoard((b) => ({
        ...b,
        folders: (b.folders ?? []).map((f) =>
          f.id === id ? { ...f, name: name.trim().slice(0, 100) } : f,
        ),
      }));
  };
  const removeFolder = (id: string) => commitBoard((b) => changeFolder(b, id));
  const restoreFolder = (id: string) => commitBoard((b) => changeFolder(b, id, false));
  const reorderFolder = (id: string, target: string) =>
    commitBoard((b) => {
      const ids = (b.folders ?? []).map((f) => f.id);
      const next = shiftItem(ids, id, target);
      return { ...b, folders: next.map((k) => b.folders!.find((f) => f.id === k)!) };
    });
  const moveToFolder = (id: string, folderId: string | null) =>
    commitBoard((b) => {
      const next = moveNote(b, id, folderId);
      if (next === b) return b;
      return {
        ...next,
        tasks: { ...next.tasks, [id]: { ...next.tasks[id]!, previousFolderId: undefined } },
      };
    });
  const reorderNote = (id: string, target: string) =>
    commitBoard((b) => ({ ...b, noteOrder: shiftItem(notebookOrder(b), id, target) }));
  const deleteNotes = (ids: string[]) => {
    playUISound("delete");
    const selected = new Set(ids);
    updateBoard((b) => ({
      ...b,
      tasks: Object.fromEntries(
        Object.entries(b.tasks).map(([id, t]) => [
          id,
          selected.has(id) ? { ...t, deleted: true, deletedAt: Date.now() } : t,
        ]),
      ),
      columns: Object.fromEntries(
        COL_KEYS.map((k) => [k, b.columns[k].filter((id) => !selected.has(id))]),
      ) as Board["columns"],
    }));
  };
  const moveNotes = (ids: string[], folderId: string | null) =>
    commitBoard((b) => ids.reduce((next, id) => moveNote(next, id, folderId), b));
  const reorderNotes = (ids: string[], target: string, after = false) =>
    commitBoard((b) => {
      const order = notebookOrder(b),
        moving = order.filter((id) => ids.includes(id));
      if (ids.includes(target)) return b;
      const rest = order.filter((id) => !ids.includes(id)),
        index = rest.indexOf(target);
      if (index < 0) return b;
      rest.splice(index + (after ? 1 : 0), 0, ...moving);
      return { ...b, noteOrder: rest };
    });
  const reorderFolders = (id: string, target: string, after = false) =>
    commitBoard((b) => {
      if (id === target) return b;
      const folders = [...(b.folders ?? [])],
        from = folders.find((f) => f.id === id),
        rest = folders.filter((f) => f.id !== id),
        index = rest.findIndex((f) => f.id === target);
      if (!from || index < 0) return b;
      rest.splice(index + (after ? 1 : 0), 0, from);
      return { ...b, folders: rest };
    });
  const purgeFolder = (id: string) =>
    updateBoard((b) => ({
      ...b,
      folders: (b.folders ?? []).filter((f) => f.id !== id || !f.deleted),
      tasks: Object.fromEntries(
        Object.entries(b.tasks).map(([key, t]) => [
          key,
          t.previousFolderId === id ? { ...t, previousFolderId: undefined } : t,
        ]),
      ),
    }));
  const connectMany = (
    pairs: { source: string; target: string }[],
    sourceHandle?: string,
    targetHandle?: string,
  ) =>
    commitBoard((b) => {
      const edges = [...(b.edges ?? [])];
      for (const pair of pairs) {
        if (
          pair.source === pair.target ||
          !b.tasks[pair.source] ||
          !b.tasks[pair.target] ||
          b.tasks[pair.source]!.deleted ||
          b.tasks[pair.target]!.deleted ||
          edges.some((e) => e.source === pair.source && e.target === pair.target)
        )
          continue;
        edges.push({
          ...pair,
          id: crypto.randomUUID(),
          ...(sourceHandle ? { sourceHandle } : {}),
          ...(targetHandle ? { targetHandle } : {}),
        });
      }
      return { ...b, edges };
    });
  const setPreferences = (patch: Partial<Config>) => saveConfig({ ...configRef.current, ...patch });
  return {
    undo,
    redo,
    canUndo: history.current.past.length > 0,
    canRedo: history.current.future.length > 0,
    reorderNotes,
    reorderFolders,
    purgeFolder,
    connectMany,
    setPreferences,
    deleteNotes,
    moveNotes,
    setPositions: (positions: { id: string; position: { x: number; y: number } }[]) =>
      commitBoard((b) => ({
        ...b,
        tasks: {
          ...b.tasks,
          ...Object.fromEntries(
            positions
              .filter((n) => b.tasks[n.id])
              .map((n) => [n.id, { ...b.tasks[n.id]!, pos: n.position }]),
          ),
        },
      })),
    setLayout,
    addFolder,
    renameFolder,
    removeFolder,
    restoreFolder,
    reorderFolder,
    moveToFolder,
    reorderNote,
    board,
    config,
    allTags,
    isLoaded,
    setTheme,
    setBackground,
    setColumnColor,
    setShortcuts,
    createTask,
    editTask,
    applyAi,
    restoreDeleted,
    deleteTask,
    restoreTasks,
    purgeTasks,
    moveTask,
    setPosition,
    setTaskWidth,
    setTaskSize,
    connectTasks,
    disconnectEdge,
    reconnectEdge,
    addTag,
    updateTagColors,
    deleteTag,
    exportData,
    importData,
  };
};
