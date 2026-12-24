export const MARKERS = [
  "square",
  "circle",
  "star",
  "diamond",
  "heart",
  "hexagon",
  "triangle",
  "flag",
] as const;
export type ChecklistMarker = (typeof MARKERS)[number];
export interface ChecklistBlock {
  id: string;
  type: "checklist";
  title: string;
  marker: ChecklistMarker;
  mode: "multiple" | "single";
  progress: boolean;
  strike: boolean;
  items: { id: string; text: string; checked: boolean }[];
}
export const STRUCTURES = [
  "array",
  "matrix",
  "stack",
  "queue",
  "linked-list",
  "hash-table",
  "tree",
  "graph",
] as const;
export type StructureKind = (typeof STRUCTURES)[number];
export type FlowShape = "process" | "decision" | "start" | "end" | "input" | "note";
export interface DiagramNode {
  id: string;
  label: string;
  x: number;
  y: number;
  parentId: string | null;
  shape: FlowShape;
}
export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}
export type CollisionStrategy = "chaining" | "linear" | "quadratic" | "double";
export interface ItemAppearance {
  scale?: number;
  fill?: string;
  stroke?: string;
  text?: string;
}
export interface DiagramAppearance {
  scale: number;
  spacing: number;
  fontSize: number;
  lineWidth: number;
  displayWidth: number;
  fill: string;
  stroke: string;
  text: string;
  items: Record<string, ItemAppearance>;
}
export interface DiagramData {
  appearance?: DiagramAppearance;

  title: string;
  values: string[];
  matrix: string[][];
  entries: { id: string; key: string; value: string }[];
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  options: {
    indices: boolean;
    doubly: boolean;
    circular: boolean;
    directed: boolean;
    weights: boolean;
    buckets: number;
    collision?: CollisionStrategy;
    pointers?: boolean;
    variant?: "standard" | "fixed" | "bounded" | "square" | "binary";
    capacity?: number;
    queueType?: "linear" | "circular" | "deque" | "priority";
    queueFront?: number;
    queueRear?: number;
    queueEmpty?: boolean;
    queuePriorities?: number[];
    priorityOrder?: "min" | "max";
  };
  width: number;
  height: number;
}
export interface StructureBlock extends DiagramData {
  id: string;
  type: "structure";
  kind: StructureKind;
}
export interface AlgorithmBlock extends DiagramData {
  id: string;
  type: "algorithm";
  kind: "algorithm";
}
export type DiagramBlock = StructureBlock | AlgorithmBlock;
