/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { normalizeNotebook } from "./notebook";
import { searchTask } from "./search";
import { DEFAULT_SHORTCUTS, normalizeShortcuts } from "./shortcuts";
import type { Board, BoardEdge, ColumnKey, Config, Priority, Task } from "@/types/board";
import { normalizeBlocks } from "./blocks";
import { isValidDueDate } from "./dates";

export const DEFAULT_BOARD: Board = {
  columnOrder: ["todo", "inprogress", "done"],
  columns: { todo: [], inprogress: [], done: [] },
  tasks: {},
  edges: [],
};

export const DEFAULT_CONFIG: Config = {
  layout: "notes",
  theme: "light",
  colColors: {
    todo: "#5b8def",
    inprogress: "#f4a641",
    done: "#3fbf7f",
  },
  tagColors: {},
  tagTextColors: {},
  allTags: [],
  background: null,
  shortcuts: { ...DEFAULT_SHORTCUTS },
  shortcutsEnabled: true,
};

export const generateTaskId = (): string =>
  "T" + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 900 + 100);

export type DueKind = "past" | "today" | "soon" | "future" | "none";

export const getDueKind = (due: string): DueKind => {
  if (!due) return "none";
  const today = new Date().toISOString().slice(0, 10);
  if (due < today) return "past";
  if (due === today) return "today";
  const diff = new Date(due).getTime() - new Date(today).getTime();
  if (diff <= 3 * 24 * 60 * 60 * 1000) return "soon";
  return "future";
};

export const dueBadgeClass = (due: string): string => {
  switch (getDueKind(due)) {
    case "past":
      return "bg-danger-soft text-danger-strong";
    case "today":
      return "bg-warning-soft text-warning-strong";
    case "soon":
      return "bg-warning-soft text-warning-strong";
    case "future":
      return "bg-info-soft text-info-strong";
    default:
      return "bg-muted text-muted-foreground";
  }
};

export const priorityBadgeClass = (priority: Priority | string): string => {
  switch (priority) {
    case "low":
      return "bg-success-soft text-success-strong";
    case "medium":
      return "bg-warning-soft text-warning-strong";
    case "high":
      return "bg-danger-soft text-danger-strong";
    default:
      return "bg-muted text-muted-foreground";
  }
};

export const getContrastColor = (hexColor: string): string => {
  const hex = (hexColor || "#000000").replace("#", "");
  if (hex.length < 6) return "#ffffff";
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? "#111827" : "#ffffff";
};

/** Readable text color for a status color chosen in Settings. */
export const statusTextColor = (hexColor: string): string => getContrastColor(hexColor);

