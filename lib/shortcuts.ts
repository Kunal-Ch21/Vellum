export interface Shortcut {
  id: string;
  label: string;
  keys: string;
  group: string;
}
// Mod means Command on macOS and Control on Windows/Linux. Formatting is handled by Tiptap.
export const shortcuts: Shortcut[] = [
  {id:'format-panel',label:'Toggle text formatting',keys:'Mod+Shift+M',group:'Editing'},
  {id:'insert-menu',label:'Insert block menu',keys:'Mod+Alt+/',group:'Insert blocks'},
  { id: 'context-menu', label: 'Open context menu', keys: 'Shift+F10', group: 'Help' },
  { id: 'search', label: 'Search all notes', keys: 'Mod+K', group: 'Workspace' },
  { id: 'new', label: 'New note', keys: 'Mod+N', group: 'Workspace' },
  { id: 'duplicate', label: 'Duplicate note', keys: 'Mod+Shift+D', group: 'Workspace' },
  { id: 'rename', label: 'Rename note', keys: 'F2', group: 'Workspace' },
  { id: 'pin', label: 'Pin / unpin note', keys: 'Mod+Shift+P', group: 'Workspace' },
  { id: 'import', label: 'Import a note', keys: 'Mod+O', group: 'Workspace' },
  { id: 'export', label: 'Export note', keys: 'Mod+Shift+E', group: 'Workspace' },
  { id: 'save', label: 'Save locally now', keys: 'Mod+S', group: 'Workspace' },
  { id: 'settings', label: 'Settings & themes', keys: 'Mod+,', group: 'Workspace' },
  { id: 'history', label: 'Version history', keys: 'Mod+Alt+H', group: 'Workspace' },
  { id: 'trash', label: 'Open trash', keys: 'Mod+Alt+Backspace', group: 'Workspace' },
  { id: 'delete', label: 'Move note to trash', keys: 'Mod+Shift+Backspace', group: 'Workspace' },
  { id: 'previous', label: 'Previous note', keys: 'Mod+Alt+ArrowUp', group: 'Navigation' },
  { id: 'next', label: 'Next note', keys: 'Mod+Alt+ArrowDown', group: 'Navigation' },
  { id: 'sidebar', label: 'Toggle sidebar', keys: 'Mod+\\', group: 'Navigation' },
  { id: 'outline', label: 'Toggle outline', keys: 'Mod+Alt+O', group: 'Navigation' },
  { id: 'graph-panel', label: 'Toggle graph explorer', keys: 'Mod+Shift+G', group: 'Navigation' },
  { id: 'focus', label: 'Fullscreen this note', keys: 'Mod+Shift+F', group: 'View modes' },
  { id: 'formatted', label: 'Formatted mode', keys: 'Mod+Shift+1', group: 'View modes' },
  { id: 'raw', label: 'Markdown mode', keys: 'Mod+Shift+2', group: 'View modes' },
  { id: 'split', label: 'Split view', keys: 'Mod+Shift+3', group: 'View modes' },
  { id: 'readonly', label: 'Read-only mode', keys: 'Mod+Shift+4', group: 'View modes' },
  { id: 'find', label: 'Find in note', keys: 'Mod+F', group: 'Editing' },
  { id: 'replace', label: 'Find & replace', keys: 'Mod+H', group: 'Editing' },
  { id: 'format:bold', label: 'Bold', keys: 'Mod+B', group: 'Editing' },
  { id: 'format:italic', label: 'Italic', keys: 'Mod+I', group: 'Editing' },
  { id: 'format:underline', label: 'Underline', keys: 'Mod+U', group: 'Editing' },
  { id: 'format:strike', label: 'Strikethrough', keys: 'Mod+Shift+S', group: 'Editing' },
  { id: 'format:undo', label: 'Undo', keys: 'Mod+Z', group: 'Editing' },
  { id: 'format:redo', label: 'Redo', keys: 'Mod+Shift+Z', group: 'Editing' },
  { id: 'format:redo-alt', label: 'Redo (Windows)', keys: 'Mod+Y', group: 'Editing' },
  { id: 'format:link', label: 'Insert link', keys: 'Mod+Alt+L', group: 'Editing' },
  { id: 'insert:h1', label: 'Heading 1', keys: 'Mod+Alt+1', group: 'Insert blocks' },
  { id: 'insert:h2', label: 'Heading 2', keys: 'Mod+Alt+2', group: 'Insert blocks' },
  { id: 'insert:h3', label: 'Heading 3', keys: 'Mod+Alt+3', group: 'Insert blocks' },
  { id: 'format:paragraph', label: 'Normal paragraph', keys: 'Mod+Alt+0', group: 'Insert blocks' },
  { id: 'format:bullet', label: 'Bullet list', keys: 'Mod+Shift+8', group: 'Insert blocks' },
  { id: 'format:ordered', label: 'Numbered list', keys: 'Mod+Shift+7', group: 'Insert blocks' },
  { id: 'insert:checklist', label: 'Checklist', keys: 'Mod+Alt+X', group: 'Insert blocks' },
  { id: 'insert:code', label: 'Code block', keys: 'Mod+Alt+K', group: 'Insert blocks' },
  { id: 'insert:table', label: 'Smart table', keys: 'Mod+Alt+T', group: 'Insert blocks' },
  { id: 'insert:chart', label: 'Live chart', keys: 'Mod+Alt+C', group: 'Insert blocks' },
  { id: 'insert:graph', label: 'Math graph', keys: 'Mod+Alt+G', group: 'Insert blocks' },
  { id: 'insert:callout', label: 'Callout', keys: 'Mod+Alt+Q', group: 'Insert blocks' },
  { id: 'insert:toggle', label: 'Toggle block', keys: 'Mod+Alt+D', group: 'Insert blocks' },
  { id: 'insert:divider', label: 'Divider', keys: 'Mod+Alt+-', group: 'Insert blocks' },
  { id: 'insert:image', label: 'Image', keys: 'Mod+Alt+I', group: 'Insert blocks' },
  { id: 'insert:file', label: 'File attachment', keys: 'Mod+Alt+A', group: 'Insert blocks' },
  { id: 'shortcuts', label: 'Keyboard shortcuts', keys: 'Mod+/', group: 'Help' },
];
export function matchesShortcut(event: KeyboardEvent, keys: string): boolean {
  if (!keys) return false;
  const parts = keys.split('+');
  const key = parts[parts.length - 1].toLowerCase();
  const codeDigit = key.length === 1 && /\d/.test(key) && event.code === `Digit${key}`;
  const codePunctuation =
    (key === '/' && event.code === 'Slash') ||
    (key === '\\' && event.code === 'Backslash') ||
    (key === '-' && event.code === 'Minus') ||
    (key === '=' && event.code === 'Equal') ||
    (key === 'space' && event.code === 'Space') ||
    (key === '[' && event.code === 'BracketLeft') ||
    (key === ']' && event.code === 'BracketRight') ||
    (key === ';' && event.code === 'Semicolon') ||
    (key === "'" && event.code === 'Quote') ||
    (key === ',' && event.code === 'Comma') ||
    (key === '.' && event.code === 'Period') ||
    (key === '`' && event.code === 'Backquote');
  return (
    !!(event.ctrlKey || event.metaKey) === parts.includes('Mod') &&
    event.altKey === parts.includes('Alt') &&
    event.shiftKey === parts.includes('Shift') &&
    (event.key.toLowerCase() === key || codeDigit || codePunctuation)
  );
}
export function dispatchEditorAction(id: string) {
  window.dispatchEvent(new CustomEvent('vellum:editor-action', { detail: id }));
}

