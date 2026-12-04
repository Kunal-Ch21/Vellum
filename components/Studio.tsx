'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  PanelLeft,
  PanelRight,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  FileText,
  Folder,
  FolderOpen,
  FlaskConical,
  BookOpen,
  Sparkles,
  Pin,
  Hash,
  Settings2,
  History,
  Trash2,
  CloudUpload,
  ArrowUpRight,
  ArrowDownToLine,
  MoreHorizontal,
  LayoutTemplate,
  Code2,
  Columns2,
  Eye,
  Check,
  CheckCheck,
  Command,
  NotebookPen,
  Link2,
  ListTree,
  Waves,
  X,
  Upload,
  Menu,
  FolderPlus,
  Download,
  Sun,
  ArrowRight,
  ShieldCheck,
  HardDrive,
  CheckCircle2,
  CalendarDays,
  ArrowLeft,
  Globe,
  Minus,
  Square,
} from 'lucide-react';
import type { Editor as EditorType } from '@tiptap/core';
import type { Note, Folder as FolderType, Settings, Mode } from '@/lib/types';
import { defaultSettings } from '@/lib/types';
import { seedNotes, seedFolders } from '@/lib/seed';
import { db, pruneTrash } from '@/lib/db';
import { importVlm } from '@/lib/vlmBinary';
import { sanitizeCSS } from '@/lib/cssSanitizer';
import { registerUpdater, applyUpdate } from '@/lib/otaUpdater';
import { StudioContext } from './StudioContext';
import Graph from './Graph';
import { ExportModal, SettingsModal, SearchModal, HistoryModal, TrashModal } from './Modals';
const Editor = dynamic(() => import('./Editor'), {
  ssr: false,
  loading: () => (
    <div className="editor-loading">
      <i /> Making room for your thoughts…
    </div>
  ),
});
const noteIcons: Record<string, typeof FileText> = {
  flask: FlaskConical,
  book: BookOpen,
  sparkles: Sparkles,
  note: FileText,
};
type DesktopAPI = {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  onOpenFile: (cb: (bytes: number[]) => void) => () => void;
  getInitialTheme: () => Promise<string | undefined>;
};
declare global {
  interface Window {
    vellumDesktop?: DesktopAPI;
  }
}
export default function Studio() {
  const [notes, setNotes] = useState<Note[]>(seedNotes),
    [folders, setFolders] = useState<FolderType[]>(seedFolders),
    [activeId, setActiveId] = useState('physics'),
    [settings, setSettings] = useState<Settings>(defaultSettings),
    [mode, setMode] = useState<Mode>('formatted'),
    [ready, setReady] = useState(false),
    [saved, setSaved] = useState(true),
    [sidebar, setSidebar] = useState(false),
    [graphMobile, setGraphMobile] = useState(false),
    [modal, setModal] = useState<'export' | 'settings' | 'search' | 'history' | 'trash' | null>(
      null,
    ),
    [outlineOpen, setOutlineOpen] = useState(false),
    [findOpen, setFindOpen] = useState(false),
    [toast, setToast] = useState(''),
    [updateReady, setUpdateReady] = useState(false),
    [more, setMore] = useState(false),
    [filter, setFilter] = useState('all'),
    [collapsed, setCollapsed] = useState<string[]>(['projects', 'journal']),
    [tagInput, setTagInput] = useState(false),
    [editor, setEditor] = useState<EditorType | null>(null),
    [outline, setOutline] = useState<{ text: string; level: number; pos: number }[]>([]),
    [stats, setStats] = useState({ words: 0, chars: 0 }),
    [installPrompt, setInstallPrompt] = useState<Event | null>(null),
    [isDesktop, setIsDesktop] = useState(false);
  const importRef = useRef<HTMLInputElement>(null),
    lastSnapshots = useRef<Record<string, number>>({}),
    notesRef = useRef(notes),
    readyRef = useRef(false);
  notesRef.current = notes;
  const note =
    notes.find((n) => n.id === activeId && !n.deletedAt) ??
    notes.find((n) => !n.deletedAt) ??
    seedNotes[0];
  const notify = useCallback((text: string) => {
    setToast(text);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  const updateNote = useCallback(
    (patch: Partial<Note>) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, ...patch, updatedAt: Date.now() } : n)),
      );
      setSaved(false);
    },
    [note.id],
  );
  const createNote = useCallback((folder = 'research', title = 'Untitled thought') => {
    const fresh: Note = {
      id: crypto.randomUUID(),
      title,
      icon: 'note',
      folder,
      tags: [],
      pinned: false,
      content: '',
      tables: [],
      graph: {
        equations: [
          { id: crypto.randomUUID(), expression: 'sin(x)', color: '#397f70', visible: true },
        ],
        a: 1,
      },
      graphOpen: false,
      assets: [],
      updatedAt: Date.now(),
    };
    setNotes((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setMode('formatted');
    setSidebar(false);
    setSaved(false);
  }, []);
  const openNote = useCallback(
    (title: string) => {
      const found = notesRef.current.find(
        (n) => !n.deletedAt && n.title.toLowerCase() === title.toLowerCase(),
      );
      if (found) {
        setActiveId(found.id);
        setSidebar(false);
      } else if (confirm(`Create a new note named “${title}”?`)) createNote('research', title);
    },
    [createNote],
  );
  const importFile = useCallback(
    async (file: File | Blob, name?: string) => {
      try {
        let imported: Note;
        if (name?.endsWith('.md') || name?.endsWith('.txt')) {
          imported = {
            ...structuredClone(seedNotes[0]),
            id: crypto.randomUUID(),
            title: name.replace(/\.[^.]+$/, ''),
            content: await file.text(),
            tables: [],
            assets: [],
            graphOpen: false,
            pinned: false,
          };
        } else imported = await importVlm(file);
        imported.id = crypto.randomUUID();
        imported.deletedAt = undefined;
        imported.updatedAt = Date.now();
        setNotes((prev) => [imported, ...prev]);
        setActiveId(imported.id);
        setSaved(false);
        notify('Welcome back. Your note was safely imported.');
      } catch (e) {
        notify(`Import blocked: ${(e as Error).message}`);
      }
    },
    [notify],
  );
  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        await pruneTrash();
        let stored = await db.notes.toArray();
        if (!stored.length) {
          await db.notes.bulkPut(seedNotes);
          await db.folders.bulkPut(seedFolders);
          stored = structuredClone(seedNotes);
          await db.snapshots.bulkAdd(
            seedNotes.map((n) => ({
              noteId: n.id,
              title: n.title,
              content: n.content,
              note: n,
              createdAt: Date.now(),
            })),
          );
        }
        const fs = await db.folders.toArray();
        if (disposed) return;
        setNotes(stored);
        setFolders(fs.length ? fs : seedFolders);
        const savedId = localStorage.getItem('vellum-active');
        if (savedId && stored.some((n) => n.id === savedId && !n.deletedAt)) setActiveId(savedId);
        else setActiveId(stored.find((n) => !n.deletedAt)?.id ?? 'physics');
        const raw = localStorage.getItem('vellum-settings');
        if (raw) {
          const s = JSON.parse(raw);
          setSettings({
            ...defaultSettings,
            ...s,
            exportOptions: { ...defaultSettings.exportOptions, ...s.exportOptions },
          });
        } else if (window.vellumDesktop) {
          const theme = await window.vellumDesktop.getInitialTheme();
          if (['paper', 'midnight', 'sepia', 'nord'].includes(theme ?? ''))
            setSettings({ ...defaultSettings, theme: theme as Settings['theme'] });
        }
      } catch {
        notify('Browser storage is unavailable. Keep an export of your work.');
      } finally {
        if (!disposed) {
          setReady(true);
          readyRef.current = true;
        }
      }
    })();
    setIsDesktop(!!window.vellumDesktop);
    const install = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    window.addEventListener('beforeinstallprompt', install);
    let stop: undefined | (() => void);
    registerUpdater(() => setUpdateReady(true))
      .then((fn) => (stop = fn))
      .catch(() => {});
    const off = window.vellumDesktop?.onOpenFile(
      (bytes) => void importFile(new Blob([new Uint8Array(bytes)])),
    );
    return () => {
      disposed = true;
      stop?.();
      off?.();
      window.removeEventListener('beforeinstallprompt', install);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(async () => {
      try {
        await db.notes.bulkPut(notes);
        setSaved(true);
        const now = Date.now();
        for (const n of notes) {
          if (
            !n.deletedAt &&
            n.updatedAt > (lastSnapshots.current[n.id] ?? 0) &&
            now - (lastSnapshots.current[n.id] ?? 0) > 30000
          ) {
            await db.snapshots.add({
              noteId: n.id,
              title: n.title,
              content: n.content,
              note: structuredClone(n),
              createdAt: now,
            });
            lastSnapshots.current[n.id] = now;
            const snapshots = await db.snapshots.where('noteId').equals(n.id).sortBy('createdAt');
            if (snapshots.length > 100)
              await db.snapshots.bulkDelete(snapshots.slice(0, -100).map((s) => s.id!));
          }
        }
      } catch {
        notify('Unable to save locally. Please export your note for safekeeping.');
      }
    }, 650);
    return () => clearTimeout(t);
  }, [notes, ready, notify]);
  useEffect(() => {
    if (ready) {
      localStorage.setItem('vellum-settings', JSON.stringify(settings));
      localStorage.setItem('vellum-active', activeId);
    }
    document.documentElement.dataset.theme = settings.theme;
    document
      .querySelector('.vellum-prose')
      ?.setAttribute('spellcheck', String(settings.spellcheck));
  }, [settings, activeId, ready, editor]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'k') {
          e.preventDefault();
          setModal('search');
        }
        if (e.key === 'n') {
          e.preventDefault();
          createNote(note.folder);
        }
        if (e.key === 'f') {
          e.preventDefault();
          setFindOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [createNote, note.folder]);
  useEffect(() => {
    const save = () => {
      if (readyRef.current) void db.notes.bulkPut(notesRef.current);
    };
    window.addEventListener('pagehide', save);
    return () => window.removeEventListener('pagehide', save);
  }, []);
  let customCSS = '';
  try {
    customCSS = sanitizeCSS(settings.customCSS);
  } catch {
    /* invalid stored styles are never applied */
  }
  const newFolder = async (parent?: string) => {
    const name = prompt(parent ? 'Name your nested folder' : 'A home for your ideas. Folder name?');
    if (name?.trim()) {
      const f = { id: crypto.randomUUID(), name: name.trim(), parent };
      setFolders((v) => [...v, f]);
      await db.folders.put(f);
      if (parent) setCollapsed((v) => v.filter((id) => id !== parent));
      notify('A little more room to grow.');
    }
  };
  const deleteNote = async () => {
    await db.snapshots.add({
      noteId: note.id,
      title: note.title,
      content: note.content,
      note: structuredClone(note),
      createdAt: Date.now(),
    });
    const remaining = notes.filter((n) => n.id !== note.id && !n.deletedAt);
    setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, deletedAt: Date.now() } : n)));
    if (remaining.length) setActiveId(remaining[0].id);
    else createNote();
    setMore(false);
    notify('Moved to Trash. You have 30 days to change your mind.');
  };
  const selectNote = (id: string) => {
    setActiveId(id);
    setSidebar(false);
    setMore(false);
  };
  const NoteItem = ({ n, small = false }: { n: Note; small?: boolean }) => {
    const Icon = noteIcons[n.icon] || FileText;
    return (
      <button
        className={`note-nav ${note.id === n.id ? 'active' : ''} ${small ? 'nested-note' : ''}`}
        onClick={() => selectNote(n.id)}
      >
        <Icon size={15} />
        <span>{n.title}</span>
        {n.id === note.id ? (
          <span className="active-note-dot" />
        ) : (
          n.pinned && <Pin size={11} className="note-pin" />
        )}
      </button>
    );
  };
  const FolderItem = ({ f, depth = 0 }: { f: FolderType; depth?: number }) => {
    const closed = collapsed.includes(f.id);
    const items = notes.filter(
      (n) =>
        !n.deletedAt &&
        n.folder === f.id &&
        (filter === 'all' || (filter === 'pinned' && n.pinned) || n.tags.includes(filter)),
    );
    return (
      <div style={{ marginLeft: depth * 10 }}>
        <div className="folder-nav">
          <button
            onClick={() =>
              setCollapsed((v) => (v.includes(f.id) ? v.filter((id) => id !== f.id) : [...v, f.id]))
            }
          >
            {closed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
            <Folder size={15} />
            <span>{f.name}</span>
            <small>{items.length}</small>
          </button>
          <button
            className="folder-add"
            title="Add nested folder"
            onClick={() => void newFolder(f.id)}
          >
            <Plus size={12} />
          </button>
        </div>
        {!closed && (
          <div className="folder-children">
            {items.map((n) => (
              <NoteItem key={n.id} n={n} small />
            ))}
            {folders
              .filter((child) => child.parent === f.id)
              .map((child) => (
                <FolderItem key={child.id} f={child} depth={depth + 1} />
              ))}
            {!items.length && !folders.some((c) => c.parent === f.id) && (
              <button className="empty-folder" onClick={() => createNote(f.id)}>
                <Plus size={12} /> Plant a thought
              </button>
            )}
          </div>
        )}
      </div>
    );
  };
  const backlinks = notes.filter(
    (n) => !n.deletedAt && n.id !== note.id && n.content.includes(`[[${note.title}]]`),
  );
  const Icon = noteIcons[note.icon] || FileText;
  return (
    <StudioContext.Provider value={{ note, updateNote, mode, notify, openNote }}>
      <div
        className={`studio-shell font-${settings.editorFont} ${isDesktop ? 'desktop-shell' : ''}`}
        data-theme={settings.theme}
      >
        <style>{customCSS}</style>
        {sidebar && <div className="sidebar-scrim" onClick={() => setSidebar(false)} />}
        <aside className={`sidebar ${sidebar ? 'open' : ''}`}>
          <a className="brand" href="/" aria-label="Vellum home">
            <span className="brand-mark">
              <svg viewBox="0 0 36 36">
                <path d="M6 8h8l7 18 7-18h5L23 31h-7z" fill="currentColor" />
                <path d="M21 26l7-18h5L23 31z" fill="#a7cdb7" />
              </svg>
            </span>
            <span>
              vellum<span className="brand-period">.</span>
            </span>
            <span className="brand-beta">STUDIO</span>
          </a>
          <button
            className="workspace-picker"
            onClick={() => notify('Your personal workspace. Private, local, and entirely yours.')}
          >
            <span className="workspace-avatar">J</span>
            <span>
              <strong>My workspace</strong>
              <small>Personal space</small>
            </span>
            <ChevronsUpDown size={13} />
          </button>
          <button className="sidebar-search" onClick={() => setModal('search')}>
            <Search size={15} />
            <span>Find anything</span>
            <kbd>⌘ K</kbd>
          </button>
          <button className="new-note-button" onClick={() => createNote(note.folder)}>
            <Plus size={17} />
            <span>New note</span>
            <span>⌘ N</span>
          </button>
          <nav className="primary-nav">
            <button className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>
              <NotebookPen size={16} />
              <span>All notes</span>
              <small>{notes.filter((n) => !n.deletedAt).length}</small>
            </button>
            <button
              className={filter === 'pinned' ? 'selected' : ''}
              onClick={() => setFilter('pinned')}
            >
              <Pin size={15} />
              <span>Pinned notes</span>
              <small>{notes.filter((n) => n.pinned && !n.deletedAt).length}</small>
            </button>
          </nav>
          <div className="sidebar-scroll">
            <div className="sidebar-label">
              <span>PINNED</span>
              <Pin size={11} />
            </div>
            <div className="pinned-list">
              {notes
                .filter((n) => n.pinned && !n.deletedAt)
                .map((n) => (
                  <NoteItem key={n.id} n={n} />
                ))}
            </div>
            <div className="sidebar-label folders-label">
              <span>YOUR COLLECTIONS</span>
              <button title="New folder" onClick={() => void newFolder()}>
                <Plus size={14} />
              </button>
            </div>
            <div className="folders">
              {folders
                .filter((f) => !f.parent)
                .map((f) => (
                  <FolderItem key={f.id} f={f} />
                ))}
            </div>
            <div className="sidebar-label tags-label">
              <span>TAGS</span>
              <Hash size={11} />
            </div>
            <div className="sidebar-tags">
              {Array.from(new Set(notes.filter((n) => !n.deletedAt).flatMap((n) => n.tags)))
                .slice(0, 9)
                .map((t) => (
                  <button
                    className={filter === t ? 'active' : ''}
                    key={t}
                    onClick={() => {
                      setFilter(filter === t ? 'all' : t);
                      const first = notes.find((n) => !n.deletedAt && n.tags.includes(t));
                      if (first) setActiveId(first.id);
                      setCollapsed([]);
                    }}
                  >
                    <span>#</span>
                    {t}
                  </button>
                ))}
            </div>
          </div>
          <div className="sidebar-bottom">
            <div className="local-card">
              <span className="local-icon">
                <ShieldCheck size={18} />
              </span>
              <div>
                <strong>Your ideas stay yours.</strong>
                <p>Saved locally. Ready offline.</p>
              </div>
              <i />
            </div>
            <button onClick={() => setModal('settings')}>
              <Settings2 size={16} />
              <span>Settings & appearance</span>
              <span className="shortcut">⌘ ,</span>
            </button>
            <button onClick={() => setModal('trash')}>
              <Trash2 size={15} />
              <span>Trash</span>
              {notes.some((n) => n.deletedAt) && (
                <small>{notes.filter((n) => n.deletedAt).length}</small>
              )}
            </button>
            <div className="profile-row">
              <span className="profile-avatar">JD</span>
              <div>
                <strong>Just a curious mind</strong>
                <small>Personal workspace</small>
              </div>
              <button title="Workspace settings" onClick={() => setModal('settings')}>
                <MoreHorizontal size={17} />
              </button>
            </div>
          </div>
        </aside>
        <main className="main-studio">
          <header className={`topbar ${isDesktop ? 'draggable' : ''}`}>
            <div className="breadcrumbs">
              <button
                title="Toggle sidebar"
                className="icon-button sidebar-toggle"
                onClick={() => setSidebar(!sidebar)}
              >
                <PanelLeft size={17} />
              </button>
              <span className="breadcrumb-folder">
                <Folder size={14} />
                {folders.find((f) => f.id === note.folder)?.name ?? 'My notes'}
              </span>
              <ChevronRight size={12} />
              <span className="breadcrumb-note">{note.title}</span>
              <span className="private-pill">
                <ShieldCheck size={10} /> Private
              </span>
            </div>
            <div className="topbar-actions">
              <span className="save-state">
                <CloudUpload size={15} />
                {saved ? 'All changes saved' : 'Saving…'}
              </span>
              <span className="topbar-divider" />
              <button
                className="icon-button"
                title="Version history"
                onClick={() => setModal('history')}
              >
                <History size={17} />
              </button>
              <button
                className={`icon-button ${outlineOpen ? 'active' : ''}`}
                title="Note outline"
                onClick={() => setOutlineOpen(!outlineOpen)}
              >
                <ListTree size={17} />
              </button>
              <div className="more-wrap">
                <button
                  className="icon-button"
                  title="More note actions"
                  onClick={() => setMore(!more)}
                >
                  <MoreHorizontal size={20} />
                </button>
                {more && (
                  <>
                    <div className="menu-dismiss" onClick={() => setMore(false)} />
                    <div className="more-menu">
                      <button
                        onClick={() => {
                          updateNote({ pinned: !note.pinned });
                          setMore(false);
                        }}
                      >
                        <Pin size={14} />
                        {note.pinned ? 'Unpin note' : 'Pin note'}
                      </button>
                      <button
                        onClick={() => {
                          setFindOpen(true);
                          setMore(false);
                        }}
                      >
                        <Search size={14} />
                        Find & replace
                      </button>
                      <button
                        onClick={() => {
                          setModal('history');
                          setMore(false);
                        }}
                      >
                        <History size={14} />
                        Version history
                      </button>
                      <button
                        onClick={() => {
                          importRef.current?.click();
                          setMore(false);
                        }}
                      >
                        <Upload size={14} />
                        Import note
                      </button>
                      <button
                        onClick={() => {
                          const copy = {
                            ...structuredClone(note),
                            id: crypto.randomUUID(),
                            title: note.title + ' (copy)',
                            updatedAt: Date.now(),
                          };
                          setNotes((v) => [copy, ...v]);
                          setActiveId(copy.id);
                          setMore(false);
                        }}
                      >
                        <FileText size={14} />
                        Duplicate note
                      </button>
                      <button className="danger" onClick={() => void deleteNote()}>
                        <Trash2 size={14} />
                        Move to trash
                      </button>
                    </div>
                  </>
                )}
              </div>
              {isDesktop && (
                <div className="window-buttons">
                  <button title="Minimize" onClick={() => window.vellumDesktop?.minimize()}>
                    <Minus size={14} />
                  </button>
                  <button title="Maximize" onClick={() => window.vellumDesktop?.maximize()}>
                    <Square size={12} />
                  </button>
                  <button title="Close" onClick={() => window.vellumDesktop?.close()}>
                    <X size={16} />
                  </button>
                </div>
              )}
            </div>
          </header>
          {updateReady && (
            <button
              className="update-banner"
              onClick={() => {
                applyUpdate();
              }}
            >
              <Sparkles size={14} /> A little better, just for you. Update available — tap to
              refresh <ArrowRight size={14} />
            </button>
          )}
          <div className="viewbar">
            <div className="view-switcher" role="tablist" aria-label="Editor view mode">
              {(
                [
                  { id: 'formatted', name: 'Formatted', icon: LayoutTemplate },
                  { id: 'raw', name: 'Markdown', icon: Code2 },
                  { id: 'split', name: 'Split view', icon: Columns2 },
                  { id: 'readonly', name: 'Read only', icon: Eye },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  role="tab"
                  aria-selected={mode === m.id}
                  className={mode === m.id ? 'active' : ''}
                  onClick={() => setMode(m.id)}
                >
                  <m.icon size={14} />
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
            <div className="viewbar-actions">
              <button
                title="Find in note"
                className="icon-button"
                onClick={() => setFindOpen(!findOpen)}
              >
                <Search size={16} />
              </button>
              <button
                title="Toggle graph explorer"
                className={`graph-toggle icon-button ${note.graphOpen ? 'active' : ''}`}
                onClick={() => {
                  if (window.innerWidth < 1250) {
                    setGraphMobile(!graphMobile);
                  } else updateNote({ graphOpen: !note.graphOpen });
                }}
              >
                <Waves size={17} />
              </button>
              <button className="export-button" onClick={() => setModal('export')}>
                <ArrowDownToLine size={15} />
                <span>Export note</span>
                <ChevronDown size={12} />
              </button>
            </div>
          </div>
          <div className="workspace-body">
            <section className="note-column">
              <div className="note-cover">
                <div className="note-eyebrow">
                  <span className="note-icon">
                    <Icon size={23} strokeWidth={1.5} />
                  </span>
                  <span>THE CURIOUS COLLECTION</span>
                  <span className="note-heading-actions">
                    <button
                      title={note.pinned ? 'Unpin note' : 'Pin note'}
                      onClick={() => updateNote({ pinned: !note.pinned })}
                    >
                      <Pin size={14} fill={note.pinned ? 'currentColor' : 'none'} />
                    </button>
                  </span>
                </div>
                <input
                  className="note-title"
                  aria-label="Note title"
                  value={note.title}
                  readOnly={mode === 'readonly'}
                  onChange={(e) => updateNote({ title: e.target.value })}
                />
                <div className="note-metadata">
                  <span>
                    <CalendarDays size={12} />{' '}
                    {new Date(note.updatedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                  <span className="metadata-dot">·</span>
                  <span>{Math.max(1, Math.ceil(stats.words / 200))} min read</span>
                  <span className="metadata-dot">·</span>
                  <div className="note-tags">
                    {note.tags.map((t) => (
                      <button
                        key={t}
                        title={mode === 'readonly' ? 'Tag' : 'Click to remove tag'}
                        onClick={() => {
                          if (mode !== 'readonly' && confirm(`Remove #${t} from this note?`))
                            updateNote({ tags: note.tags.filter((v) => v !== t) });
                        }}
                      >
                        #{t}
                      </button>
                    ))}
                    {mode !== 'readonly' &&
                      (tagInput ? (
                        <input
                          className="tag-input"
                          aria-label="New tag"
                          autoFocus
                          placeholder="tag…"
                          onBlur={() => setTagInput(false)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const v = e.currentTarget.value.trim().replace(/^#/, '');
                              if (v && !note.tags.includes(v))
                                updateNote({ tags: [...note.tags, v] });
                              setTagInput(false);
                            }
                            if (e.key === 'Escape') setTagInput(false);
                          }}
                        />
                      ) : (
                        <button
                          className="add-tag"
                          title="Add tag"
                          onClick={() => setTagInput(true)}
                        >
                          <Plus size={11} />
                        </button>
                      ))}
                  </div>
                </div>
              </div>
              {mode === 'readonly' && (
                <div className="readonly-banner">
                  <Eye size={14} /> A quiet place to read. Editing is locked.
                  <button onClick={() => setMode('formatted')}>
                    Back to editing <ArrowRight size={12} />
                  </button>
                </div>
              )}
              <div className="note-editor vellum-theme-scope">
                <Editor
                  key={note.id}
                  notes={notes}
                  onOutline={setOutline}
                  onStats={(words, chars) => setStats({ words, chars })}
                  findOpen={findOpen}
                  setFindOpen={setFindOpen}
                  onEditor={setEditor}
                />
              </div>
              <div className="backlinks-panel">
                <div className="backlinks-heading">
                  <Link2 size={14} />
                  <span>Connected thoughts</span>
                  <small>
                    {backlinks.length} backlink{backlinks.length !== 1 ? 's' : ''}
                  </small>
                  <ChevronDown size={13} />
                </div>
                {backlinks.length ? (
                  backlinks.map((n) => (
                    <button key={n.id} onClick={() => selectNote(n.id)}>
                      <FileText size={14} />
                      <span>{n.title}</span>
                      <ArrowUpRight size={13} />
                    </button>
                  ))
                ) : (
                  <p>
                    Good ideas find each other. Type <kbd>[[</kbd> to link a note.
                  </p>
                )}
              </div>
              <div className="end-of-note">
                <span />
                <span>Room for one more thought.</span>
                <span />
              </div>
            </section>
            {note.graphOpen && (
              <aside className="right-rail">
                <div className="rail-label">
                  <span>YOUR LAB COMPANION</span>
                  <button title="Close companion" onClick={() => updateNote({ graphOpen: false })}>
                    <PanelRight size={14} />
                  </button>
                </div>
                <Graph />
                <div className="insight-card">
                  <span className="insight-icon">
                    <Sparkles size={17} />
                  </span>
                  <h3>Follow your curiosity.</h3>
                  <p>
                    Try <code>y = a * x^2</code> and move the slider. Sometimes the best way to
                    understand is to play.
                  </p>
                  <button
                    onClick={() => {
                      if (mode === 'readonly') {
                        notify('Switch to Formatted mode to edit equations.');
                        return;
                      }
                      updateNote({
                        graph: {
                          ...note.graph,
                          equations: [
                            ...note.graph.equations,
                            {
                              id: crypto.randomUUID(),
                              expression: 'a * x^2',
                              color: '#b3895e',
                              visible: true,
                            },
                          ],
                        },
                      });
                    }}
                  >
                    Give it a try <ArrowUpRight size={12} />
                  </button>
                  <svg className="insight-art" viewBox="0 0 180 70" fill="none">
                    <path
                      d="M0 65 Q45 65 90 10 Q135 65 180 65"
                      stroke="currentColor"
                      strokeWidth="1"
                    />
                    <path
                      d="M0 65 Q45 65 90 25 Q135 65 180 65"
                      stroke="currentColor"
                      strokeDasharray="3 4"
                      opacity=".5"
                    />
                    <circle cx="90" cy="10" r="3" fill="currentColor" />
                  </svg>
                </div>
                <div className="rail-shortcut">
                  <Command size={13} />
                  <span>One little shortcut</span>
                  <p>
                    Type <kbd>/</kbd> to add a table, a graph,
                    <br />
                    or something entirely new.
                  </p>
                </div>
              </aside>
            )}
            {outlineOpen && (
              <aside className="outline-drawer">
                <header>
                  <ListTree size={16} />
                  <strong>On this page</strong>
                  <button
                    className="icon-button"
                    title="Close outline"
                    onClick={() => setOutlineOpen(false)}
                  >
                    <X size={15} />
                  </button>
                </header>
                {outline.map((h, i) => (
                  <button
                    style={{ paddingLeft: 16 + (h.level - 1) * 12 }}
                    key={i}
                    onClick={() => {
                      editor
                        ?.chain()
                        .setTextSelection(h.pos + 1)
                        .scrollIntoView()
                        .run();
                    }}
                  >
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    {h.text}
                  </button>
                ))}
                {!outline.length && <p>Add a heading to give your ideas a little structure.</p>}
              </aside>
            )}
          </div>
          <footer className="statusbar">
            <div>
              <span className="green-dot" />
              <span>All systems curious</span>
              <span className="status-separator">/</span>
              <span>{stats.words} words</span>
              <span className="status-characters">{stats.chars.toLocaleString()} characters</span>
            </div>
            <div>
              {installPrompt && (
                <button
                  onClick={async () => {
                    await (installPrompt as Event & { prompt: () => Promise<void> }).prompt();
                    setInstallPrompt(null);
                  }}
                >
                  <Download size={11} /> Install Vellum
                </button>
              )}
              <span className="offline-status">
                <ShieldCheck size={11} /> Local-first. Always yours.
              </span>
              <span className="version-number">v1.0.0</span>
            </div>
          </footer>
        </main>
        {graphMobile && (
          <div className="graph-mobile-overlay">
            <button
              className="graph-mobile-backdrop"
              aria-label="Close graph"
              onClick={() => setGraphMobile(false)}
            />
            <div className="graph-mobile-panel">
              <header>
                <span>Your lab companion</span>
                <button
                  className="icon-button"
                  title="Close graph"
                  onClick={() => setGraphMobile(false)}
                >
                  <X size={18} />
                </button>
              </header>
              <Graph />
            </div>
          </div>
        )}
        {modal === 'export' && (
          <ExportModal
            note={note}
            settings={settings}
            onClose={() => setModal(null)}
            notify={notify}
          />
        )}
        {modal === 'settings' && (
          <SettingsModal
            settings={settings}
            setSettings={setSettings}
            onClose={() => setModal(null)}
            notify={notify}
          />
        )}
        {modal === 'search' && (
          <SearchModal notes={notes} onOpen={selectNote} onClose={() => setModal(null)} />
        )}
        {modal === 'history' && (
          <HistoryModal
            note={note}
            onRestore={(n) => {
              updateNote(n);
              notify('An earlier thought, brought back to life.');
            }}
            onClose={() => setModal(null)}
          />
        )}
        {modal === 'trash' && (
          <TrashModal
            notes={notes}
            onRestore={(id) => {
              setNotes((v) => v.map((n) => (n.id === id ? { ...n, deletedAt: undefined } : n)));
              notify('Your note is back where it belongs.');
            }}
            onDelete={async (id) => {
              await db.notes.delete(id);
              await db.snapshots.where('noteId').equals(id).delete();
              setNotes((v) => v.filter((n) => n.id !== id));
            }}
            onClose={() => setModal(null)}
          />
        )}
        {toast && (
          <div className="toast" role="status">
            <CheckCircle2 size={17} />
            <span>{toast}</span>
            <button title="Dismiss" onClick={() => setToast('')}>
              <X size={13} />
            </button>
          </div>
        )}
        <input
          ref={importRef}
          type="file"
          accept=".vlm,.md,.txt"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f, f.name);
            e.target.value = '';
          }}
        />
      </div>
    </StudioContext.Provider>
  );
}
