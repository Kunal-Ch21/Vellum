/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp, type AndroidSaveIssue } from "@/lib/android-storage";
import { hasNativeUI } from "@/lib/native-ui";
import { useTwoFingerMenu } from "@/hooks/useTwoFingerMenu";
import { isDemo } from "@/lib/demo-board";
import { useEditorChoice, useSelectedNote, launchQuote } from "@/lib/editor-preferences";
import { TagPicker } from "./TagPicker";
import { COLUMNS, type ColumnKey, type Priority } from "@/types/board";
import { useReorderMotion } from "@/hooks/useReorderMotion";
import { createPortal } from "react-dom";
import { PaneResizeHandle } from "./PaneResizeHandle";
import { useNotebookDrag } from "@/hooks/useNotebookDrag";
import { Dropdown } from "@/components/common/Dropdown";
import { ExportNotes } from "./ExportNotes";
import { comboFromEvent } from "@/lib/shortcuts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ChevronRight,
  Code2,
  Copy,
  FileText,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  GripVertical,
  LayoutGrid,
  SquarePen,
  SlidersHorizontal,
  Maximize2,
  Sparkles,
  MoreHorizontal,
  PanelLeft,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { useBoardStore } from "@/hooks/useBoardStore";
import type { Task } from "@/types/board";
import { notebookOrder } from "@/lib/notebook";
import { priorityBadgeClass, stripMarkdown } from "@/lib/board-helpers";
import { BlockStackEditor, BlockStackView } from "@/components/blocks/BlockStack";
import { NoteZoom } from "./NoteZoom";
import { useNoteZoom } from "@/hooks/useNoteZoom";
import { TaskFind } from "./TaskFind";
import { ContextMenu, type MenuItem } from "./ContextMenu";
import { Modal } from "./Modal";

