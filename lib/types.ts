export type Theme = 'paper' | 'midnight' | 'sepia' | 'nord';
export type Mode = 'formatted' | 'raw' | 'split' | 'readonly';
export interface SmartTable {
  id: string;
  name: string;
  headers: string[];
  rows: string[][];
}
export interface Equation {
  id: string;
  expression: string;
  color: string;
  visible: boolean;
}
export interface GraphData {
  showGrid?: boolean;
  showAxes?: boolean;
  degrees?: boolean;
  lineWidth?: number;
  equations: Equation[];
  a: number;
}
export interface Asset {
  id: string;
  name: string;
  mime: string;
  bytes: Uint8Array;
  image: boolean;
  lazy?: boolean;
  size?: number;
}
export interface Note {
  order?: number;
  id: string;
  title: string;
  icon: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  content: string;
  tables: SmartTable[];
  graph: GraphData;
  graphOpen: boolean;
  updatedAt: number;
  deletedAt?: number;
  assets: Asset[];
  container?: Blob;
}
export interface Folder {
  order?: number;
  id: string;
  name: string;
  parent?: string;
}
export interface Snapshot {
  id?: number;
  noteId: string;
  title: string;
  content: string;
  note: Note;
  createdAt: number;
}
export interface ExportOptions {
  images: boolean;
  attachments: boolean;
  theme: boolean;
}
export interface Settings {
  theme: Theme;
  customCSS: string;
  exportOptions: ExportOptions;
  editorFont: 'serif' | 'sans';
  spellcheck: boolean;
}
export const defaultSettings: Settings = {
  theme: 'paper',
  customCSS: '',
  exportOptions: { images: true, attachments: false, theme: false },
  editorFont: 'sans',
  spellcheck: false,
};