export type ShortcutOverrides = Record<string, string>;
export const shortcutStorageKey = 'vellum-shortcuts-v1';
export function resolveShortcuts(overrides: ShortcutOverrides): Shortcut[] {
  return shortcuts.map(shortcut => ({ ...shortcut, keys: overrides[shortcut.id] ?? shortcut.keys }));
}
export function shortcutConflicts(bindings: Shortcut[]): Shortcut[][] {
  const grouped = new Map<string, Shortcut[]>();
  for (const binding of bindings) {
    if (!binding.keys) continue;
    const normalized = binding.keys.toLowerCase().split('+').map(part => part.trim()).sort().join('+');
    grouped.set(normalized, [...(grouped.get(normalized) ?? []), binding]);
  }
  return [...grouped.values()].filter(group => group.length > 1);
}
export function eventToShortcut(event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>): string | null {
  if (['Control', 'Meta', 'Alt', 'Shift', 'Escape', 'Dead', 'Unidentified'].includes(event.key)) return null;
  if (!event.ctrlKey && !event.metaKey && !event.altKey && !/^F\d{1,2}$/.test(event.key)) return null;
  let key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  if (/^Digit\d$/.test(event.code)) key = event.code.slice(5);
  if (/^Key[A-Z]$/.test(event.code)) key = event.code.slice(3);
  const punctuation: Record<string, string> = { Slash: '/', Backslash: '\\', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Backquote: '`', Space: 'Space' };
  key = punctuation[event.code] ?? key;
  if (key === '+') return null;
  return [event.ctrlKey || event.metaKey ? 'Mod' : '', event.altKey ? 'Alt' : '', event.shiftKey ? 'Shift' : '', key].filter(Boolean).join('+');
}
