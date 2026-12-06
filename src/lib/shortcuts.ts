export type ShortcutAction =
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
  { id: "newTask", label: "New task" },
  { id: "search", label: "Focus search" },
  { id: "clearFilters", label: "Clear filters" },
  { id: "settings", label: "Open settings" },
  { id: "help", label: "Open help" },
  { id: "trash", label: "Open trash" },
  { id: "export", label: "Download backup" },
  { id: "cycleTheme", label: "Switch theme" },
  { id: "printTask", label: "Print expanded task" },
];

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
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
