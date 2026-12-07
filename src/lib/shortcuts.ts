/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
export type ShortcutAction =
  | "notebookSearch"
  | "newNote"
  | "newFolder"
  | "toggleEdit"
  | "readNote"
  | "rawNote"
  | "moveNote"
  | "toggleSidebar"
  | "expandNote"
  | "toggleLayout"
  | "save"
  | "newTask"
  | "search"
  | "settings"
  | "help"
  | "trash"
  | "export"
  | "cycleTheme"
  | "printTask"
  | "clearFilters";

export const SHORTCUT_ACTIONS: { id: ShortcutAction; label: string }[] = [
  { id: "notebookSearch", label: "Search notes list" },
  { id: "newNote", label: "New note (notes layout)" },
  { id: "newFolder", label: "New folder (notes layout)" },
  { id: "toggleEdit", label: "Read / edit selected note" },
  { id: "readNote", label: "Read formatted note" },
  { id: "rawNote", label: "Formatted / raw source" },
  { id: "moveNote", label: "Move selected note to folder" },
  { id: "toggleSidebar", label: "Show / hide folders" },
  { id: "expandNote", label: "Expand selected note" },
  { id: "toggleLayout", label: "Switch notes / canvas layout" },
  { id: "save", label: "Save pending changes" },
  { id: "newTask", label: "New note" },
  { id: "search", label: "Focus search" },
  { id: "clearFilters", label: "Clear filters" },
  { id: "settings", label: "Open settings" },
  { id: "help", label: "Open help" },
  { id: "trash", label: "Open trash" },
  { id: "export", label: "Download backup" },
  { id: "cycleTheme", label: "Switch theme" },

];

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  notebookSearch: "Ctrl+K",
  newNote: "Ctrl+Shift+N",
  newFolder: "Alt+F",
  toggleEdit: "Alt+E",
  readNote: "Alt+R",
  rawNote: "Alt+V",
  moveNote: "Alt+M",
  toggleSidebar: "Alt+L",
  expandNote: "Alt+Enter",
  toggleLayout: "Alt+W",
  save: "Ctrl+S",
  newTask: "Alt+N",
  search: "/",
  clearFilters: "Alt+C",
  settings: "Alt+S",
  help: "Shift+?",
  trash: "Alt+T",
  export: "Alt+B",
  cycleTheme: "Alt+D",
  printTask: "Alt+P",
};

const MODS = new Set(["Control", "Shift", "Alt", "Meta"]);

/** Converts a key event into a combo like "Ctrl+Shift+K"; null for modifier-only presses. */
export const comboFromEvent = (e: KeyboardEvent | React.KeyboardEvent): string | null => {
  if (MODS.has(e.key)) return null;
  const parts: string[] = [];
  if (e.ctrlKey) parts.push("Ctrl");
  if (e.metaKey) parts.push("Cmd");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  // Alt changes e.key on macOS, so prefer the physical key for letters/digits.
  let key = e.key;
  if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
  else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
  if (key === " ") key = "Space";
  if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  return parts.join("+");
};

export const normalizeShortcuts = (raw: unknown): Record<ShortcutAction, string> => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_SHORTCUTS };
  (Object.keys(out) as ShortcutAction[]).forEach((k) => {
    if (typeof r[k] === "string") out[k] = r[k] as string;
  });
  return out;
};