type Store = ReturnType<typeof useBoardStore>;
interface Props {
  store: Store;
  tasks: Task[];
  search: string;
  onSearch: (s: string) => void;
  onExpand: (task: Task) => void;
  onMetadata: (task: Task) => void;
  onTrash: () => void;
}
export function Notebook({ store, tasks, search, onSearch, onExpand, onMetadata, onTrash }: Props) {
  const folder = store.config.activeFolder ?? "all";
  const setPreferences = store.setPreferences;
  const setFolder = useCallback(
    (activeFolder: string) => setPreferences({ activeFolder }),
    [setPreferences],
  );
  const [multi, setMulti] = useState<string[]>([]);
  const [androidSelecting, setAndroidSelecting] = useState(false);
  const [androidDetails, setAndroidDetails] = useEditorChoice("android-inline-details");
  useEffect(() => {
    setAndroidSelecting(false);
    if (isAndroidApp()) setMulti([]);
  }, [folder]);
  const sort = store.config.noteSort ?? "manual";
  const anchor = useRef<string | null>(null);
  const [selected, setSelected] = useSelectedNote();
  const [page, setPage] = useState<"folders" | "list" | "editor">(selected ? "editor" : "list");
  const [sidebar, setSidebar] = useEditorChoice("folders-visible", true);
  const [listHidden, setListHidden] = useEditorChoice("notes-list-hidden");
  useEffect(() => {
    if (!isAndroidApp()) return;
    const list = () => {
      setPage("list");
      setListHidden(false);
    };
    const clear = () => {
      setAndroidSelecting(false);
      setMulti([]);
    };
    window.addEventListener("vellum:show-notes-list", list);
    window.addEventListener("vellum:clear-notes-selection", clear);
    return () => {
      window.removeEventListener("vellum:show-notes-list", list);
      window.removeEventListener("vellum:clear-notes-selection", clear);
    };
  }, [setListHidden]);
  useEffect(() => {
    const toggle = () => {
      if (window.innerWidth < 768) setPage((p) => (p === "folders" ? "list" : "folders"));
      else setSidebar((v) => !v);
    };
    window.addEventListener("vellum:toggle-folders", toggle);
    return () => window.removeEventListener("vellum:toggle-folders", toggle);
  }, [setSidebar]);
  const [editing, setEditing] = useEditorChoice("notes-editing");
  const [quote] = useState(launchQuote);
  const [source, setSource] = useEditorChoice("notes-source");
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    items: MenuItem[];
    heading: string;
  } | null>(null);
  const [dialog, setDialog] = useState<{
    kind: "create" | "rename" | "delete" | "move";
    id?: string;
  } | null>(null);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(true);
  const [displayOptions, setDisplayOptions] = useState(false);
  const [saveHint, setSaveHint] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const zoom = useNoteZoom(root, `${selected ?? ""}:${editing}:${source}`);
  const dnd = useNotebookDrag((moving, target) => {
    if (moving.kind === "folder") {
      if (target.kind === "folder" && target.id !== "all" && target.id !== "unfiled")
        store.reorderFolders(moving.id, target.id, target.after);
    } else if (target.kind === "folder" && target.id !== "all") {
      store.moveNotes(moving.ids, target.id === "unfiled" ? null : target.id);
    } else if (target.kind === "note" && !moving.ids.includes(target.id)) {
      if (sort !== "manual") store.setPreferences({ noteSort: "manual" });
      store.reorderNotes(moving.ids, target.id, target.after);
    }
  });
  const notebookRef = useRef<HTMLElement>(null);
  useTwoFingerMenu(notebookRef, (target, x, y) => {
    const row = target.closest<HTMLElement>("[data-drag-kind]");
    const id = row?.dataset["dragId"];
    if (!id) return;
    dnd.end();
    if (row.dataset["dragKind"] === "folder") {
      const item = folders.find((f) => f.id === id);
      if (item) setMenu({ x, y, heading: item.name, items: folderMenu(id) });
    } else {
      const item = store.board.tasks[id];
      if (item) setMenu({ x, y, heading: item.title, items: noteMenu(item) });
    }
  });
  const drag = dnd.drag;
  const dragClass = (kind: "note" | "folder", id: string) =>
    `${dnd.dragging?.kind === kind && dnd.dragging.ids.includes(id) ? "is-dragging" : ""} ${dnd.target?.kind === kind && dnd.target.id === id ? "is-drop-target " + (dnd.target.after ? "drop-after" : "drop-before") : ""}`;
  const folderWidth = store.config.folderWidth ?? 220,
    notesWidth = store.config.notesWidth ?? 310;
  const folders = (store.board.folders ?? []).filter((f) => !f.deleted);
  const folderName =
    folder === "all"
      ? "All notes"
      : folder === "unfiled"
        ? "Unfiled"
        : (folders.find((f) => f.id === folder)?.name ?? "All notes");
  const visible = useMemo(() => {
    const ids = new Map(tasks.map((t) => [t.id, t]));
    const result = notebookOrder(store.board).flatMap((id) => {
      const t = ids.get(id);
      return t && (folder === "all" || (folder === "unfiled" ? !t.folderId : t.folderId === folder))
        ? [t]
        : [];
    });
    if (sort === "due")
      result.sort((a, b) => (a.due || "9999-12-31").localeCompare(b.due || "9999-12-31"));
    if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "created") result.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    if (sort === "edited") result.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    if (sort === "oldest") result.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
    return result;
  }, [store.board, tasks, folder, sort]);
  useEffect(
    () => setMulti((ids) => ids.filter((id) => visible.some((t) => t.id === id))),
    [visible],
  );
  useReorderMotion(
    root,
    visible.map((t) => t.id).join(",") +
      "|" +
      folders.map((f) => f.id).join(",") +
      "|" +
      sidebar +
      "|" +
      listHidden,
  );
  const task = selected ? store.board.tasks[selected] : null;
  useEffect(() => {
    if (selected && (!task || task.deleted || !visible.some((t) => t.id === selected))) {
      setSelected(null);
      setPage("list");
    }
  }, [task, selected, visible, setSelected]);
  useEffect(() => {
    if (folder !== "all" && folder !== "unfiled" && !folders.some((f) => f.id === folder))
      setFolder("all");
  }, [folders, folder, setFolder]);
  useEffect(() => {
    const done = () => {
        setSaved(true);
        setSaveHint(null);
      },
      fail = (event: Event) => {
        const issue = (event as CustomEvent<AndroidSaveIssue>).detail;
        if (isAndroidApp() && issue?.kind === "recovery") {
          setSaved(true);
          setSaveHint("Saved in app storage · check notes folder");
        } else {
          setSaved(false);
          setSaveHint(null);
        }
      };
    window.addEventListener("vellum:storage-saved", done);
    window.addEventListener("vellum:storage-error", fail);
    return () => {
      window.removeEventListener("vellum:storage-saved", done);
      window.removeEventListener("vellum:storage-error", fail);
    };
  }, []);
  function choose(id: string) {
    setSelected(id);
    setPage("editor");
  }
  useEffect(() => {
    const show = (event: Event) => choose((event as CustomEvent<string>).detail);
    window.addEventListener("vellum:show-note", show);
    return () => window.removeEventListener("vellum:show-note", show);
  });
  function change(updates: Partial<Task>) {
    if (task) {
      setSaved(false);
      store.editTask(task.id, updates);
    }
  }
  function newNote() {
    const id = store.createTask({
      title: "Untitled note",
      blocks: [{ id: crypto.randomUUID(), type: "text", text: "" }],
      priority: "medium",
      due: "",
      tags: [],
      status: "todo",
      folderId: folders.some((f) => f.id === folder) ? folder : null,
    });
    setSelected(id);
    setEditing(true);
    setPage("editor");
  }
  function remove(id: string) {
    store.deleteTask(id);
    toast("Note moved to Trash", {
      action: { label: "Undo", onClick: () => store.restoreTasks([id]) },
    });
    if (selected === id) {
      setSelected(null);
      setPage("list");
    }
  }
  function reorder(id: string, delta: number, kind: "note" | "folder") {
    const ids = kind === "note" ? visible.map((t) => t.id) : folders.map((f) => f.id),
      index = ids.indexOf(id),
      target = ids[index + delta];
    if (target) {
      if (kind === "note") store.reorderNote(id, target);
      else store.reorderFolder(id, target);
    }
  }
  function noteMenu(t: Task): MenuItem[] {
    return [
      {
        key: "read",
        label: "Read note",
        icon: <BookOpen size={15} />,
        onSelect: () => {
          choose(t.id);
          setEditing(false);
        },
      },
      {
        key: "expand",
        label: "Expand note",
        icon: <Maximize2 size={15} />,
        onSelect: () => onExpand(t),
      },
      {
        key: "edit",
        label: "Edit note",
        icon: <Pencil size={15} />,
        onSelect: () => {
          choose(t.id);
          setEditing(true);
        },
      },
      {
        key: "move",
        label: "Move to folder…",
        icon: <FolderInput size={15} />,
        onSelect: () => setDialog({ kind: "move", id: t.id }),
      },
      {
        key: "up",
        label: "Move up",
        icon: <ArrowUp size={15} />,
        disabled: visible[0]?.id === t.id,
        onSelect: () => reorder(t.id, -1, "note"),
      },
      {
        key: "down",
        label: "Move down",
        icon: <ArrowDown size={15} />,
        disabled: visible.at(-1)?.id === t.id,
        onSelect: () => reorder(t.id, 1, "note"),
      },
      {
        key: "duplicate",
        label: "Duplicate note",
        icon: <Copy size={15} />,
        onSelect: () => {
          const id = store.createTask({
            ...structuredClone(t),
            title: t.title + " (copy)",
            pos: { x: 120, y: 120 },
          });
          choose(id);
        },
      },
      { key: "details", label: "Open note editor…", onSelect: () => onMetadata(t) },
      {
        key: "delete",
        label: "Move to Trash",
        icon: <Trash2 size={15} />,
        danger: true,
        onSelect: () => remove(t.id),
      },
    ];
  }
  function showMenu(e: React.MouseEvent, heading: string, items: MenuItem[]) {
    e.preventDefault();
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (hasNativeUI()) dnd.end();
    setMenu({ x: e.clientX || rect.left, y: e.clientY || rect.bottom, heading, items });
  }
  function folderMenu(id: string): MenuItem[] {
    return [
      {
        key: "rename",
        label: "Rename folder",
        icon: <Pencil size={15} />,
        onSelect: () => {
          setName(folders.find((f) => f.id === id)?.name ?? "");
          setDialog({ kind: "rename", id });
        },
      },
      {
        key: "up",
        label: "Move folder up",
        icon: <ArrowUp size={15} />,
        disabled: folders[0]?.id === id,
        onSelect: () => reorder(id, -1, "folder"),
      },
      {
        key: "down",
        label: "Move folder down",
        icon: <ArrowDown size={15} />,
        disabled: folders.at(-1)?.id === id,
        onSelect: () => reorder(id, 1, "folder"),
      },
      {
        key: "delete",
        label: "Delete folder…",
        icon: <Trash2 size={15} />,
        danger: true,
        onSelect: () => setDialog({ kind: "delete", id }),
      },
    ];
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document.querySelector(
          '[role="listbox"],[role="menu"],[data-keyboard-menu],[data-shortcut-recording]',
        )
      )
        return;
      if (
        !store.config.shortcutsEnabled ||
        e.repeat ||
        document.querySelector('[role="dialog"], [data-shortcut-recording]') ||
        menu
      )
        return;
      const typing = (e.target as HTMLElement)?.closest(
        'input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable="true"]',
      );
      const mod = e.ctrlKey || e.metaKey;
      if (typing && !e.ctrlKey && !e.metaKey && !e.altKey) return;
      const combo = comboFromEvent(e);
      const handlers: Record<string, () => void> = {
        notebookSearch: () => {
          setPage("list");
          document.getElementById("board-search")?.focus();
        },
        newNote: newNote,
        newFolder: () => {
          setName("");
          setDialog({ kind: "create" });
        },
        toggleEdit: () => {
          if (task) {
            setEditing((v) => !v);
            setPage("editor");
          }
        },
        readNote: () => {
          setEditing(false);
        },
        toggleSidebar: () => setSidebar((v) => !v),
        moveNote: () => {
          if (task) setDialog({ kind: "move", id: task.id });
        },
        rawNote: () => setSource((v) => !v),
        expandNote: () => {
          if (task) onExpand(task);
        },
      };
      const entry = Object.entries(store.config.shortcuts).find(
        ([, value]) => value === combo || value.replace(/^Ctrl\+/, "Cmd+") === combo,
      );
      if (entry && handlers[entry[0]]) {
        e.preventDefault();
        handlers[entry[0]]!();
        return;
      }
      if (typing) return;
      if (e.altKey && selected && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        reorder(selected, e.key === "ArrowUp" ? -1 : 1, "note");
        return;
      }
      if (mod && !e.altKey && !e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        const index = visible.findIndex((t) => t.id === selected),
          next =
            visible[
              Math.max(0, Math.min(visible.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)))
            ];
        if (next) {
          e.preventDefault();
          choose(next.id);
        }
        return;
      }
      if ((e.target as HTMLElement)?.closest('button,a,[role="combobox"]')) return;
      if (e.key === "Delete" && multi.length) {
        e.preventDefault();
        store.deleteNotes(multi);
        setMulti([]);
        return;
      }
      if (e.key === "Delete" && selected && !(e.target as HTMLElement)?.closest(".nb-sidebar")) {
        e.preventDefault();
        remove(selected);
      }
      if (e.key === "Escape") {
        setMulti([]);
        setPage("list");
        setEditing(false);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    const handle = () => newNote();
    window.addEventListener("vellum:new-note", handle);
    return () => window.removeEventListener("vellum:new-note", handle);
  });
  const count = (id: string) =>
    Object.values(store.board.tasks).filter(
      (t) => !t.deleted && (id === "all" || (id === "unfiled" ? !t.folderId : t.folderId === id)),
    ).length;
  function folderRow(id: string, label: string) {
    return (
      <button
        className={`nb-folder ${folder === id ? "is-active" : ""} ${dragClass("folder", id)}`}
        data-drag-kind="folder"
        data-drag-id={id}
        onClick={() => {
          setFolder(id);
          setPage("list");
        }}
        onDragOver={dnd.over}
        onDrop={dnd.drop}
      >
        <FolderIcon size={17} />
        <span>{label}</span>
        <small>{count(id)}</small>
      </button>
    );
  }
  const renderProperties = () =>
    task ? (
      <aside className="nb-inline-properties" aria-label="Note properties">
        <label>
          <span>Status</span>
          <Dropdown
            label="Note status"
            value={task.status}
            options={COLUMNS.map((c) => ({ value: c.key, label: c.label }))}
            onChange={(status) => change({ status: status as ColumnKey })}
          />
        </label>
        <label>
          <span>Priority</span>
          <Dropdown
            label="Note priority"
            value={task.priority}
            options={["low", "medium", "high"].map((value) => ({
              value,
              label: value[0]!.toUpperCase() + value.slice(1),
              badgeClassName: priorityBadgeClass(value),
            }))}
            onChange={(priority) => change({ priority: priority as Priority })}
          />
        </label>
        <label>
          <span>Due date</span>
          <input
            aria-label="Note due date"
            type="date"
            className="field"
            value={task.due}
            onChange={(e) => change({ due: e.target.value })}
          />
        </label>
        <div className="nb-inline-tags">
          <span>Tags</span>
          <TagPicker
            tags={task.tags}
            allTags={store.config.allTags}
            onChange={(tags) => change({ tags })}
            onAddTag={store.addTag}
          />
        </div>
      </aside>
    ) : null;
  return (
    <section
      ref={notebookRef}
      className={`notebook ${sidebar ? "" : "nb-sidebar-hidden"} ${listHidden && task && !task.deleted ? "nb-list-hidden" : ""}`}
      style={
        {
          "--folder-width": folderWidth + "px",
          "--notes-width": notesWidth + "px",
        } as React.CSSProperties
      }
      data-page={listHidden && task && !task.deleted ? "editor" : page}
      data-selecting={isAndroidApp() && (androidSelecting || multi.length > 0) ? "true" : undefined}
      aria-label="Notes workspace"
    >
      <aside className="nb-sidebar" aria-label="Folders">
        <div className="nb-pane-heading">
          <span>YOUR LIBRARY</span>
          <button
            className="icon-button"
            title="New folder (Alt+F)"
            aria-label="New folder"
            onClick={() => {
              setName("");
              setDialog({ kind: "create" });
            }}
          >
            <FolderPlus size={17} />
          </button>
        </div>
        {folderRow("all", "All notes")}
        {folderRow("unfiled", "Unfiled")}
        <div className="nb-section-label">
          FOLDERS <span>{folders.length}</span>
        </div>
        <div className="nb-folder-list">
          {folders.map((f) => (
            <div
              key={f.id}
              className={`nb-folder-row ${dragClass("folder", f.id)}`}
              data-drag-kind="folder"
              data-drag-id={f.id}
              draggable={!isAndroidApp()}
              onDragStart={(e) => dnd.start(e, "folder", f.id, [f.id], f.name)}
              onDragEnd={dnd.end}
              onDragOver={dnd.over}
              onDrop={dnd.drop}
              onContextMenu={(e) => showMenu(e, f.name, folderMenu(f.id))}
            >
              {folderRow(f.id, f.name)}
              <button
                className="nb-drag-handle folder-drag-handle"
                aria-label={`Drag folder ${f.name}`}
                title="Drag folder to reorder"
                draggable={false}
                onPointerDown={(e) => dnd.beginPointer(e, "folder", f.id, [f.id], f.name)}
              >
                <GripVertical size={14} />
              </button>
              <button
                className="nb-folder-more"
                aria-label={`Actions for folder ${f.name}`}
                onClick={(e) => showMenu(e, f.name, folderMenu(f.id))}
              >
                <MoreHorizontal size={17} />
              </button>
            </div>
          ))}
        </div>
        {!folders.length && (
          <p className="nb-sidebar-hint">
            A place for every thought.
            <br />
            Make your first folder.
          </p>
        )}
        <div className="nb-sidebar-bottom">
          <button onClick={onTrash}>
            <Trash2 size={16} /> Trash{" "}
            <small>
              {Object.values(store.board.tasks).filter((t) => t.deleted).length +
                (store.board.folders ?? []).filter((f) => f.deleted).length}
            </small>
          </button>
          <div>
            <span className="nb-local-dot" /> Local-first. Yours by design.
          </div>
        </div>
        <PaneResizeHandle
          kind="folders"
          value={folderWidth}
          other={notesWidth}
          onCommit={(folderWidth) => store.setPreferences({ folderWidth })}
        />
      </aside>
      <section className="nb-list" aria-label="Notes list">
        <button
          className="nb-top-folders"
          aria-expanded={sidebar}
          onClick={() => setSidebar((v) => !v)}
        >
          <PanelLeft size={15} />
          {sidebar ? "Hide folders" : "Show folders"}
        </button>
        <header className="nb-list-heading">
          <button className="nb-mobile-back" onClick={() => setPage("folders")}>
            <PanelLeft size={18} />
            Folders
          </button>
          <div>
            <span className="nb-eyebrow">A LITTLE ROOM FOR IDEAS</span>
            <h1>{folderName}</h1>
          </div>
          <button
            className="nb-add"
            aria-label="Create note"
            title={isAndroidApp() ? "New note" : "New note (Ctrl/Cmd+Shift+N)"}
            onClick={newNote}
          >
            <Plus size={20} />
          </button>
        </header>
        <div className="nb-list-caption">
          <span>
            {visible.length} {visible.length === 1 ? "note" : "notes"}
          </span>
          {isAndroidApp() && !!visible.length && (
            <button
              className="android-select-notes"
              aria-pressed={androidSelecting || multi.length > 0}
              onClick={() => {
                setAndroidSelecting(!(androidSelecting || multi.length > 0));
                setMulti([]);
              }}
            >
              {androidSelecting || multi.length > 0 ? "Done" : "Select notes"}
            </button>
          )}
          <div className="nb-sort">
            <Dropdown
              compact
              label="Sort notes"
              value={sort}
              options={[
                { value: "manual", label: "Manual order" },
                { value: "created", label: "Created · newest" },
                { value: "edited", label: "Last edited" },
                { value: "oldest", label: "Created · oldest" },
                { value: "title", label: "Title A–Z" },
                { value: "due", label: "Due date · soonest" },
              ]}
              onChange={(noteSort) => store.setPreferences({ noteSort })}
            />
          </div>
        </div>
        <div
          className="nb-bulk"
          hidden={isAndroidApp() && !androidSelecting && !multi.length}
          data-empty={visible.length === 0}
        >
          <button
            aria-label={multi.length ? "Deselect all" : "Select all"}
            title={multi.length ? "Deselect all" : "Select all"}
            onClick={() => setMulti(multi.length ? [] : visible.map((t) => t.id))}
          >
            {multi.length ? "Deselect all" : "Select all"}
          </button>
          {multi.length > 0 && (
            <>
              <button
                aria-label="Delete selected notes"
                title="Delete selected notes"
                className="nb-delete-selection"
                onClick={() => {
                  store.deleteNotes(multi);
                  setMulti([]);
                }}
              >
                <Trash2 size={15} />
              </button>
              <strong>{multi.length} selected</strong>
              <Dropdown
                compact
                label="Move selected notes"
                value=""
                options={[
                  { value: "unfiled", label: "Unfiled" },
                  ...folders.map((f) => ({ value: f.id, label: f.name })),
                ]}
                placeholder="Move to…"
                onChange={(id) => {
                  store.moveNotes(multi, id === "unfiled" ? null : id);
                  setMulti([]);
                }}
              />
              <ExportNotes tasks={multi.map((id) => store.board.tasks[id]!).filter(Boolean)} />
            </>
          )}
        </div>
        <div className="nb-note-list">
          {visible.map((t) => (
            <article
              key={t.id}
              className={`nb-note ${selected === t.id ? "is-selected" : ""} ${multi.includes(t.id) ? "is-multi-selected" : ""} ${dragClass("note", t.id)}`}
              data-drag-kind="note"
              data-drag-id={t.id}
              draggable={!isAndroidApp()}
              onDragStart={(e) =>
                dnd.start(e, "note", t.id, multi.includes(t.id) ? multi : [t.id], t.title)
              }
              onDragEnd={dnd.end}
              onDragOver={dnd.over}
              onDrop={dnd.drop}
              onContextMenu={(e) =>
                showMenu(
                  e,
                  multi.includes(t.id) && multi.length > 1
                    ? `${multi.length} notes selected`
                    : t.title,
                  multi.includes(t.id) && multi.length > 1
                    ? [
                        {
                          key: "delete-many",
                          label: "Delete selected notes",
                          danger: true,
                          onSelect: () => {
                            store.deleteNotes(multi);
                            setMulti([]);
                          },
                        },
                      ]
                    : noteMenu(t),
                )
              }
            >
              <button
                className="nb-note-open"
                aria-current={selected === t.id ? "true" : undefined}
                onClick={(e) => {
                  if (e.shiftKey) {
                    const a = visible.findIndex((x) => x.id === anchor.current),
                      b = visible.findIndex((x) => x.id === t.id);
                    setMulti(
                      visible
                        .slice(Math.min(a < 0 ? b : a, b), Math.max(a, b) + 1)
                        .map((x) => x.id),
                    );
                  } else if (e.ctrlKey || e.metaKey) {
                    setMulti((ids) =>
                      ids.includes(t.id) ? ids.filter((id) => id !== t.id) : [...ids, t.id],
                    );
                    anchor.current = t.id;
                  } else {
                    anchor.current = t.id;
                    setMulti([]);
                    choose(t.id);
                  }
                }}
              >
                <div className="nb-note-title">
                  <FileText size={15} />
                  <strong>{t.title}</strong>
                </div>
                <p>
                  {stripMarkdown(
                    t.blocks
                      .filter((b) => b.type === "text" || b.type === "heading")
                      .map((b) => b.text)
                      .join(" "),
                  ).slice(0, 140) || "A fresh page. Start something."}
                </p>
                <div className="nb-note-meta">
                  <span>
                    {t.updatedAt
                      ? new Date(t.updatedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })
                      : "Note"}
                  </span>
                  <span>{folders.find((f) => f.id === t.folderId)?.name ?? "Unfiled"}</span>
                  <span
                    className={`nb-priority-badge ${priorityBadgeClass(t.priority)}`}
                    data-priority={t.priority}
                    aria-label={`${t.priority} priority`}
                  >
                    {t.priority}
                  </span>
                  {editing && t.due && <span className="nb-due">Due {t.due}</span>}
                </div>
              </button>
              <label className={isAndroidApp() ? "android-note-select-target" : undefined}>
                {" "}
                <input
                  type="checkbox"
                  className="nb-note-check"
                  aria-label={`Select note ${t.title}`}
                  checked={multi.includes(t.id)}
                  onChange={() => {
                    anchor.current = t.id;
                    setMulti((ids) =>
                      ids.includes(t.id) ? ids.filter((id) => id !== t.id) : [...ids, t.id],
                    );
                  }}
                />
              </label>
              {
                <button
                  className="nb-drag-handle note-drag-handle"
                  aria-label={`Drag note ${t.title}`}
                  title="Drag note to reorder or move to a folder"
                  draggable={false}
                  onPointerDown={(e) =>
                    dnd.beginPointer(
                      e,
                      "note",
                      t.id,
                      multi.includes(t.id) ? multi : [t.id],
                      t.title,
                    )
                  }
                >
                  <GripVertical size={14} />
                </button>
              }
              <div className="nb-note-actions">
                <button
                  title="Note actions"
                  aria-label={`Actions for note ${t.title}`}
                  onClick={(e) => showMenu(e, t.title, noteMenu(t))}
                >
                  <MoreHorizontal size={17} />
                </button>
                {!isAndroidApp() && (
                  <button
                    title="Move to Trash"
                    aria-label={`Delete note ${t.title}`}
                    onClick={() => remove(t.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
        {!visible.length && (
          <div className="nb-list-empty">
            <FileText size={30} />
            <h2>{search ? "No matching notes" : "Your next idea starts here."}</h2>
            <p>{search ? "Try another search." : "Create a note or drag one into this folder."}</p>
            <button className="btn-primary" onClick={newNote}>
              <Plus size={15} /> New note
            </button>
          </div>
        )}
        <footer className="nb-list-footer">
          <button onClick={() => store.setLayout("canvas")}>
            <LayoutGrid size={15} /> Canvas view
          </button>
        </footer>
        <PaneResizeHandle
          kind="notes"
          value={notesWidth}
          other={sidebar ? folderWidth : 0}
          onCommit={(notesWidth) => store.setPreferences({ notesWidth })}
        />
      </section>
      <section className="nb-editor" aria-label="Note reader and editor">
        {task && !task.deleted ? (
          <>
            <header className="nb-editor-toolbar">
              <button
                className="nb-mobile-back"
                onClick={() => {
                  setListHidden(false);
                  setPage("list");
                }}
              >
                <ArrowLeft size={17} />
                Notes
              </button>
              <button
                className="nb-pane-toggle btn-ghost"
                aria-label={listHidden ? "Show notes list" : "Hide notes list"}
                title={listHidden ? "Show notes list" : "Hide notes list"}
                onClick={() => {
                  if (listHidden) {
                    setListHidden(false);
                    setPage("list");
                  } else {
                    setListHidden(true);
                    setSidebar(false);
                  }
                }}
              >
                <PanelLeft size={15} />
                <span>{listHidden ? "Show notes list" : "Hide notes list"}</span>
              </button>
              <span className="nb-breadcrumb">
                <FolderIcon size={14} />
                {folders.find((f) => f.id === task.folderId)?.name ?? "Unfiled"}
                <ChevronRight size={12} />
                <span>{task.title}</span>
              </span>
              <div className="nb-editor-tools">
                {!isDemo() && (
                  <button
                    aria-label="Open AI Mode"
                    title="AI Mode"
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("vellum:open-ai", { detail: task.id }))
                    }
                  >
                    <Sparkles size={16} />
                  </button>
                )}
                <button
                  aria-label="Expand note"
                  title={isAndroidApp() ? "Expand note" : "Expand note (Alt+Enter)"}
                  onClick={() => onExpand(task)}
                >
                  <Maximize2 size={16} />
                </button>
                <button
                  aria-label="Open note editor"
                  title="Open note editor"
                  onClick={() => onMetadata(task)}
                >
                  <SquarePen size={16} />
                </button>
                <button
                  aria-label="Selected note actions"
                  onClick={(e) => showMenu(e, task.title, noteMenu(task))}
                >
                  <MoreHorizontal size={19} />
                </button>
              </div>
            </header>
            <div className="nb-modebar">
              <div className="nb-segments" aria-label="Note mode">
                <button aria-pressed={!editing} onClick={() => setEditing(false)}>
                  <BookOpen size={14} />
                  Read
                </button>
                <button aria-pressed={editing} onClick={() => setEditing(true)}>
                  <Pencil size={14} />
                  Edit
                </button>
              </div>
              <div
                className="nb-display-settings"
                data-open={displayOptions}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setDisplayOptions(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setDisplayOptions(false);
                    e.currentTarget.querySelector<HTMLButtonElement>(".nb-display-toggle")?.focus();
                  }
                }}
              >
                <button
                  type="button"
                  className="nb-display-toggle btn-ghost"
                  aria-label="View options"
                  aria-expanded={displayOptions}
                  onClick={() => setDisplayOptions(!displayOptions)}
                >
                  <SlidersHorizontal size={16} /> View
                </button>
                <div className="nb-display-panel">
                  <NoteZoom zoom={zoom} />
                  <div className="nb-segments" aria-label="Content display">
                    <button aria-pressed={!source} onClick={() => setSource(false)}>
                      Formatted
                    </button>
                    <button aria-pressed={source} onClick={() => setSource(true)}>
                      <Code2 size={14} />
                      Raw
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="nb-document-scroll"
              {...zoom.gestureProps}
              ref={root}
              tabIndex={0}
              aria-label="Note content"
            >
              <article
                className={`nb-document task-print-sheet ${editing ? "is-editing" : ""}`}
                ref={zoom.surfaceRef}
                style={zoom.style}
                key={task.id}
              >
                {editing ? (
                  <input
                    className="nb-title-input"
                    aria-label="Note title"
                    value={task.title}
                    onBlur={() => {
                      if (!task.title.trim()) change({ title: "Untitled note" });
                    }}
                    onChange={(e) => change({ title: e.target.value })}
                    placeholder="Untitled note"
                  />
                ) : (
                  <h2>{task.title || "Untitled note"}</h2>
                )}
                {!editing && (
                  <div className="nb-document-meta">
                    <span>
                      {task.status === "done"
                        ? "Completed"
                        : task.status === "inprogress"
                          ? "In progress"
                          : "To do"}
                    </span>
                    <span
                      className={`nb-priority-badge ${priorityBadgeClass(task.priority)}`}
                      data-priority={task.priority}
                    >
                      {task.priority} priority
                    </span>
                    {task.tags.map((tag) => (
                      <span key={tag.name} style={{ color: tag.textColor, background: tag.color }}>
                        {tag.name}
                      </span>
                    ))}
                  </div>
                )}
                {editing && (
                  <>
                    {isAndroidApp() ? (
                      <details
                        className="android-inline-details"
                        open={androidDetails}
                        onToggle={(e) => setAndroidDetails(e.currentTarget.open)}
                      >
                        <summary>
                          Note details
                          <span>
                            {task.status === "inprogress"
                              ? "In progress"
                              : task.status === "done"
                                ? "Done"
                                : "To do"}{" "}
                            ·{" "}
                            <span
                              className={`nb-priority-badge ${priorityBadgeClass(task.priority)}`}
                              data-priority={task.priority}
                            >
                              {task.priority}
                            </span>
                          </span>
                        </summary>
                        {renderProperties()}
                      </details>
                    ) : (
                      renderProperties()
                    )}
                  </>
                )}
                <div className="nb-content">
                  {editing ? (
                    <>
                      {source ? (
                        <RawNote task={task} onChange={(blocks) => change({ blocks })} />
                      ) : (
                        <BlockStackEditor
                          slashFirst
                          blocks={task.blocks}
                          onChange={(blocks) => change({ blocks })}
                        />
                      )}
                    </>
                  ) : source ? (
                    <div className="nb-source-read">
                      {task.blocks.map((b) => (
                        <pre key={b.id}>
                          <code>
                            {b.type === "text" || b.type === "heading"
                              ? b.text
                              : b.type === "code"
                                ? b.code
                                : JSON.stringify(b, null, 2)}
                          </code>
                        </pre>
                      ))}
                    </div>
                  ) : (
                    <BlockStackView
                      blocks={task.blocks}
                      onChange={(blocks) => change({ blocks })}
                    />
                  )}
                </div>
              </article>
            </div>
            <footer className="nb-editor-footer">
              <span>
                <i className={saved ? "" : "is-pending"} />
                {saveHint ?? (saved ? "Saved on this device" : "Saving / check storage")}
              </span>
              <span>
                {task.blocks.length} blocks ·{" "}
                {task.blocks.reduce(
                  (n, b) =>
                    n +
                    (b.type === "text" || b.type === "heading"
                      ? b.text.length
                      : b.type === "code"
                        ? b.code.length
                        : 0),
                  0,
                )}{" "}
                characters
              </span>
              <ExportNotes tasks={[task]} />
              <TaskFind rootRef={root} />
            </footer>
          </>
        ) : (
          <>
            <header className="nb-editor-toolbar nb-empty-toolbar">
              {
                <button
                  className="btn-ghost nb-pane-toggle"
                  aria-label="Show notes list"
                  onClick={() => {
                    setListHidden(false);
                    setPage("list");
                  }}
                >
                  <PanelLeft size={15} />
                  Show notes list
                </button>
              }
            </header>
            <div className="nb-editor-empty">
              <div className="nb-empty-art">
                <BookOpen size={44} />
                <i />
                <i />
              </div>
              <span className="nb-eyebrow">{quote[0]}</span>
              <h2>
                {quote[1]}
                <br />
                <em>{quote[2]}</em>
              </h2>
              <p>
                {quote[3]}
                <br />
                {quote[4]}
              </p>
              <button className="btn-primary" onClick={newNote}>
                <Plus size={16} /> Create a note
              </button>
              {!isAndroidApp() && <small>Ctrl / Cmd + Shift + N</small>}
            </div>
          </>
        )}
      </section>
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {dnd.dragging?.kind === "note" &&
        createPortal(
          <div className="folder-drop-tray" role="region" aria-label="Move notes to folder">
            <strong>Move to folder</strong>
            {[{ id: "unfiled", name: "Unfiled" }, ...folders].map((f) => (
              <button
                key={f.id}
                data-drag-kind="folder"
                data-drag-id={f.id}
                className={dragClass("folder", f.id)}
                onDragOver={dnd.over}
                onDrop={dnd.drop}
              >
                <FolderInput size={16} />
                {f.name}
              </button>
            ))}
          </div>,
          document.body,
        )}
      {dnd.ghost &&
        createPortal(
          <div className="notebook-drag-ghost" style={{ left: dnd.ghost.x, top: dnd.ghost.y }}>
            <GripVertical size={16} />
            {(dnd.dragging?.ids.length ?? 0) > 1
              ? `${dnd.dragging?.ids.length} notes`
              : dnd.dragging?.label}
          </div>,
          document.body,
        )}
      {dialog && (
        <Modal
          title={
            dialog.kind === "create"
              ? "New folder"
              : dialog.kind === "rename"
                ? "Rename folder"
                : dialog.kind === "delete"
                  ? "Delete folder?"
                  : "Move note to folder"
          }
          onClose={() => setDialog(null)}
          baseWidth={420}
          resizable={false}
          footer={
            dialog.kind === "move" ? undefined : (
              <>
                <button className="btn-ghost" onClick={() => setDialog(null)}>
                  Cancel
                </button>
                <button
                  className="btn-primary"
                  disabled={dialog.kind !== "delete" && !name.trim()}
                  onClick={() => {
                    if (dialog.kind === "create") {
                      const id = store.addFolder(name);
                      setFolder(id);
                      setPage("list");
                    }
                    if (dialog.kind === "rename") store.renameFolder(dialog.id!, name);
                    if (dialog.kind === "delete") {
                      const id = dialog.id!;
                      store.removeFolder(id);
                      toast("Folder moved to Trash. Notes kept in Unfiled.", {
                        action: { label: "Undo", onClick: () => store.restoreFolder(id) },
                      });
                    }
                    setDialog(null);
                  }}
                >
                  {dialog.kind === "delete" ? "Delete folder" : "Save folder"}
                </button>
              </>
            )
          }
        >
          {dialog.kind === "move" ? (
            <div className="nb-move-options">
              {[{ id: "", name: "Unfiled" }, ...folders].map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    store.moveToFolder(dialog.id!, f.id || null);
                    setDialog(null);
                    setSelected(null);
                    setPage("list");
                    toast.success("Note moved");
                  }}
                >
                  <FolderInput size={16} />
                  {f.name}
                </button>
              ))}
            </div>
          ) : dialog.kind === "delete" ? (
            <p>
              This folder will move to Trash. Its notes will be kept in <strong>Unfiled</strong>,
              not deleted. You can restore the folder from Trash.
            </p>
          ) : (
            <label className="flex flex-col gap-2">
              Folder name
              <input
                className="field"
                aria-label="Folder name"
                autoFocus
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    dialog.kind === "create" &&
                    e.key === "Enter" &&
                    !e.nativeEvent.isComposing &&
                    name.trim()
                  ) {
                    e.preventDefault();
                    const id = store.addFolder(name);
                    setFolder(id);
                    setDialog(null);
                    setPage("list");
                  }
                }}
              />
            </label>
          )}
        </Modal>
      )}
    </section>
  );
}
export function RawNote({
  task,
  onChange,
}: {
  task: Task;
  onChange: (blocks: Task["blocks"]) => void;
}) {
  return (
    <div className="nb-raw-editor">
      <p>
        Raw text and code are editable below. Use Formatted to edit images, tables, charts and
        graphs without losing their structure.
      </p>
      {!task.blocks.length && (
        <textarea
          aria-label="Raw text"
          rows={8}
          placeholder="Start writing…"
          onChange={(e) =>
            onChange([{ id: crypto.randomUUID(), type: "text", text: e.target.value }])
          }
        />
      )}
      {task.blocks.map((b) => (
        <div key={b.id}>
          <label>{b.type}</label>
          {b.type === "text" || b.type === "heading" || b.type === "code" ? (
            <textarea
              aria-label={`Raw ${b.type}`}
              rows={b.type === "heading" ? 2 : 8}
              value={b.type === "code" ? b.code : b.text}
              onChange={(e) =>
                onChange(
                  task.blocks.map((x) =>
                    x.id !== b.id
                      ? x
                      : x.type === "code"
                        ? { ...x, code: e.target.value }
                        : x.type === "text" || x.type === "heading"
                          ? { ...x, text: e.target.value }
                          : x,
                  ),
                )
              }
            />
          ) : (
            <pre>{JSON.stringify(b, null, 2)}</pre>
          )}
        </div>
      ))}
    </div>
  );
}
