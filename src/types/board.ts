/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
export type Priority = "low" | "medium" | "high";
export type ColumnKey = "todo" | "inprogress" | "done";
/** Built-in theme ids. */
export type ThemeName = string;

export const BUILTIN_THEMES: { id: string; name: string; description: string }[] = [
  { id: "light", name: "Light", description: "Bright and airy" },
  { id: "dark", name: "Dark", description: "Soft slate greys" },
];

export interface Tag {
  name: string;
  color: string;
  textColor: string;
}

/* ---------- content blocks ---------- */

import type { ChecklistBlock, StructureBlock, AlgorithmBlock } from "./structured";
export type BlockType =
  | "text"
  | "heading"
  | "code"
  | "image"
  | "table"
  | "chart"
  | "graph"
  | "checklist"
  | "structure"
  | "algorithm";

export interface TextBlock {
  id: string;
  type: "text";
  text: string;
}

export interface HeadingBlock {
  id: string;
  type: "heading";
  text: string;
}

export interface CodeBlock {
  id: string;
  type: "code";
  language: string;
  code: string;
}

export interface BlockImage {
  id: string;
  src: string;
  caption: string;
}

export interface ImageBlock {
  id: string;
  type: "image";
  /** A group of images shown together. */
  images: BlockImage[];
  layout: "grid" | "stack" | "row";
  caption: string;
}

export type ColumnType = "text" | "number" | "date" | "check" | "select" | "image" | "function";

export interface TableColumn {
  id: string;
  name: string;
  type: ColumnType;
  options: string[];
}

export interface TableRow {
  id: string;
  /** Cell values keyed by column id. Checkboxes use "true"/"", images a data URL. */
  cells: Record<string, string>;
}

/** A named value usable in formulas, with an optional slider range. */
export interface TableVariable {
  id: string;
  name: string;
  /** Number, formula or range reference (e.g. 12, =A1*2, A1:A8). */
  value: string;
  min: number;
  max: number;
  step: number;
  slider: boolean;
}

export interface TableBlock {
  id: string;
  type: "table";
  name: string;
  columns: TableColumn[];
  rows: TableRow[];
  variables: TableVariable[];
}

export type ChartKind =
  "bar" | "hbar" | "line" | "area" | "step" | "scatter" | "pie" | "donut" | "radar" | "radial";

export interface ChartBlock {
  id: string;
  type: "chart";
  kind: ChartKind;
  title: string;
  /** Id of a table block in the same task. */
  tableId: string | null;
  labelColumnId: string | null;
  valueColumnId: string | null;
}

/* ---------- graphs (function plotter) ---------- */

export type GraphSeriesKind = "function" | "points";

export interface GraphSeries {
  id: string;
  /** e.g. "sin(x)", "a*x^2 + b", "sum(x^k/k, k, 1, 5)" */
  expr: string;
  color: string;
  visible: boolean;
  kind: GraphSeriesKind;
  /** Shade and measure the area under the curve between these x values. */
  showIntegral: boolean;
  integralFrom: string;
  integralTo: string;
  /** Desmos-style extras (optional for older boards). */
  showDerivative?: boolean;
  showSecondDerivative?: boolean;
  /** Order of the plotted derivative curve (1–6). */
  derivOrder?: number;
  showKeyPoints?: boolean;
  /** Horizontal-axis variable for function series (default "x"). */
  variable?: string;
  /** For "points" series: a table in the same task. */
  tableId: string | null;
  xColumnId: string | null;
  yColumnId: string | null;
}

export interface GraphVariable {
  id: string;
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface GraphBlock {
  id: string;
  type: "graph";
  title: string;
  series: GraphSeries[];
  variables: GraphVariable[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  interactionLocked?: boolean;
  /** Fixed graph height (px) in the expanded task view; null/undefined = default size. */
  viewHeight?: number | null;
}

export type Block =
  | TextBlock
  | HeadingBlock
  | CodeBlock
  | ImageBlock
  | TableBlock
  | ChartBlock
  | GraphBlock
  | ChecklistBlock
  | StructureBlock
  | AlgorithmBlock;

export interface Folder {
  id: string;
  name: string;
  deleted?: boolean;
}

export interface Task {
  folderId?: string | null;
  previousFolderId?: string | undefined;
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
  id: string;
  title: string;
  blocks: Block[];
  priority: Priority;
  tags: Tag[];
  due: string;
  status: ColumnKey;
  deleted: boolean;
  deletedAt: number | null;
  /** Freeform canvas position; the canvas workspace, not a column, is home. */
  pos?: { x: number; y: number };
  /** Optional card width and height in canvas units. */
  width?: number;
  height?: number;
}

/** A directed connection between two tasks on the canvas. */
export interface BoardEdge {
  id: string;
  source: string;
  target: string;
  /** Which side of each card the connection attaches to. */
  sourceHandle?: string | undefined;
  targetHandle?: string | undefined;
}

export interface Board {
  folders?: Folder[];
  noteOrder?: string[];
  columnOrder: ColumnKey[];
  columns: Record<ColumnKey, string[]>;
  tasks: Record<string, Task>;
  edges?: BoardEdge[];
}

export interface Config {
  folderWidth?: number;
  notesWidth?: number;
  canvasViews?: Record<string, { x: number; y: number; zoom: number }>;
  colorTheme?: string;
  activeFolder?: string;
  noteSort?: string;
  layout?: "notes" | "canvas";
  theme: ThemeName;
  colColors: Record<ColumnKey, string>;
  tagColors: Record<string, string>;
  tagTextColors: Record<string, string>;
  allTags: Tag[];
  /** Cropped background image as a data URL. */
  background: string | null;
  /** Keyboard shortcut combos per action, e.g. { newTask: "Alt+N" }. */
  shortcuts: Record<string, string>;
  shortcutsEnabled: boolean;
}

/**
 * Status keys. `columnOrder`/`columns` are kept only so old saves and backups
 * keep loading; the canvas shows statuses as badges on each task block.
 */
export const COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "todo", label: "To Do" },
  { key: "inprogress", label: "In Progress" },
  { key: "done", label: "Done" },
];
