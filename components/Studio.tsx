'use client';
import Select from './Select';
import LibraryTree, {type LibraryItem} from './LibraryTree';
import MoveDialog from './MoveDialog';
import {useDialog} from './DialogProvider';
import {ordered, moveNote, moveFolder, removeFolder, folderPath, type Placement} from '@/lib/organization';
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
  FolderInput,
  ArrowUp,
  ArrowDown,
  ChevronsUp,
  ChevronsDown,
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
  Maximize2,
  Minimize2,
  Keyboard,
  Copy,
  Clipboard,
  Scissors,
  Bold,
  Italic,
  Underline,
  Pencil,
  Table2,
  ChartNoAxesColumnIncreasing,
  Image as ImageIcon,
  Paperclip,
  ListTodo,
  Quote,
  Heading2,
} from 'lucide-react';
import type { Editor as EditorType } from '@tiptap/core';
import type { Note, Folder as FolderType, Settings, Mode } from '@/lib/types';
import { defaultSettings } from '@/lib/types';
import { seedNotes, seedFolders } from '@/lib/seed';
import { db, pruneTrash, persistLibrary } from '@/lib/db';
import { importVlm } from '@/lib/vlmBinary';
import { sanitizeCSS } from '@/lib/cssSanitizer';
import { registerUpdater, applyUpdate } from '@/lib/otaUpdater';
import { StudioContext } from './StudioContext';
import Graph from './Graph';
import ContextMenu, { type MenuItem } from './ContextMenu';
import ShortcutsModal from './ShortcutsModal';
import { shortcuts, matchesShortcut, dispatchEditorAction, resolveShortcuts, shortcutConflicts, shortcutStorageKey, type ShortcutOverrides } from '@/lib/shortcuts';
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
  const askDialog=useDialog();
  const permanentlyDeleted=useRef(new Set<string>());
  const [moving,setMoving]=useState<LibraryItem|null>(null);
  const [notes, setNotes] = useState<Note[]>(seedNotes),
    [folders, setFolders] = useState<FolderType[]>(seedFolders),
    [activeId, setActiveId] = useState('physics'),
    [settings, setSettings] = useState<Settings>(defaultSettings),
    [mode, setMode] = useState<Mode>('formatted'),
    [ready, setReady] = useState(false),
    [saved, setSaved] = useState(true),
    [sidebar, setSidebar] = useState(false),
    [graphMobile, setGraphMobile] = useState(false),
    [modal, setModal] = useState<
      'export' | 'settings' | 'search' | 'history' | 'trash' | 'shortcuts' | null
    >(null),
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
  const [focusMode, setFocusMode] = useState(false);
  const [shortcutOverrides,setShortcutOverrides]=useState<ShortcutOverrides>({});
  const bindings=resolveShortcuts(shortcutOverrides);
  useEffect(()=>{
    try{
      const stored=JSON.parse(localStorage.getItem(shortcutStorageKey)??'{}');
      if(stored&&typeof stored==='object'&&!Array.isArray(stored)){
        const valid=Object.fromEntries(Object.entries(stored).filter(([id,keys])=>shortcuts.some(s=>s.id===id)&&typeof keys==='string')) as ShortcutOverrides;
        if(!shortcutConflicts(resolveShortcuts(valid)).length)setShortcutOverrides(valid);
      }
    }catch{/* Defaults remain available when local storage cannot be read. */}
  },[]);
  useEffect(()=>{
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    document.querySelector('.note-cover')?.animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'});
    document.querySelector('.editor-panes')?.animate([{opacity:.4},{opacity:1}],{duration:180,easing:'ease-out'});
  },[activeId,mode,focusMode]);
  const [formatOpen,setFormatOpen]=useState(false);
  const [companionOpen,setCompanionOpen]=useState(false);
  useEffect(()=>{if(mode==='readonly'||mode==='raw')setFormatOpen(false);},[mode]);
  const [connectionsOpen,setConnectionsOpen]=useState(false);
  useEffect(()=>{setFormatOpen(false);setCompanionOpen(false);setConnectionsOpen(false);setOutlineOpen(false);},[activeId]);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [context, setContext] = useState<{
    x: number;
    y: number;
    kind: 'note' | 'editor' | 'folder' | 'workspace';
    id?: string;
  } | null>(null);
  const importRef = useRef<HTMLInputElement>(null),
    lastSnapshots = useRef<Record<string, number>>({}),
    notesRef = useRef(notes),
    foldersRef = useRef(folders),
    readyRef = useRef(false);
  notesRef.current = notes;
  foldersRef.current = folders;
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
  const createNote = useCallback((folder = '', title = 'Untitled thought') => {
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
    setNotes((prev) => moveNote([fresh, ...prev],fresh.id,folder,'top'));
    setActiveId(fresh.id);
    setMode('formatted');
    setSidebar(false);
    setSaved(false);
  }, []);
  const openNote = useCallback(
    async (title: string) => {
      const found = notesRef.current.find(
        (n) => !n.deletedAt && n.title.toLowerCase() === title.toLowerCase(),
      );
      if (found) {
        setActiveId(found.id);
        setSidebar(false);
      } else if (await askDialog({title:"Create linked note?",message:`“${title}” does not exist yet. Create it in Unfiled notes?`,confirmLabel:"Create note"})) createNote('', title);
    },
    [createNote,askDialog],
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
        if(!foldersRef.current.some(folder=>folder.id===imported.folder))imported.folder='';
        setNotes((prev) => moveNote([imported,...prev],imported.id,imported.folder,'top'));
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
        stored=stored.map(note=>fs.some(folder=>folder.id===note.folder)?note:{...note,folder:''});
        setNotes(stored);
        setFolders(fs);
        const savedId = localStorage.getItem('vellum-active');
        if (savedId && stored.some((n) => n.id === savedId && !n.deletedAt)) setActiveId(savedId);
        else setActiveId(stored.find((n) => !n.deletedAt)?.id ?? 'physics');
        const raw = localStorage.getItem('vellum-settings');
        if (raw) {
          const s = JSON.parse(raw);
          setSettings({
            ...defaultSettings,
            ...s,
            theme: s.theme??defaultSettings.theme,
            editorFont: s.editorFont??defaultSettings.editorFont,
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
        await persistLibrary(notes.filter(note=>!permanentlyDeleted.current.has(note.id)), folders);
        setSaved(true);
        const now = Date.now();
        for (const n of notes) {
          if (
            !permanentlyDeleted.current.has(n.id) && !n.deletedAt &&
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
  }, [notes, folders, ready, notify]);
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
    const update = () => {
      const aside = document.querySelector<HTMLElement>('aside.sidebar');
      if (aside) aside.inert = focusMode || (innerWidth <= 760 ? !sidebar : sidebarHidden);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [sidebar, sidebarHidden, focusMode]);
  useEffect(() => {
    const save = () => {
      if (readyRef.current) void persistLibrary(notesRef.current.filter(note=>!permanentlyDeleted.current.has(note.id)),foldersRef.current).catch(()=>{});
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
    const name=await askDialog({title:parent?'New subfolder':'New folder',message:parent?`Create a folder inside “${folderPath(folders,parent)}”.`:'Give your collection a name.',inputLabel:'Folder name',placeholder:'e.g. Research notes',confirmLabel:'Create folder',maxLength:100});
    if(!name)return;
    const folder={id:crypto.randomUUID(),name,parent};
    setFolders(current=>moveFolder([...current,folder],folder.id,parent,'bottom'));
    setSaved(false);
    if(parent)setCollapsed(current=>current.filter(id=>id!==parent));
    notify('Folder created.');
  };
  const renameFolder=async(id:string)=>{
    const folder=folders.find(folder=>folder.id===id);if(!folder)return;
    const name=await askDialog({title:'Rename folder',inputLabel:'Folder name',defaultValue:folder.name,confirmLabel:'Save name',maxLength:100});
    if(name){setFolders(current=>current.map(item=>item.id===id?{...item,name}:item));setSaved(false);}
  };
  const deleteFolder=async(id:string)=>{
    const folder=folders.find(folder=>folder.id===id);if(!folder)return;
    const message=folder.parent?`Its notes and subfolders will move to “${folderPath(folders,folder.parent)}”. Nothing inside this folder will be deleted.`:'Its notes will move to Unfiled notes. Its subfolders will move to the top level. Nothing inside this folder will be deleted.';
    const confirmed=await askDialog({title:`Delete “${folder.name}”?`,message,confirmLabel:'Delete folder',danger:true});
    if(!confirmed)return;
    const result=removeFolder(foldersRef.current,notesRef.current,id);
    setFolders(result.folders);setNotes(result.notes);setCollapsed(current=>current.filter(item=>item!==id));setSaved(false);notify('Folder deleted. Its contents were kept.');
  };
  const moveLibraryItem=(item:LibraryItem,destination:string,placement:Placement='bottom',anchor?:string)=>{
    try{
      if(item.kind==='folder')setFolders(moveFolder(foldersRef.current,item.id,destination||undefined,placement,anchor));
      else{
        if(destination&&!foldersRef.current.some(folder=>folder.id===destination))throw new Error('That folder no longer exists.');
        setNotes(current=>moveNote(current,item.id,destination,placement,anchor));
      }
      if(destination){const visible=new Set<string>();let folder=foldersRef.current.find(folder=>folder.id===destination);while(folder&&!visible.has(folder.id)){visible.add(folder.id);folder=foldersRef.current.find(parent=>parent.id===folder?.parent);}setCollapsed(current=>current.filter(id=>!visible.has(id)));}
      setSaved(false);notify(item.kind==='note'?'Note moved.':'Folder moved.');
    }catch(error){notify((error as Error).message);}
  };
  const shiftItem=(item:LibraryItem,direction:'up'|'down'|'top'|'bottom')=>{
    const entry=item.kind==='folder'?folders.find(folder=>folder.id===item.id):notes.find(note=>note.id===item.id);
    if(!entry)return;
    const destination='parent' in entry?(entry.parent??''):('folder' in entry?entry.folder:'');
    const siblings=item.kind==='folder'?ordered(folders.filter(folder=>(folder.parent??'')===destination)):ordered(notes.filter(note=>!note.deletedAt&&note.folder===destination));
    const index=siblings.findIndex(sibling=>sibling.id===item.id);
    const anchor=siblings[index+(direction==='up'?-1:1)];
    if(direction==='top'||direction==='bottom')moveLibraryItem(item,destination,direction);
    else if(anchor)moveLibraryItem(item,destination,direction==='up'?'before':'after',anchor.id);
  };
  const positionMenu=(item:LibraryItem):MenuItem[]=>{
    const parent=item.kind==='folder'?folders.find(folder=>folder.id===item.id)?.parent:notes.find(note=>note.id===item.id)?.folder;
    const siblings=item.kind==='folder'?ordered(folders.filter(folder=>(folder.parent??'')===(parent??''))):ordered(notes.filter(note=>!note.deletedAt&&note.folder===(parent??'')));
    const index=siblings.findIndex(sibling=>sibling.id===item.id);
    return [
    {id:'move-item',label:item.kind==='folder'?'Move folder…':'Move note…',icon:FolderInput,action:()=>setMoving(item)},
    {id:'move-up',label:'Move up',icon:ArrowUp,disabled:index<=0,action:()=>shiftItem(item,'up')},
    {id:'move-down',label:'Move down',icon:ArrowDown,disabled:index<0||index>=siblings.length-1,action:()=>shiftItem(item,'down')},
    {id:'move-top',label:'Move to top',icon:ChevronsUp,disabled:index<=0,action:()=>shiftItem(item,'top')},
    {id:'move-bottom',label:'Move to bottom',icon:ChevronsDown,disabled:index<0||index>=siblings.length-1,action:()=>shiftItem(item,'bottom')},
  ];};
  const deleteNote = async (target: Note = note) => {
    await db.snapshots.add({
      noteId: target.id,
      title: target.title,
      content: target.content,
      note: structuredClone(target),
      createdAt: Date.now(),
    });
    const remaining = notes.filter((n) => n.id !== target.id && !n.deletedAt);
    setNotes((prev) => prev.map((n) => (n.id === target.id ? { ...n, deletedAt: Date.now() } : n)));
    if (target.id === note.id) {
      if (remaining.length) setActiveId(remaining[0].id);
      else createNote();
    }
    setMore(false);
    notify('Moved to Trash. Restore it anytime within 30 days.');
  };
  const perform = (id: string, targetId?: string) => {
    const target = notes.find((n) => n.id === targetId) ?? note;
    if (id.startsWith('insert:') || id.startsWith('format:')) {
      if (mode === 'readonly' && !['format:copy', 'format:select-all'].includes(id)) {
        notify('Switch to an editing mode to make changes.');
        return;
      }
      dispatchEditorAction(id);
      return;
    }
    if (['formatted', 'raw', 'split', 'readonly'].includes(id)) {
      setMode(id as Mode);
      return;
    }
    switch (id) {
      case 'context-menu': {
        const el = document.activeElement as HTMLElement;
        const r = el?.getBoundingClientRect();
        setContext({
          x: r ? Math.max(15, r.left + 20) : innerWidth / 2,
          y: r ? Math.max(75, Math.min(r.top + 35, innerHeight - 380)) : 150,
          kind: el?.closest('.vellum-prose') ? 'editor' : 'note',
          id: note.id,
        });
        break;
      }
      case 'new':
        createNote(target.folder);
        break;
      case 'duplicate': {
        const copy = {
          ...structuredClone(target),
          id: crypto.randomUUID(),
          title: target.title + ' (copy)',
          updatedAt: Date.now(),
        };
        setNotes((v) => moveNote([copy,...v],copy.id,copy.folder,'top'));
        setActiveId(copy.id);
        notify('Note duplicated.');
        break;
      }
      case 'rename':
        setActiveId(target.id);
        if (mode === 'readonly') setMode('formatted');
        requestAnimationFrame(() => {
          const input = document.querySelector<HTMLInputElement>('.note-title');
          input?.focus();
          input?.select();
        });
        break;
      case 'pin':
        setNotes((v) =>
          v.map((n) =>
            n.id === target.id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n,
          ),
        );
        break;
      case 'copy-note':
        void navigator.clipboard
          .writeText(target.content)
          .then(() => notify('Markdown copied.'))
          .catch(() => notify('Clipboard permission was denied.'));
        break;
      case 'import':
        importRef.current?.click();
        break;
      case 'export':
        setActiveId(target.id);
        setModal('export');
        break;
      case 'history':
        setActiveId(target.id);
        setModal('history');
        break;
      case 'format-panel':if(mode!=='readonly')setFormatOpen(v=>!v);break;
      case 'insert-menu':dispatchEditorAction('menu:insert');break;
      case 'settings':
        setModal('settings');
        break;
      case 'trash':
        setModal('trash');
        break;
      case 'shortcuts':
        setModal('shortcuts');
        break;
      case 'search':
        setModal('search');
        break;
      case 'find':
      case 'replace':
        setFindOpen(true);
        break;
      case 'focus':
        setFocusMode((v) => !v);
        setGraphMobile(false);
        setOutlineOpen(false);
        break;
      case 'sidebar':
        if (innerWidth <= 760) setSidebar((v) => !v);
        else setSidebarHidden((v) => !v);
        break;
      case 'outline':
        setOutlineOpen((v) => !v);
        break;
      case 'graph-panel':
        if (innerWidth < 1250) setGraphMobile((v) => !v);
        else setCompanionOpen(v=>!v);
        break;
      case 'save':
        void persistLibrary(notes.filter(note=>!permanentlyDeleted.current.has(note.id)),folders)
          .then(() => {
            setSaved(true);
            notify('Everything saved on this device.');
          })
          .catch(() => notify('Could not save. Please export a backup.'));
        break;
      case 'delete':
        void askDialog({title:'Move note to Trash?',message:`“${target.title}” can be restored from Trash for 30 days.`,confirmLabel:'Move to trash',danger:true}).then(confirmed=>{if(confirmed)void deleteNote(target);});
        break;
      case 'previous':
      case 'next': {
        const live = notes.filter((n) => !n.deletedAt);
        const i = live.findIndex((n) => n.id === note.id);
        setActiveId(live[(i + (id === 'next' ? 1 : -1) + live.length) % live.length].id);
        break;
      }
    }
  };
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (document.querySelector('.select-popover,.action-dialog-overlay,.formula-suggestions')) return;
      if (e.key === 'Escape') {
        if (context) return;
        if (modal || moving) return;
        if(document.querySelector('.insert-menu'))return;
        if(formatOpen){e.preventDefault();setFormatOpen(false);return;}
        if(more){setMore(false);return;}
        if(graphMobile){setGraphMobile(false);return;}
        if(companionOpen){setCompanionOpen(false);return;}
        if(outlineOpen){setOutlineOpen(false);return;}
        if (focusMode) {
          e.preventDefault();
          setFocusMode(false);
        } else {
          setMore(false);
          setGraphMobile(false);
          setOutlineOpen(false);
        }
        return;
      }
      if (modal || context || moving) return;
      const binding = bindings.find((s) => matchesShortcut(e, s.keys));
      if (!binding) {
        // Prevent Tiptap's old built-in binding from bypassing a user remap or an unassignment.
        const original=shortcuts.find(s=>(s.id.startsWith('format:')||s.id.startsWith('insert:'))&&matchesShortcut(e,s.keys));
        if(original&&shortcutOverrides[original.id]!==undefined&&(e.target as HTMLElement)?.closest('.vellum-prose')){e.preventDefault();e.stopImmediatePropagation();}
        return;
      }
      if (
        (binding.id.startsWith('format:') || binding.id.startsWith('insert:')) &&
        (e.target as HTMLElement)?.closest('input,textarea,select')
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      perform(binding.id);
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  });
  const contextTarget = notes.find((n) => n.id === context?.id) ?? note;
  const makeItem = (
    id: string,
    label: string,
    icon: MenuItem['icon'],
    extra: Partial<MenuItem> = {},
  ): MenuItem => ({
    id,
    label,
    icon,
    shortcut: bindings
      .find((s) => s.id === id)
      ?.keys.replace('Mod', 'Ctrl')
      ?.replaceAll('+', ' '),
    action: () => perform(id, contextTarget.id),
    ...extra,
  });
  const contextGroups: MenuItem[][] =
    context?.kind === 'folder'
      ? [
          [
            makeItem('new-folder-note', 'New note here', Plus, {
              action: () => createNote(context.id),
            }),
          ],
          [
            makeItem('nested-folder', 'New nested folder', FolderPlus, {
              action: () => void newFolder(context.id),
            }),
            makeItem('rename-folder', 'Rename folder', Pencil, {
              action: () => {if(context?.id)void renameFolder(context.id);},
            }),
          ],
          positionMenu({kind:'folder',id:context.id!}),
          [{id:'delete-folder',label:'Delete folder',icon:Trash2,danger:true,action:()=>{if(context.id)void deleteFolder(context.id);}}],
        ]
      : context?.kind === 'editor'
        ? [
            [
              makeItem('format:copy', 'Copy selection', Copy, { shortcut: 'Ctrl C' }),
              makeItem('format:cut', 'Cut selection', Scissors, {
                shortcut: 'Ctrl X',
                disabled: mode === 'readonly',
              }),
              makeItem('format:paste', 'Paste', Clipboard, {
                shortcut: 'Ctrl V',
                disabled: mode === 'readonly',
              }),
              makeItem('format:select-all', 'Select all', FileText, { shortcut: 'Ctrl A' }),
            ],
            [
              makeItem('format:bold', 'Bold', Bold, { disabled: mode === 'readonly' }),
              makeItem('format:italic', 'Italic', Italic, { disabled: mode === 'readonly' }),
              makeItem('format:underline', 'Underline', Underline, {
                disabled: mode === 'readonly',
              }),
              {
                id: 'insert-menu',
                label: 'Insert block',
                icon: Plus,
                disabled: mode === 'readonly',
                children: [
                  makeItem('insert:h2', 'Heading', Heading2),
                  makeItem('insert:code', 'Code block', Code2),
                  makeItem('insert:table', 'Smart table', Table2),
                  makeItem('insert:chart', 'Live chart', ChartNoAxesColumnIncreasing),
                  makeItem('insert:graph', 'Math graph', Waves),
                  makeItem('insert:callout', 'Callout', Quote),
                  makeItem('insert:checklist', 'Checklist', ListTodo),
                  makeItem('insert:image', 'Image', ImageIcon),
                  makeItem('insert:file', 'Attachment', Paperclip),
                  makeItem('insert:divider', 'Divider', Minus),
                ],
              },
            ],
            [
              makeItem('find', 'Find & replace', Search),
              makeItem('focus', focusMode ? 'Exit note fullscreen' : 'Fullscreen note', Maximize2),
              makeItem('export', 'Export note', Download),
            ],
          ]
        : [
            [
              makeItem('new', 'New note', Plus),
              makeItem('rename', 'Rename', Pencil),
              makeItem('duplicate', 'Duplicate', Copy),
              makeItem('pin', contextTarget.pinned ? 'Unpin note' : 'Pin note', Pin),
            ],
            [
              makeItem('copy-note', 'Copy as Markdown', Code2),
              makeItem('export', 'Export note', Download),
              makeItem('history', 'Version history', History),
            ],
            positionMenu({kind:'note',id:contextTarget.id}),
            [
              makeItem('focus', focusMode ? 'Exit note fullscreen' : 'Fullscreen note', Maximize2),
              makeItem('shortcuts', 'Keyboard shortcuts', Keyboard),
              makeItem('delete', 'Move to trash', Trash2, { danger: true }),
            ],
          ];
  const openContext = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement;
    if (el.closest('input,textarea,select,[role="dialog"],.context-menu')) return;
    e.preventDefault();
    const n = el.closest<HTMLElement>('[data-note-id]'),
      f = el.closest<HTMLElement>('[data-folder-id]');
    setContext({
      x: e.clientX,
      y: e.clientY,
      kind: n ? 'note' : f ? 'folder' : el.closest('.vellum-prose') ? 'editor' : 'workspace',
      id: n?.dataset.noteId ?? f?.dataset.folderId,
    });
    setMore(false);
  };
  const selectNote = (id: string) => {
    setActiveId(id);
    setSidebar(false);
    setMore(false);
  };
  const backlinks = notes.filter(
    (n) => !n.deletedAt && n.id !== note.id && (n.content.includes(`[[${note.title}]]`)||n.content.includes(`#wiki:${encodeURIComponent(note.title)}`)),
  );
  const Icon = noteIcons[note.icon] || FileText;
  return (
    <StudioContext.Provider value={{ note, updateNote, mode, notify, openNote }}>
      <div
        className={`studio-shell font-${settings.editorFont} ${isDesktop ? 'desktop-shell' : ''} ${focusMode ? 'is-focus' : ''} ${sidebarHidden ? 'sidebar-collapsed' : ''}`}
        onContextMenu={openContext}
        data-theme={settings.theme}
      >
        <style>{customCSS}</style>
        {sidebar && <div className="sidebar-scrim" onClick={() => setSidebar(false)} />}
        <aside className={`sidebar ${sidebar ? 'open' : ''}`}>
          <a className="brand" href="/" aria-label="Vellum home">
            <span className="brand-mark">
              <img src="/vellum-logo.webp" alt="" draggable={false} />
            </span>
            <span>
              Vellum<span className="brand-period">.</span>
            </span>
            <span className="brand-beta">STUDIO</span>
          </a>
          <button
            className="workspace-picker"
            onClick={() => notify('Your personal workspace. Private, local, and entirely yours.')}
          >
            <span className="workspace-avatar">
              <Sparkles size={17} />
            </span>
            <span>
              <strong>My workspace</strong>
              <small>Local workspace</small>
            </span>
            <ChevronsUpDown size={13} />
          </button>
          <button className="sidebar-search" onClick={() => setModal('search')}>
            <Search size={15} />
            <span>Find anything</span>
            <kbd>{bindings.find(s=>s.id==='search')?.keys.replace('Mod','Ctrl').replaceAll('+',' ')||'—'}</kbd>
          </button>
          <button className="new-note-button" onClick={() => createNote(note.folder)}>
            <Plus size={17} />
            <span>New note</span>
            <span>{bindings.find(s=>s.id==='new')?.keys.replace('Mod','Ctrl').replaceAll('+',' ')||'—'}</span>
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
            <div className="pinned-list"/>
            <div className="sidebar-label folders-label">
              <span>COLLECTIONS</span>
              <button title="New folder" onClick={() => void newFolder()}>
                <Plus size={14} />
              </button>
            </div>
            <LibraryTree folders={folders} notes={notes} activeId={note.id} filter={filter} collapsed={collapsed}
              onCollapsed={setCollapsed} onSelect={selectNote} onNewNote={createNote} onNewFolder={parent=>void newFolder(parent)}
              onMenu={(item,x,y)=>{setContext({...item,x,y});setMore(false);}} onTrash={target=>void deleteNote(target)} onMove={moveLibraryItem}/>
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
            <button className="shortcuts-trigger" onClick={() => setModal('shortcuts')}>
              <Keyboard size={16} />
              <span>Keyboard shortcuts</span>
              <kbd>{bindings.find(s=>s.id==='shortcuts')?.keys.replace('Mod','Ctrl').replaceAll('+',' ')||'—'}</kbd>
            </button>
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
              <span className="shortcut">{bindings.find(s=>s.id==='settings')?.keys.replace('Mod','Ctrl').replaceAll('+',' ')||'—'}</span>
            </button>
            <button aria-label="Trash" onClick={() => setModal('trash')}>
              <Trash2 size={15} />
              <span>Trash</span>
              {notes.some((n) => n.deletedAt) && (
                <small>{notes.filter((n) => n.deletedAt).length}</small>
              )}
            </button>
            <div className="profile-row">
              <span className="profile-avatar">
                <img src="/vellum-logo.webp" alt="" />
              </span>
              <div>
                <strong>Your workspace</strong>
                <small>Personal workspace</small>
              </div>
              <button title="Workspace settings" onClick={() => setModal('settings')}>
                <MoreHorizontal size={17} />
              </button>
            </div>
          </div>
        </aside>
        <main className="main-studio">
          {focusMode && (
            <header className="focus-header">
              <div>
                <img src="/vellum-logo.webp" alt="" />
                <span>{note.title}</span>
                <span className="focus-saved">
                  <i /> {saved ? 'Saved locally' : 'Saving…'}
                </span>
              </div>
              <div>
                <div className="focus-mode-switch">
                  <button
                    className={mode !== 'readonly' ? 'active' : ''}
                    onClick={() => setMode('formatted')}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                  <button
                    className={mode === 'readonly' ? 'active' : ''}
                    onClick={() => setMode('readonly')}
                  >
                    <Eye size={14} /> Read
                  </button>
                </div>
                {mode!=='readonly'&&mode!=='raw'&&<button className={`header-format focus-format ${formatOpen?'active':''}`} title="Text formatting" aria-label="Text formatting" aria-expanded={formatOpen} onClick={()=>setFormatOpen(v=>!v)}><span>Aa</span><span>Format</span></button>}
                <button
                  className="icon-button"
                  title="Export note"
                  onClick={() => setModal('export')}
                >
                  <Download size={16} />
                </button>
                <button
                  className="focus-exit"
                  title="Exit note fullscreen"
                  onClick={() => setFocusMode(false)}
                >
                  <Minimize2 size={15} />
                  <span>Exit fullscreen</span>
                  <kbd>esc</kbd>
                </button>
              </div>
            </header>
          )}

          <header className={`topbar ${isDesktop ? 'draggable' : ''}`}>
            <div className="breadcrumbs">
              <button
                title="Toggle sidebar"
                className="icon-button sidebar-toggle"
                onClick={() => perform('sidebar')}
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
            <div className="header-tools">
              <div className="mode-picker" title="View mode">
                {mode==='readonly'?<Eye size={16}/>:mode==='raw'?<Code2 size={16}/>:mode==='split'?<Columns2 size={16}/>:<Pencil size={16}/>}
                <Select aria-label="View mode" value={mode} onChange={e=>setMode(e.target.value as Mode)}>
                  <option value="formatted">Formatted</option><option value="raw">Markdown</option><option value="split">Split view</option><option value="readonly">Read only</option>
                </Select>
              </div>
              <button className="icon-button view-fullscreen" title="Fullscreen note" aria-label="Fullscreen note" onClick={()=>perform('focus')}><Maximize2 size={18}/></button>
              {mode!=='readonly'&&mode!=='raw'&&<button className={`header-format ${formatOpen?'active':''}`} title="Text formatting" aria-label="Text formatting" aria-expanded={formatOpen} onClick={()=>setFormatOpen(v=>!v)}><span>Aa</span><span>Format</span></button>}
              <button className="export-button" title="Export note" aria-label="Export note" onClick={()=>setModal('export')}><Upload size={18}/><span>Export</span></button>
            </div>
            <div className="topbar-actions">
              <span className="save-state" title={saved?'All changes saved':'Saving…'}>
                <CloudUpload size={15} />
                {saved ? 'All changes saved' : 'Saving…'}
              </span>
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
                      <div className="menu-section-label">Note tools</div>
                      <button onClick={()=>{setMoving({kind:'note',id:note.id});setMore(false);}}><FolderInput size={16}/>Move note…</button>
                      <button onClick={()=>{perform('graph-panel');setMore(false);}}><Waves size={16}/>Graph explorer</button>
                      <button onClick={()=>{perform('outline');setMore(false);}}><ListTree size={16}/>Note outline</button>

                      <button
                        onClick={() => {
                          perform('focus');
                          setMore(false);
                        }}
                      >
                        <Maximize2 size={14} />
                        Fullscreen note
                      </button>
                      <button
                        onClick={() => {
                          setModal('shortcuts');
                          setMore(false);
                        }}
                      >
                        <Keyboard size={14} />
                        Keyboard shortcuts
                      </button>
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
                          setNotes((v) => moveNote([copy,...v],copy.id,copy.folder,'top'));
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
          <div className="workspace-body">
            <section className="note-column">
              <div className="note-cover">
                <div className="note-eyebrow">
                  <span className="note-icon">
                    <Icon size={23} strokeWidth={1.5} />
                  </span>
                  <span>RESEARCH NOTEBOOK</span>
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
                          if(mode!=='readonly')void askDialog({title:'Remove tag?',message:`Remove #${t} from this note?`,confirmLabel:'Remove tag'}).then(confirmed=>{if(confirmed)updateNote({tags:note.tags.filter(value=>value!==t)});});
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
              <div className="note-editor vellum-theme-scope">
                <Editor
                  key={note.id}
                  notes={notes}
                  onOutline={setOutline}
                  onStats={(words, chars) => setStats({ words, chars })}
                  findOpen={findOpen}
                  setFindOpen={setFindOpen}
                  onEditor={setEditor}
                  toolbarOpen={formatOpen}
                  onToolbarToggle={()=>setFormatOpen(v=>!v)}
                />
              </div>
              <div className="backlinks-panel">
                <button className="backlinks-heading" aria-expanded={connectionsOpen} onClick={()=>setConnectionsOpen(v=>!v)}>
                  <Link2 size={14} />
                  <span>Connections</span>
                  <small>
                    {backlinks.length} backlink{backlinks.length !== 1 ? 's' : ''}
                  </small>
                  <ChevronDown size={13} />
                </button>
                {connectionsOpen&&(backlinks.length ? (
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
                ))}
              </div>
              <div className="end-of-note">
                <span />
                <span>Room for one more thought.</span>
                <span />
              </div>
            </section>
            {companionOpen && (
              <aside className="right-rail">
                <div className="rail-label">
                  <span>Graph explorer</span>
                  <button title="Close companion" onClick={() => setCompanionOpen(false)}>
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
              <span>Local workspace</span>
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
                <ShieldCheck size={11} /> Saved on this device
              </span>
              <button
                className="status-shortcuts"
                title="Keyboard shortcuts"
                onClick={() => setModal('shortcuts')}
              >
                <Keyboard size={12} />
                <span>Shortcuts</span>
              </button>
              <span className="version-number">v1.1</span>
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
        {context && (
          <ContextMenu
            x={context.x}
            y={context.y}
            title={
              context.kind === 'editor'
                ? 'Edit your note'
                : context.kind === 'folder'
                  ? 'Collection actions'
                  : contextTarget.title
            }
            groups={contextGroups}
            onClose={() => setContext(null)}
          />
        )}
        {moving&&<MoveDialog item={moving} name={moving.kind==='folder'?folders.find(folder=>folder.id===moving.id)?.name??'Folder':notes.find(note=>note.id===moving.id)?.title??'Note'} current={moving.kind==='folder'?folders.find(folder=>folder.id===moving.id)?.parent??'':notes.find(note=>note.id===moving.id)?.folder??''} folders={folders} onMove={(destination,placement)=>moveLibraryItem(moving,destination,placement)} onClose={()=>setMoving(null)}/>}
        {modal === 'shortcuts' && <ShortcutsModal overrides={shortcutOverrides} onSave={overrides=>{
          try{localStorage.setItem(shortcutStorageKey,JSON.stringify(overrides));setShortcutOverrides(overrides);notify('Keyboard shortcuts updated.');return true;}
          catch{notify('Shortcuts could not be saved. Browser storage may be full.');return false;}
        }} onClose={() => setModal(null)} />}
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
            onRestore={(ids) => {
              setNotes(current=>current.map(note=>ids.includes(note.id)?{...note,deletedAt:undefined}:note));setSaved(false);
              notify(`${ids.length} note${ids.length===1?'':'s'} restored.`);
            }}
            onDelete={async(ids)=>{
              const targets=notesRef.current.filter(note=>ids.includes(note.id)&&note.deletedAt),targetIds=targets.map(note=>note.id);
              targetIds.forEach(id=>permanentlyDeleted.current.add(id));
              setNotes(current=>current.filter(note=>!targetIds.includes(note.id)));
              try{await db.transaction('rw',db.notes,db.snapshots,async()=>{await db.notes.bulkDelete(targetIds);await db.snapshots.where('noteId').anyOf(targetIds).delete();});notify(`${targetIds.length} note${targetIds.length===1?'':'s'} permanently deleted.`);}
              catch{targetIds.forEach(id=>permanentlyDeleted.current.delete(id));setNotes(current=>[...current,...targets]);notify('Could not delete the selected notes. Please try again.');}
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