export const stripMarkdown = (text: string): string =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    // A symbol after a backslash is meant literally, so it is shown and the backslash is not.
    .replace(/\\([\\`*_~[\](){}<>#+\-.!|])/g, (_m, c: string) => `\uE000${c.charCodeAt(0)}\uE001`)
    .replace(/[*_~`>]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\uE000(\d+)\uE001/g, (_m, code: string) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();

export interface TaskFilters {
  search: string;
  priority: string;
  /** Selected tag names; a task matches when it carries any of them. */
  tags: string[];
  /** Restrict the canvas to one status; empty shows everything. */
  status: string;
}

export const taskMatches = (task: Task | undefined, f: TaskFilters): boolean => {
  if (!task || task.deleted) return false;
  if (f.search.trim() && !searchTask(task, f.search)) return false;
  if (f.priority && task.priority !== f.priority) return false;
  if (f.tags.length && !task.tags?.some((t) => f.tags.includes(t.name))) return false;
  if (f.status && task.status !== f.status) return false;
  return true;
};

/* ---------- canvas layout ---------- */

export const NODE_WIDTH_DEFAULT = 248;
export const NODE_WIDTH_MIN = 248;
export const NODE_WIDTH_MAX = 480;
export const NODE_HEIGHT_DEFAULT = 248;
export const NODE_HEIGHT_MIN = 248;
export const NODE_HEIGHT_MAX = 560;

const STATUS_KEYS: Task["status"][] = ["todo", "inprogress", "done"];
const LANE_GAP = 96;
const NODE_GAP_X = 72;
const NODE_GAP_Y = 56;
const NODE_ROW_HEIGHT = 300;
const LANE_WIDTH = NODE_WIDTH_MAX + NODE_GAP_X;

/**
 * Gives every task without a saved position a tidy spot on the canvas,
 * grouped into status lanes so boards migrated from columns read naturally.
 */
export const layoutCanvasPositions = (board: Board): Board => {
  const groups: Record<Task["status"], string[]> = { todo: [], inprogress: [], done: [] };
  const columnKeys = new Set<ColumnKey>(["todo", "inprogress", "done"]);
  let needsLayout = false;
  STATUS_KEYS.forEach((key) => {
    (board.columns[key] ?? []).forEach((id) => {
      const task = board.tasks[id];
      if (!task || task.deleted) return;
      groups[key].push(id);
      if (!task.pos) needsLayout = true;
    });
  });
  // Tasks that somehow fell out of every status still belong somewhere.
  Object.values(board.tasks).forEach((task) => {
    if (!task || task.deleted || task.pos) return;
    if (columnKeys.has(task.status) && board.columns[task.status]?.includes(task.id)) return;
    groups[task.status].push(task.id);
    needsLayout = true;
  });
  if (!needsLayout) return board;

  const tasks: Record<string, Task> = { ...board.tasks };
  let lane = 0;
  STATUS_KEYS.forEach((key) => {
    const ids = groups[key];
    if (!ids.length) return;
    const perRow = Math.max(1, Math.ceil(Math.sqrt(ids.length)));
    ids.forEach((id, index) => {
      const task = tasks[id];
      if (!task || task.pos) return;
      const row = Math.floor(index / perRow);
      const col = index % perRow;
      tasks[id] = {
        ...task,
        pos: {
          x: 120 + lane * LANE_WIDTH + col * (NODE_WIDTH_DEFAULT + NODE_GAP_X),
          y: 120 + row * (NODE_ROW_HEIGHT + NODE_GAP_Y),
        },
      };
    });
    lane += 1;
  });
  return { ...board, tasks };
};

let edgeSeq = 0;
export const generateEdgeId = (): string => {
  edgeSeq += 1;
  return `E${Date.now().toString(36)}-${edgeSeq}-${Math.floor(Math.random() * 900 + 100)}`;
};

const HANDLE_SIDES = ["top", "right", "bottom", "left"] as const;
const EDGE_SIDES = new Set(HANDLE_SIDES.flatMap((s) => [`s-${s}`, `t-${s}`]));

/** Rebuilds a validated, deduplicated edge list from raw saved data. */
export const normalizeEdges = (raw: unknown, tasks: Record<string, Task>): BoardEdge[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const edges: NonNullable<Board["edges"]> = [];
  raw.forEach((value) => {
    const e = value as Partial<BoardEdge> | null;
    if (!e || typeof e !== "object") return;
    const source = String(e.source ?? "");
    const target = String(e.target ?? "");
    if (!tasks[source] || !tasks[target]) return;
    if (source === target) return;
    if (tasks[source].deleted || tasks[target].deleted) return;
    const key = `${source}->${target}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push({
      id: String(e.id ?? generateEdgeId()),
      source,
      target,
      sourceHandle: e.sourceHandle && EDGE_SIDES.has(e.sourceHandle) ? e.sourceHandle : undefined,
      targetHandle: e.targetHandle && EDGE_SIDES.has(e.targetHandle) ? e.targetHandle : undefined,
    });
  });
  return edges;
};

/** Migrates older/partial saved data into the current shape. */
export const normalizeBoard = (raw: unknown): Board => {
  const b = raw as Partial<Board> | null;
  if (!b || typeof b !== "object" || !b.tasks) return DEFAULT_BOARD;
  const tasks: Record<string, Task> = {};
  Object.entries(b.tasks).forEach(([id, t]) => {
    const task = t as Task & { desc?: unknown };
    if (!task) return;
    tasks[id] = {
      id,
      folderId: typeof task.folderId === "string" ? task.folderId : null,
      previousFolderId:
        typeof task.previousFolderId === "string" ? task.previousFolderId : undefined,
      createdAt: typeof task.createdAt === "number" ? task.createdAt : undefined,
      updatedAt: typeof task.updatedAt === "number" ? task.updatedAt : undefined,
      title: task.title ?? "Untitled",
      blocks: normalizeBlocks(task.blocks, typeof task.desc === "string" ? task.desc : ""),
      priority: (task.priority as Priority) ?? "medium",
      tags: (task.tags ?? [])
        .map((tag) =>
          typeof tag === "string"
            ? { name: tag, color: "#5b8def", textColor: "#ffffff" }
            : {
                name: tag.name,
                color: tag.color ?? "#5b8def",
                textColor: tag.textColor ?? "#ffffff",
              },
        )
        .filter((tag) => !!tag.name),
      due: typeof task.due === "string" && isValidDueDate(task.due) ? task.due : "",
      status: (task.status as Task["status"]) ?? "todo",
      deleted: !!task.deleted,
      deletedAt: task.deletedAt ?? null,
      ...(task.pos && typeof task.pos.x === "number" && typeof task.pos.y === "number"
        ? { pos: { x: task.pos.x, y: task.pos.y } }
        : {}),
      ...(typeof task.width === "number" && task.width > 0 ? { width: task.width } : {}),
      ...(typeof task.height === "number" && task.height > 0 ? { height: task.height } : {}),
    };
  });
  const cols = b.columns ?? DEFAULT_BOARD.columns;
  const pick = (key: keyof Board["columns"]) =>
    (cols[key] ?? []).filter((id) => tasks[id] && !tasks[id].deleted);
  return {
    columnOrder: ["todo", "inprogress", "done"],
    columns: { todo: pick("todo"), inprogress: pick("inprogress"), done: pick("done") },
    tasks,
    edges: normalizeEdges(b.edges, tasks),
    ...normalizeNotebook(b, tasks),
  };
};

const normalizeCanvasViews = (raw: Config["canvasViews"]) =>
  Object.fromEntries(
    Object.entries(raw ?? {})
      .slice(0, 1000)
      .filter(
        ([, v]) =>
          v &&
          Number.isFinite(v.x) &&
          Number.isFinite(v.y) &&
          Number.isFinite(v.zoom) &&
          v.zoom >= 0.15 &&
          v.zoom <= 2.5,
      ),
  );
export const normalizeConfig = (raw: unknown): Config => {
  const c = raw as Partial<Config> | null;
  if (!c || typeof c !== "object") return DEFAULT_CONFIG;
  const ids = ["light", "dark", "midnight"];
  const theme =
    c.theme === "midnight"
      ? "dark"
      : typeof c.theme === "string" && ids.includes(c.theme)
        ? c.theme
        : "light";
  return {
    theme,
    folderWidth:
      typeof c.folderWidth === "number" && Number.isFinite(c.folderWidth)
        ? Math.min(420, Math.max(170, c.folderWidth))
        : 220,
    notesWidth:
      typeof c.notesWidth === "number" && Number.isFinite(c.notesWidth)
        ? Math.min(620, Math.max(240, c.notesWidth))
        : 310,
    canvasViews: normalizeCanvasViews(c.canvasViews),
    colorTheme:
      typeof c.colorTheme === "string"
        ? c.colorTheme
        : c.theme === "midnight"
          ? "midnight-blue"
          : "slate",
    activeFolder: typeof c.activeFolder === "string" ? c.activeFolder : "all",
    noteSort: typeof c.noteSort === "string" ? c.noteSort : "manual",
    layout: c.layout === "canvas" ? "canvas" : "notes",
    colColors: { ...DEFAULT_CONFIG.colColors, ...(c.colColors ?? {}) },
    tagColors: c.tagColors ?? {},
    tagTextColors: c.tagTextColors ?? {},
    allTags: (c.allTags ?? []).filter((t) => t && t.name),
    background: typeof c.background === "string" ? c.background : null,
    shortcuts: normalizeShortcuts(c.shortcuts),
    shortcutsEnabled: c.shortcutsEnabled !== false,
  };
};

export function canvasCardSize(
  width: number | undefined,
  height: number | undefined,
  _android = false,
) {
  const w = typeof width === "number" && Number.isFinite(width) ? width : NODE_WIDTH_DEFAULT;
  const h = typeof height === "number" && Number.isFinite(height) ? height : NODE_HEIGHT_DEFAULT;
  return {
    width: Math.max(NODE_WIDTH_MIN, Math.min(NODE_WIDTH_MAX, w)),
    height: Math.max(NODE_HEIGHT_MIN, Math.min(NODE_HEIGHT_MAX, h)),
  };
}
