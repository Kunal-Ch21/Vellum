/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { hasNativeUI, isDesktopApp } from "@/lib/native-ui";
import { isAndroidApp, type AndroidSaveIssue } from "@/lib/android-storage";
import { useCanvasHoldMenu } from "@/hooks/useCanvasHoldMenu";
import { useTwoFingerMenu } from "@/hooks/useTwoFingerMenu";
import { CanvasBoxSelection } from "./CanvasBoxSelection";
import { originalFile } from "@/lib/workspace-folder";
import {
  BASE_EXTENT,
  extentFor,
  treeLayout,
  centeredLayout,
  radialLayout,
  connectionPairs,
  type CanvasExtent,
} from "@/lib/canvas-layout";
import { Undo2, Redo2, GitBranch, ArrowRight } from "lucide-react";
import { NoteLinksContext } from "@/components/blocks/NoteTextField";
import { Dropdown as ChoiceDropdown } from "@/components/common/Dropdown";
import { ExportNotes } from "./ExportNotes";
import { Notebook } from "./Notebook";
import { DesktopTitleBar } from "./DesktopTitleBar";
import { isDemo } from "@/lib/demo-board";
import { DemoNoteEditor } from "./DemoNoteEditor";
import { storage } from "@/lib/storage";
import { FormattingMenu } from "./FormattingMenu";
import { UpdateCenter } from "./UpdateCenter";
import { WorkspacePrompt } from "./WorkspaceSettings";
import { useDeferredValue, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  PanOnScrollMode,
  ConnectionMode,
  SelectionMode,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type Edge,
  type NodeChange,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Circle,
  CircleDot,
  CheckCircle2,
  Crosshair,
  Filter,
  LocateFixed,
  Maximize2,
  Palette,
  Pencil,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { TopBar } from "./TopBar";
import { ContextMenu, type MenuItem } from "./ContextMenu";
import { TaskModal } from "./TaskModal";
import { TagEditModal } from "./TagEditModal";
import { SettingsModal } from "./SettingsModal";
import { TrashModal } from "./TrashModal";
import { HelpModal } from "./HelpModal";
import { TaskViewModal } from "./TaskViewModal";
import { ImportErrorModal } from "./ImportErrorModal";
import { TaskNodeCard, type TaskFlowNode, type TaskNodeCallbacks } from "./TaskNodeCard";
import { AiPanel } from "@/components/ai/AiPanel";
import { placedAt, positionsFor } from "@/lib/ai/canvas";
import type { Changes as AiChanges } from "@/lib/ai/protocol";
import { useBoardStore } from "@/hooks/useBoardStore";
import { useIsMobile } from "@/hooks/useIsMobile";
import { BUILTIN_THEMES, COLUMNS, type ColumnKey, type Tag, type Task } from "@/types/board";
import {
  NODE_WIDTH_DEFAULT,
  canvasCardSize,
  NODE_WIDTH_MAX,
  NODE_WIDTH_MIN,
  taskMatches,
} from "@/lib/board-helpers";
import type { ImportIssue } from "@/lib/import-validate";
import { comboFromEvent } from "@/lib/shortcuts";

type ModalState =
  | { kind: "task"; task: Task | null; status: ColumnKey; at?: { x: number; y: number } }
  | { kind: "view"; task: Task }
  | { kind: "tag"; tag: Tag }
  | { kind: "settings" }
  | { kind: "trash" }
  | { kind: "help" }
  | { kind: "import"; fileName: string; ok: boolean; issues: ImportIssue[] }
  | null;

type MenuState =
  | { kind: "task"; task: Task; x: number; y: number }
  | { kind: "tag"; task: Task; tag: Tag; x: number; y: number }
  | { kind: "status"; task: Task; x: number; y: number }
  | { kind: "edge"; edgeId: string; x: number; y: number }
  | { kind: "pane"; x: number; y: number; at: { x: number; y: number } }
  | null;

const nodeTypes = { taskNode: TaskNodeCard };

const STATUS_ICONS: Record<ColumnKey, React.ReactNode> = {
  todo: <Circle size={14} />,
  inprogress: <CircleDot size={14} />,
  done: <CheckCircle2 size={14} />,
};

/** Reads a canvas CSS variable as a concrete color, re-reading after theme changes. */
const useThemeColor = (cssVar: string, fallback: string, theme: string) => {
  const [color, setColor] = useState(fallback);
  useEffect(() => {
    const read = () => {
      const value = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
      if (value) setColor(value);
    };
    read();
    // Re-read once the theme cross-fade has finished.
    const timer = window.setTimeout(read, 500);
    return () => window.clearTimeout(timer);
  }, [cssVar, theme]);
  return color;
};

const BoardInner = () => {
  const demo = isDemo();
  const store = useBoardStore();
  useEffect(() => {
    const warn = (event: Event) => {
      const issue = (event as CustomEvent<AndroidSaveIssue>).detail;
      if (isAndroidApp() && issue?.platform === "android") {
        const recovery = issue.kind === "recovery";
        toast[recovery ? "warning" : "error"](
          recovery ? "Save location needs attention" : "Changes could not be saved",
          {
            id: "storage-error",
            duration: Infinity,
            description: recovery
              ? `A device recovery copy is available. Reconnect your notes folder or check storage in Settings. ${issue.reason}`
              : `No save location confirmed these changes. Export a backup before closing. ${issue.reason}`,
          },
        );
      } else
        toast.error("Device storage is full or unavailable", {
          id: "storage-error",
          description: "Your latest changes are only in memory. Export a backup before closing.",
          duration: Infinity,
        });
    };
    const saved = () => {
      if (isAndroidApp()) toast.dismiss("storage-error");
    };
    window.addEventListener("vellum:storage-error", warn);
    window.addEventListener("vellum:storage-saved", saved);
    return () => {
      window.removeEventListener("vellum:storage-error", warn);
      window.removeEventListener("vellum:storage-saved", saved);
    };
  }, []);
  const storeRef = useRef(store);
  storeRef.current = store;
  const [ai, setAi] = useState<{ noteId: string | null } | null>(null);
  useEffect(() => {
    if (demo) return;
    const open = (event: Event) => {
      let noteId = (event as CustomEvent<string | null>).detail ?? null;
      try {
        noteId ??= localStorage.getItem("vellum:selected-note");
      } catch {
        /* The panel asks the user to open a note. */
      }
      setAi({ noteId });
    };
    // The panel follows whichever note is opened next.
    const follow = (event: Event) =>
      setAi((now) => now && { noteId: (event as CustomEvent<string | null>).detail });
    window.addEventListener("vellum:open-ai", open);
    window.addEventListener("vellum:note-selected", follow);
    return () => {
      window.removeEventListener("vellum:open-ai", open);
      window.removeEventListener("vellum:note-selected", follow);
    };
  }, [demo]);
  const isMobile = useIsMobile();
  const notesLayout = !demo && store.config.layout !== "canvas";
  const { screenToFlowPosition, fitView } = useReactFlow();
  const { getNodes, setCenter, getViewport } = useReactFlow();
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--note-text-size",
      (localStorage.getItem("vellum:text-size") ?? "16") + "px",
    );
    document.documentElement.style.setProperty(
      "--reader-width",
      (localStorage.getItem("vellum:reader-width") ?? "1100") + "px",
    );
    document.documentElement.dataset["reduceMotion"] =
      localStorage.getItem("vellum:reduce-motion") ?? "false";
  }, []);
  const [canvasBounds, setCanvasBounds] = useState<CanvasExtent>(BASE_EXTENT);
  useEffect(() => {
    if (store.isLoaded) setCanvasBounds(extentFor(Object.values(storeRef.current.board.tasks)));
  }, [store.isLoaded]);
  const flowRef = useRef<HTMLDivElement>(null);
  const viewTimer = useRef<number | undefined>(undefined);

  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [associated, setAssociated] = useState<unknown>(null);
  const [modal, setModal] = useState<ModalState>(null);
  useEffect(() => {
    if (!store.isLoaded || demo) return;
    const open = () =>
      originalFile("openAssociated")
        .then((payload) => {
          if (payload) setAssociated(payload);
        })
        .catch((e) => toast.error(String(e)));
    void open();
    return window.vellumFiles?.onOpen?.(open);
  }, [store.isLoaded, demo]);
  const [menu, setMenu] = useState<MenuState>(null);
  const [nodes, setNodes] = useState<TaskFlowNode[]>([]);

  const dotColor = useThemeColor("--canvas-dot", "#94a3b8", store.config.theme);
  const edgeColor = useThemeColor("--canvas-edge", "#94a3b8", store.config.theme);

  const handleExport = useCallback(async () => {
    try {
      const fileName = await storeRef.current.exportData();
      toast.success("Backup export ready", {
        description: `${fileName} — keep a copy somewhere safe.`,
      });
    } catch {
      toast.error("Backup export was not completed. Please try again.");
    }
  }, []);

  const deferredSearch = useDeferredValue(search);
  const filters = useMemo(
    () => ({ search: deferredSearch, priority, tags: tagFilter, status: statusFilter }),
    [deferredSearch, priority, tagFilter, statusFilter],
  );
  const hasFilters = !!(search || priority || statusFilter || tagFilter.length);

  const activeFolder = store.config.activeFolder ?? "all";
  useEffect(() => {
    if (
      store.isLoaded &&
      activeFolder !== "all" &&
      activeFolder !== "unfiled" &&
      !(store.board.folders ?? []).some((f) => f.id === activeFolder && !f.deleted)
    )
      storeRef.current.setPreferences({ activeFolder: "all" });
  }, [activeFolder, store.board.folders, store.isLoaded]);
  const [selectedEdgeIds, setSelectedEdgeIds] = useState<string[]>([]);
  const selectedNodeIds = nodes.filter((n) => n.selected).map((n) => n.id);
  const selectionRef = useRef({ nodeIds: selectedNodeIds, edgeIds: selectedEdgeIds });
  selectionRef.current = { nodeIds: selectedNodeIds, edgeIds: selectedEdgeIds };
  const visibleTasks = useMemo(
    () =>
      Object.values(store.board.tasks).filter(
        (t) =>
          taskMatches(t, filters) &&
          (activeFolder === "all" ||
            (activeFolder === "unfiled" ? !t.folderId : t.folderId === activeFolder)),
      ),
    [store.board.tasks, filters, activeFolder],
  );

  const openTaskView = useCallback((task: Task) => {
    setMenu(null);
    setModal({ kind: "view", task });
  }, []);

  const openTaskEdit = useCallback(
    (task: Task) => {
      if (demo && task.id !== "welcome") return;
      setMenu(null);
      setModal({ kind: "task", task, status: task.status });
    },
    [demo],
  );

  /* Stable node callbacks; store access goes through a ref. */
  const callbacks: TaskNodeCallbacks = useMemo(
    () => ({
      onOpen: openTaskView,
      onEdit: openTaskEdit,
      onDelete: (taskId) => {
        if (demo) return;
        storeRef.current.deleteTask(taskId);
        toast("Note moved to trash", {
          action: { label: "Undo", onClick: () => storeRef.current.restoreTasks([taskId]) },
        });
      },
      onMenu: (task, x, y) => setMenu({ kind: "task", task, x, y }),
      onTagMenu: (task, tag, x, y) => {
        if (!demo) setMenu({ kind: "tag", task, tag, x, y });
      },
      onStatusMenu: (task, x, y) => setMenu({ kind: "status", task, x, y }),
      setNodeSize: (taskId, size) =>
        setNodes((ns) =>
          ns.map((n) => (n.id === taskId ? { ...n, style: { ...n.style, ...size } } : n)),
        ),
      commitNodeSize: (taskId, size) => storeRef.current.setTaskSize(taskId, size),
    }),
    [openTaskView, openTaskEdit, demo],
  );

  const statusColors = store.config.colColors;

  /* Rebuild canvas nodes from the store; dragged positions are already local. */
  useEffect(() => {
    setNodes((prev) => {
      const byId = new Map(prev.map((n) => [n.id, n]));
      return visibleTasks.map((task) => {
        const existing = byId.get(task.id);
        return {
          id: task.id,
          type: "taskNode" as const,
          position: task.pos ?? existing?.position ?? { x: 0, y: 0 },
          data: {
            task,
            statusColors,
            callbacks,
            ...(activeFolder === "all"
              ? {
                  folderLabel:
                    store.board.folders?.find((f) => f.id === task.folderId)?.name ?? "Unfiled",
                }
              : {}),
          },
          style: {
            ...canvasCardSize(task.width, task.height, isAndroidApp()),
          },
          selected: existing?.selected ?? false,
        };
      });
    });
  }, [visibleTasks, statusColors, callbacks, activeFolder, store.board.folders]);

  /* Frame the whole board once the first nodes are measured. */
  const didFit = useRef(false);
  useEffect(() => {
    didFit.current = false;
    setNodes((ns) => ns.map((n) => ({ ...n, selected: false })));
    setSelectedEdgeIds([]);
  }, [activeFolder, notesLayout]);
  useEffect(() => {
    if (notesLayout || didFit.current || !nodes.length) return;
    if (!demo && storeRef.current.config.canvasViews?.[activeFolder]) {
      didFit.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      if (didFit.current) return;
      didFit.current = true;
      fitView({
        padding: 0.25,
        maxZoom: 1.1,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500,
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [nodes.length, fitView, activeFolder, notesLayout, demo]);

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
        demo ||
        notesLayout ||
        document.querySelector('[role="dialog"],[role="menu"]') ||
        (e.target as HTMLElement)?.closest("input,textarea,select,[contenteditable=true]")
      )
        return;
      if (e.key === "Escape") {
        setNodes((ns) => ns.map((n) => ({ ...n, selected: false })));
        setSelectedEdgeIds([]);
        return;
      }
      const { nodeIds, edgeIds } = selectionRef.current;
      if ((e.key === "Delete" || e.key === "Backspace") && (nodeIds.length || edgeIds.length)) {
        e.preventDefault();
        storeRef.current.deleteNotes(nodeIds);
        edgeIds.forEach((id) => {
          const edge = storeRef.current.board.edges?.find((e) => e.id === id);
          if (edge && !nodeIds.includes(edge.source) && !nodeIds.includes(edge.target))
            storeRef.current.disconnectEdge(id);
        });
        setSelectedEdgeIds([]);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [notesLayout, demo]);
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
        demo ||
        document.querySelector('[role="dialog"]') ||
        (e.target as HTMLElement)?.closest(
          "input:not([type=checkbox]):not([type=radio]),textarea,select,[contenteditable=true]",
        )
      )
        return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y")) {
        e.preventDefault();
        if (e.shiftKey || e.key.toLowerCase() === "y") storeRef.current.redo();
        else storeRef.current.undo();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [demo]);
  useEffect(() => {
    const clear = () => document.documentElement.classList.remove("canvas-selecting");
    window.addEventListener("pointerup", clear);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("pointerup", clear);
      window.removeEventListener("blur", clear);
    };
  }, []);
  const onNodesChange = useCallback((changes: NodeChange<TaskFlowNode>[]) => {
    setNodes((ns) => applyNodeChanges(changes, ns));
  }, []);

  const onNodeDragStop = useCallback((_: unknown, node: TaskFlowNode, dragged: TaskFlowNode[]) => {
    storeRef.current.setPositions(
      (dragged?.length ? dragged : [node]).map((n) => ({ id: n.id, position: n.position })),
    );
  }, []);

  const connectionOrigin = useRef<{
    id: string;
    handle: string | null;
    selected: string[];
    handled: boolean;
  } | null>(null);
  const selectedIdsRef = useRef(selectedNodeIds);
  selectedIdsRef.current = selectedNodeIds;
  const onConnect = useCallback(
    (c: Connection) => {
      if (demo) {
        if (c.source && c.target)
          storeRef.current.connectTasks(
            c.source,
            c.target,
            c.sourceHandle ?? undefined,
            c.targetHandle ?? undefined,
          );
        return;
      }
      const origin = connectionOrigin.current,
        source = origin?.id ?? c.source,
        target = source === c.source ? c.target : c.source;
      if (!source || !target) return;
      if (origin) origin.handled = true;
      const sourceHandle = origin?.handle?.replace(/^t-/, "s-") ?? c.sourceHandle ?? undefined;
      const endHandle =
        (source === c.source ? c.targetHandle : c.sourceHandle)?.replace(/^s-/, "t-") ?? undefined;
      storeRef.current.connectMany(
        connectionPairs(source, target, origin?.selected ?? selectedIdsRef.current),
        sourceHandle,
        endHandle,
      );
    },
    [demo],
  );

  const onReconnect = useCallback((oldEdge: Edge, connection: Connection) => {
    if (connection.source && connection.target) {
      storeRef.current.reconnectEdge(oldEdge.id, {
        source: connection.source,
        target: connection.target,
        ...(connection.sourceHandle ? { sourceHandle: connection.sourceHandle } : {}),
        ...(connection.targetHandle ? { targetHandle: connection.targetHandle } : {}),
      });
    }
  }, []);

  const edges = useMemo<Edge[]>(
    () =>
      (store.board.edges ?? [])
        .filter(
          (e) =>
            visibleTasks.some((t) => t.id === e.source) &&
            visibleTasks.some((t) => t.id === e.target),
        )
        .map((e) => ({
          selected: selectedEdgeIds.includes(e.id),
          id: e.id,
          source: e.source,
          target: e.target,
          ...(e.sourceHandle ? { sourceHandle: e.sourceHandle } : {}),
          ...(e.targetHandle ? { targetHandle: e.targetHandle } : {}),
          type: "smoothstep" as const,
          interactionWidth: isAndroidApp() ? 28 : 20,
          style: { stroke: "var(--canvas-edge)", strokeWidth: 2 },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: edgeColor,
            width: 16,
            height: 16,
          },
        })),
    [store.board.edges, edgeColor, visibleTasks, selectedEdgeIds],
  );

  /** Flow coordinate for the center of the canvas — where new tasks land. */
  const centerPos = useCallback((): { x: number; y: number } | undefined => {
    const el = flowRef.current;
    if (!el) return undefined;
    const rect = el.getBoundingClientRect();
    const center = screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    return { x: Math.round(center.x - NODE_WIDTH_DEFAULT / 2), y: Math.round(center.y - 90) };
  }, [screenToFlowPosition]);

  const goToStartCoordinates = useCallback(() => {
    setNodes((current) => current.map((node) => ({ ...node, selected: false })));
    setCenter(0, 0, { zoom: 1, duration: 500 });
  }, [setCenter]);

  const findNearestTask = useCallback(() => {
    const el = flowRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const center = screenToFlowPosition({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    const candidates = getNodes().filter((node) => node.type === "taskNode");
    if (!candidates.length) {
      toast.info("There are no visible notes to locate.");
      return;
    }
    const nearest = candidates.reduce(
      (best, node) => {
        const width = node.measured?.width ?? node.width ?? NODE_WIDTH_DEFAULT;
        const height = node.measured?.height ?? node.height ?? 220;
        const distance = Math.hypot(
          node.position.x + width / 2 - center.x,
          node.position.y + height / 2 - center.y,
        );
        return distance < best.distance ? { node, distance } : best;
      },
      {
        node: candidates[0]!,
        distance: Number.POSITIVE_INFINITY,
      },
    ).node;
    if (!nearest) return;
    const width = nearest.measured?.width ?? nearest.width ?? NODE_WIDTH_DEFAULT;
    const height = nearest.measured?.height ?? nearest.height ?? 220;
    setNodes((current) => current.map((node) => ({ ...node, selected: node.id === nearest.id })));
    setCenter(nearest.position.x + width / 2, nearest.position.y + height / 2, {
      zoom: getViewport().zoom,
      duration: 500,
    });
  }, [getNodes, getViewport, screenToFlowPosition, setCenter]);

  const onPaneDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest(".react-flow__node")) return;
      if (demo) return;
      if (!(e.target as HTMLElement).classList.contains("react-flow__pane")) return;
      e.preventDefault();
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      setMenu({
        kind: "pane",
        x: e.clientX,
        y: e.clientY,
        at: { x: Math.round(pos.x), y: Math.round(pos.y) },
      });
    },
    [screenToFlowPosition, demo],
  );

  /* ---------- keyboard shortcuts ---------- */
  const shortcutHandlers = useRef<Record<string, () => void>>({});
  shortcutHandlers.current = {
    toggleLayout: () => {
      if (!demo) store.setLayout(notesLayout ? "canvas" : "notes");
    },
    save: () => {
      void storage
        .settled()
        .then(() => toast.success("Saved on this device"))
        .catch(() => toast.error("Could not save. Export a backup."));
    },
    newTask: () => {
      if (notesLayout) {
        window.dispatchEvent(new Event("vellum:new-note"));
        return;
      }
      const at = centerPos();
      setModal({ kind: "task", task: null, status: "todo", ...(at ? { at } : {}) });
    },
    search: () => document.getElementById("board-search")?.focus(),
    clearFilters: () => {
      setSearch("");
      setPriority("");
      setStatusFilter("");
      setTagFilter([]);
    },
    settings: () => setModal({ kind: "settings" }),
    help: () => setModal({ kind: "help" }),
    trash: () => setModal({ kind: "trash" }),
    export: handleExport,
    printTask: () => {},
    cycleTheme: () => {
      const ids = BUILTIN_THEMES.map((t) => t.id);
      const store = storeRef.current;
      store.setTheme(
        ids[(ids.indexOf(store.config.theme) + 1) % ids.length] as typeof store.config.theme,
      );
    },
  };
  useEffect(() => {
    if (!store.config.shortcutsEnabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document.querySelector(
          '[role="listbox"],[role="menu"],[data-keyboard-menu],[data-shortcut-recording]',
        )
      )
        return;
      const combo = comboFromEvent(e);
      if (!combo) return;
      const target = e.target as HTMLElement | null;
      const typing =
        !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
      if (typing && plain) return;
      if (document.querySelector("[data-shortcut-recording]")) return;
      const entry = Object.entries(store.config.shortcuts).find(
        ([, c]) => c === combo || c.replace(/^Ctrl\+/, "Cmd+") === combo,
      );
      if (!entry) return;
      if (!shortcutHandlers.current[entry[0]]) return;
      if (demo && !["search", "clearFilters"].includes(entry[0])) {
        e.preventDefault();
        return;
      }
      // Only open dialogs from the board itself, but always allow focusing search.
      if (modal && entry[0] !== "export" && !(modal.kind === "view" && entry[0] === "printTask"))
        return;
      if (entry[0] === "printTask" && modal?.kind !== "view") return;
      e.preventDefault();
      shortcutHandlers.current[entry[0]]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store.config.shortcuts, store.config.shortcutsEnabled, modal, centerPos, demo]);

  const trashed = useMemo(
    () =>
      Object.values(store.board.tasks)
        .filter((t) => t.deleted)
        .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
    [store.board.tasks],
  );

  const visibleCount = visibleTasks.length;

  /* ---------- actions ---------- */
  const openAdd = useCallback(() => {
    if (notesLayout) {
      window.dispatchEvent(new Event("vellum:new-note"));
      return;
    }
    const at = centerPos();
    setModal({ kind: "task", task: null, status: "todo", ...(at ? { at } : {}) });
  }, [centerPos, notesLayout]);

  const handleImport = useCallback(async (file: File) => {
    try {
      const result = await storeRef.current.importData(file);
      if (result.ok)
        setTimeout(
          () => setCanvasBounds(extentFor(Object.values(storeRef.current.board.tasks))),
          0,
        );
      if (result.ok && !result.issues.length) {
        toast.success("Notes added from " + file.name);
        return;
      }
      setModal({ kind: "import", fileName: file.name, ok: result.ok, issues: result.issues });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not import that file");
    }
  }, []);

  const applyLayout = (horizontal: boolean | "radial") => {
    const selectedTasks =
      selectedNodeIds.length > 0
        ? visibleTasks.filter((t) => selectedNodeIds.includes(t.id))
        : visibleTasks;
    const measured = new Map(nodes.map((n) => [n.id, n.measured?.height]));
    const tasks = selectedTasks.map((t) => ({
      ...t,
      ...canvasCardSize(t.width, t.height, isAndroidApp()),
      height: measured.get(t.id) ?? canvasCardSize(t.width, t.height, isAndroidApp()).height,
    }));
    let positions = treeLayout(tasks, store.board.edges ?? [], horizontal === true);
    if (horizontal === "radial") positions = radialLayout(tasks, store.board.edges ?? []);
    positions = centeredLayout(tasks, positions);
    store.setPositions(positions);
    setSelectedEdgeIds([]);
    const preview = Object.values(store.board.tasks).map((t) => ({
      ...t,
      pos: positions.find((p) => p.id === t.id)?.position ?? t.pos ?? { x: 120, y: 120 },
    }));
    setCanvasBounds(extentFor(preview));
    if (!selectedNodeIds.length)
      setTimeout(
        () =>
          void fitView({
            padding: 0.22,
            duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 350,
          }),
        70,
      );
  };
  const aiNotes = notesLayout
    ? Object.values(store.board.tasks).filter((t) => !t.deleted)
    : visibleTasks;
  const applyAiChanges = (changes: AiChanges) => {
    const measured = new Map(nodes.map((n) => [n.id, n.measured?.height]));
    const sized = visibleTasks.map((t) => {
      const size = canvasCardSize(t.width, t.height, isAndroidApp());
      return { ...t, ...size, height: measured.get(t.id) ?? size.height };
    });
    const links = [
      ...(store.board.edges ?? []).filter((e) => !changes.disconnect.includes(e.id)),
      ...changes.connect.map((e, i) => ({ id: `ai${i}`, ...e })),
    ];
    if (changes.arrange || changes.places) {
      const root = document.documentElement;
      root.classList.add("ai-moving");
      setTimeout(() => root.classList.remove("ai-moving"), 900);
    }
    let positions = changes.arrange ? positionsFor(sized, links, changes.arrange) : [];
    // Moves happen after any layout, one on top of the other.
    for (const { ids, ...spot } of changes.places ?? []) {
      const now = sized.map((t) => ({
        ...t,
        pos: positions.find((p) => p.id === t.id)?.position ?? t.pos,
      }));
      const moved = placedAt(now as typeof sized, ids, spot);
      positions = [...positions.filter((p) => !moved.some((m) => m.id === p.id)), ...moved];
    }
    const undo = store.applyAi({
      edits: changes.edits,
      creates: changes.creates,
      connect: changes.connect,
      disconnect: changes.disconnect,
      ...(changes.meta ? { meta: changes.meta } : {}),
      ...(changes.trash ? { trash: changes.trash } : {}),
      ...(changes.tagStyles ? { tagStyles: changes.tagStyles } : {}),
      ...(changes.tagDelete ? { tagDelete: changes.tagDelete } : {}),
      ...(changes.folders ? { folders: changes.folders } : {}),
      ...(changes.folderRenames ? { folderRenames: changes.folderRenames } : {}),
      ...(changes.folderDeletes ? { folderDeletes: changes.folderDeletes } : {}),
      ...(changes.sizes ? { sizes: changes.sizes } : {}),
      ...(changes.theme ? { theme: changes.theme } : {}),
      positions,
      folderId: ["all", "unfiled"].includes(activeFolder) ? null : activeFolder,
    });
    if (positions.length && !notesLayout)
      setTimeout(() => void fitView({ padding: 0.22, duration: 350 }), 120);
    return undo;
  };

  const layoutItem: MenuItem = {
    key: "layout",
    label: "Layout",
    icon: <GitBranch size={15} />,
    children: [
      { key: "radial", label: "Radial · parent at center", onSelect: () => applyLayout("radial") },
      { key: "tree", label: "Tree · top to bottom", onSelect: () => applyLayout(false) },
      { key: "horizontal", label: "Horizontal tree", onSelect: () => applyLayout(true) },
    ],
  };
  const taskMenuItems = useCallback(
    (task: Task): MenuItem[] =>
      demo
        ? [
            {
              key: "expand",
              label: "Read sample",
              icon: <Maximize2 size={14} />,
              onSelect: () => setModal({ kind: "view", task }),
            },
            ...(task.id === "welcome"
              ? [
                  {
                    key: "edit",
                    label: "Edit sample note",
                    icon: <Pencil size={14} />,
                    onSelect: () => setModal({ kind: "task", task, status: task.status }),
                  },
                ]
              : []),
          ]
        : [
            {
              key: "expand",
              label: "Expand note",
              icon: <Maximize2 size={14} />,
              onSelect: () => setModal({ kind: "view", task }),
            },
            {
              key: "edit",
              label: "Edit note",
              icon: <Pencil size={14} />,
              onSelect: () => setModal({ kind: "task", task, status: task.status }),
            },
            ...COLUMNS.filter((c) => c.key !== task.status).map((c) => ({
              key: `status-${c.key}`,
              label: `Mark as ${c.label}`,
              icon: STATUS_ICONS[c.key],
              onSelect: () => storeRef.current.editTask(task.id, { status: c.key }),
            })),
            {
              key: "delete",
              label: "Delete note",
              icon: <Trash2 size={14} />,
              danger: true,
              onSelect: () => callbacks.onDelete(task.id),
            },
          ],
    [callbacks, demo],
  );

  const statusMenuItems = useCallback(
    (task: Task): MenuItem[] =>
      COLUMNS.map((c) => ({
        key: c.key,
        label: c.label,
        icon: STATUS_ICONS[c.key],
        disabled: c.key === task.status,
        onSelect: () => storeRef.current.editTask(task.id, { status: c.key }),
      })),
    [],
  );

  const tagMenuItems = useCallback(
    (task: Task, tag: Tag): MenuItem[] => [
      {
        key: "filter",
        label: `Filter by "${tag.name}"`,
        icon: <Filter size={14} />,
        onSelect: () =>
          setTagFilter((prev) => (prev.includes(tag.name) ? prev : [...prev, tag.name])),
      },
      {
        key: "colors",
        label: "Change colors",
        icon: <Palette size={14} />,
        onSelect: () => setModal({ kind: "tag", tag }),
      },
      {
        key: "remove",
        label: "Remove from note",
        icon: <Trash2 size={14} />,
        danger: true,
        onSelect: () =>
          storeRef.current.editTask(task.id, {
            tags: task.tags.filter((t) => t.name !== tag.name),
          }),
      },
    ],
    [],
  );

  const [boxSelect, setBoxSelect] = useState(false);
  const leaveBoxSelect = useCallback(() => setBoxSelect(false), []);
  const openCanvasTouchMenu = (target: Element, x: number, y: number) => {
    if (demo) return;

    const card = target.closest<HTMLElement>("[data-task-id]");
    const task = card?.dataset["taskId"]
      ? storeRef.current.board.tasks[card.dataset["taskId"]]
      : null;
    if (task) setMenu({ kind: "task", task, x, y });
    else {
      const edge = target.closest<HTMLElement>(".react-flow__edge[data-id]");
      if (edge?.dataset["id"]) setMenu({ kind: "edge", edgeId: edge.dataset["id"], x, y });
      else setMenu({ kind: "pane", x, y, at: screenToFlowPosition({ x, y }) });
    }
  };
  useTwoFingerMenu(flowRef, openCanvasTouchMenu, !notesLayout && store.isLoaded);
  useCanvasHoldMenu(flowRef, openCanvasTouchMenu, !notesLayout && store.isLoaded && !demo);
  useEffect(() => {
    if (!hasNativeUI()) return;
    const clear = () => {
      // d3 owns mouse-drag listeners on window; finish them before clearing visual state.
      if (isDesktopApp())
        window.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, view: window }));
      document.documentElement.classList.remove("canvas-selecting");
      setNodes((ns) => ns.map((n) => (n.dragging ? { ...n, dragging: false } : n)));
    };
    const hidden = () => {
      if (document.hidden) clear();
    };
    window.addEventListener("vellum:cancel-drag", clear);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("vellum:cancel-drag", clear);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  return (
    <NoteLinksContext.Provider value={Object.values(store.board.tasks)}>
      <div
        onClickCapture={(e) => {
          const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#note="]');
          if (!link) return;
          e.preventDefault();
          e.stopPropagation();
          let id: string;
          try {
            id = decodeURIComponent(link.getAttribute("href")!.slice(6));
          } catch {
            toast.error("Invalid note link");
            return;
          }
          const target = store.board.tasks[id];
          if (!target || target.deleted) {
            toast.error("This note is in Trash or no longer exists");
            return;
          }
          setModal({ kind: "view", task: target });
        }}
        className={`board-shell flex flex-col bg-background text-foreground ${notesLayout ? "notes-layout" : "canvas-layout"} h-dvh overflow-hidden`}
      >
        <DesktopTitleBar />
        {demo && (
          <div className="guided-demo-strip" data-demo-theme={store.config.theme}>
            <div>
              <strong>Vellum playground</strong>
              <span>Current app · sample workspace</span>
            </div>
            <ol aria-label="Playground guide">
              <li>
                <b>1</b>Move a card
              </li>
              <li>
                <b>2</b>Connect ideas
              </li>
              <li>
                <b>3</b>Open & edit
              </li>
            </ol>
            <small>Forest · {store.config.theme === "dark" ? "Dark" : "Light"}</small>
          </div>
        )}
        {!!associated && (
          <div className="associated-prompt" role="dialog" aria-label="Open Vellum workspace">
            <h2>Import this Vellum file?</h2>
            <p>
              Add notes without replacing anything. Packages get their own top-level folder; single
              notes go into your current folder.
            </p>
            <button className="btn-ghost" onClick={() => setAssociated(null)}>
              Cancel
            </button>
            <button
              className="btn-primary"
              onClick={async () => {
                const incoming = associated as { packageBase64?: string; fileName?: string };
                const contents = incoming.packageBase64
                  ? Uint8Array.from(atob(incoming.packageBase64), (c) => c.charCodeAt(0))
                  : JSON.stringify(associated);
                await handleImport(new File([contents], incoming.fileName || "workspace.vlm"));
                setAssociated(null);
              }}
            >
              Import notes
            </button>
          </div>
        )}
        {!demo && (
          <>
            <WorkspacePrompt loaded={store.isLoaded} />
            {store.isLoaded && <UpdateCenter />}
            <FormattingMenu />
          </>
        )}
        {!store.isLoaded ? (
          <div className="nb-loading" role="status">
            Opening your notebook…
          </div>
        ) : (
          <>
            <TopBar
              folderPicker={
                !notesLayout && !demo ? (
                  <div className="canvas-folder-picker">
                    <ChoiceDropdown
                      compact
                      label="Canvas folder"
                      value={activeFolder}
                      options={[
                        { value: "all", label: "All notes" },
                        { value: "unfiled", label: "Unfiled" },
                        ...(store.board.folders ?? [])
                          .filter((f) => !f.deleted)
                          .map((f) => ({ value: f.id, label: f.name })),
                      ]}
                      onChange={(activeFolder) => store.setPreferences({ activeFolder })}
                    />
                  </div>
                ) : null
              }
              historyControls={
                !demo ? (
                  <div className="history-controls">
                    <button
                      className="icon-button"
                      aria-label="Undo move"
                      title={isAndroidApp() ? "Undo move" : "Undo move (Ctrl/Cmd+Z)"}
                      disabled={!store.canUndo}
                      onClick={store.undo}
                    >
                      <Undo2 size={16} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Redo move"
                      title={isAndroidApp() ? "Redo move" : "Redo move (Ctrl/Cmd+Shift+Z / Ctrl+Y)"}
                      disabled={!store.canRedo}
                      onClick={store.redo}
                    >
                      <Redo2 size={16} />
                    </button>
                  </div>
                ) : null
              }
              layout={notesLayout ? "notes" : "canvas"}
              onLayout={store.setLayout}
              search={search}
              onSearch={setSearch}
              priority={priority}
              onPriority={setPriority}
              status={statusFilter}
              onStatus={setStatusFilter}
              tagFilter={tagFilter}
              onTagFilter={setTagFilter}
              allTags={store.allTags}
              onAddTask={openAdd}
              onSettings={() => setModal({ kind: "settings" })}
              onTrash={() => setModal({ kind: "trash" })}
              onHelp={() => setModal({ kind: "help" })}
              onExport={handleExport}
              onImport={handleImport}
              trashCount={trashed.length}
              tasks={Object.values(store.board.tasks)}
              onOpenTask={openTaskView}
            />

            {!notesLayout &&
              !demo &&
              (selectedNodeIds.length > 0 || selectedEdgeIds.length > 0) && (
                <div className="nb-bulk canvas-selection-bar" aria-live="polite">
                  {(selectedNodeIds.length > 0 || selectedEdgeIds.length > 0) && (
                    <>
                      <strong>
                        {selectedNodeIds.length} notes · {selectedEdgeIds.length} connections
                        selected
                      </strong>
                      <button
                        aria-label="Delete selected canvas items"
                        title="Delete selected canvas items"
                        onClick={() => {
                          store.deleteNotes(selectedNodeIds);
                          selectedEdgeIds.forEach((id) => {
                            const edge = storeRef.current.board.edges?.find((e) => e.id === id);
                            if (
                              edge &&
                              !selectedNodeIds.includes(edge.source) &&
                              !selectedNodeIds.includes(edge.target)
                            )
                              storeRef.current.disconnectEdge(id);
                          });
                          setSelectedEdgeIds([]);
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                      <button
                        onClick={() => {
                          setNodes((ns) => ns.map((n) => ({ ...n, selected: false })));
                          setSelectedEdgeIds([]);
                        }}
                      >
                        Deselect all
                      </button>
                      {selectedNodeIds.length > 0 && (
                        <ChoiceDropdown
                          compact
                          label="Move selected canvas notes"
                          value=""
                          placeholder="Move to folder…"
                          options={[
                            { value: "unfiled", label: "Unfiled" },
                            ...(store.board.folders ?? [])
                              .filter((f) => !f.deleted)
                              .map((f) => ({ value: f.id, label: f.name })),
                          ]}
                          onChange={(id) =>
                            store.moveNotes(selectedNodeIds, id === "unfiled" ? null : id)
                          }
                        />
                      )}
                      {selectedNodeIds.length > 0 && (
                        <ExportNotes
                          tasks={selectedNodeIds
                            .map((id) => store.board.tasks[id]!)
                            .filter(Boolean)}
                        />
                      )}
                    </>
                  )}
                </div>
              )}
            {ai && (
              <AiPanel
                notes={aiNotes}
                edges={store.board.edges ?? []}
                current={notesLayout ? (ai.noteId ? [ai.noteId] : []) : selectedNodeIds}
                canvas={!notesLayout}
                onApply={applyAiChanges}
                tags={store.allTags}
                folders={(store.board.folders ?? []).filter((f) => !f.deleted)}
                onUndo={store.undo}
                onRedo={store.redo}
                onRestore={store.restoreDeleted}
                canUndoBoard={store.canUndo}
                canRedoBoard={store.canRedo}
                onClose={() => setAi(null)}
                onOpenNote={(note) => {
                  if (notesLayout)
                    window.dispatchEvent(new CustomEvent("vellum:show-note", { detail: note.id }));
                  else openTaskView(note);
                  // On a phone the panel covers the note.
                  if (window.innerWidth < 768) setAi(null);
                }}
              />
            )}
            {notesLayout ? (
              <Notebook
                store={store}
                tasks={visibleTasks}
                search={search}
                onSearch={setSearch}
                onExpand={openTaskView}
                onMetadata={openTaskEdit}
                onTrash={() => setModal({ kind: "trash" })}
              />
            ) : (
              <main className="flex min-h-0 flex-1 flex-col">
                {hasFilters ? (
                  <div className="flex flex-wrap items-center gap-2 px-5 pt-2 text-xs text-muted-foreground sm:px-8">
                    <span>
                      {visibleCount} task{visibleCount === 1 ? "" : "s"} match your filters
                    </span>
                    <button
                      onClick={() => {
                        setSearch("");
                        setPriority("");
                        setStatusFilter("");
                        setTagFilter([]);
                      }}
                      className="font-bold text-primary"
                    >
                      Clear filters
                    </button>
                  </div>
                ) : null}

                {hasNativeUI() && (
                  <div
                    className="canvas-pointer-mode"
                    role="group"
                    aria-label={isAndroidApp() ? "Canvas touch mode" : "Canvas pointer mode"}
                  >
                    <button aria-pressed={!boxSelect} onClick={() => setBoxSelect(false)}>
                      Pan
                    </button>
                    <button
                      aria-pressed={boxSelect}
                      onClick={() => {
                        setMenu(null);
                        setBoxSelect(true);
                      }}
                    >
                      Select
                    </button>
                    <span>
                      {boxSelect
                        ? "Drag a box around notes"
                        : isAndroidApp()
                          ? "Drag cards to move · drag space to pan · pinch to zoom"
                          : "Drag cards to move · right-click for actions"}
                    </span>
                  </div>
                )}
                <div ref={flowRef} className="canvas-flow min-h-0 flex-1">
                  {hasNativeUI() && boxSelect && (
                    <CanvasBoxSelection
                      host={flowRef}
                      onCancel={leaveBoxSelect}
                      onSelect={(ids) => {
                        setNodes((ns) => ns.map((n) => ({ ...n, selected: ids.includes(n.id) })));
                        setSelectedEdgeIds([]);
                        setBoxSelect(false);
                      }}
                    />
                  )}
                  <ReactFlow
                    key={activeFolder}
                    translateExtent={canvasBounds}
                    nodeExtent={canvasBounds}
                    onSelectionStart={() => {
                      didFit.current = true;
                      setSelectedEdgeIds([]);
                      document.documentElement.classList.add("canvas-selecting");
                      window.getSelection()?.removeAllRanges();
                    }}
                    onSelectionEnd={() => {
                      document.documentElement.classList.remove("canvas-selecting");
                      window.getSelection()?.removeAllRanges();
                    }}
                    onNodeClick={() => setSelectedEdgeIds([])}
                    onPaneClick={() => setSelectedEdgeIds([])}
                    onEdgeClick={(event, edge) => {
                      event.stopPropagation();
                      setNodes((ns) => ns.map((n) => ({ ...n, selected: false })));
                      setSelectedEdgeIds((ids) =>
                        event.shiftKey || event.ctrlKey || event.metaKey
                          ? ids.includes(edge.id)
                            ? ids.filter((id) => id !== edge.id)
                            : [...ids, edge.id]
                          : [edge.id],
                      );
                    }}
                    onConnectStart={(_, params) => {
                      didFit.current = true;
                      connectionOrigin.current = params.nodeId
                        ? {
                            id: params.nodeId,
                            handle: params.handleId,
                            selected: [...selectedIdsRef.current],
                            handled: false,
                          }
                        : null;
                    }}
                    onConnectEnd={(event) => {
                      const origin = connectionOrigin.current;
                      connectionOrigin.current = null;
                      if (
                        !origin ||
                        origin.handled ||
                        demo ||
                        origin.selected.includes(origin.id) ||
                        origin.selected.length < 2
                      )
                        return;
                      const pointer = "changedTouches" in event ? event.changedTouches[0] : event;
                      if (!pointer) return;
                      const point = screenToFlowPosition({
                          x: pointer.clientX,
                          y: pointer.clientY,
                        }),
                        group = nodes.filter((n) => origin.selected.includes(n.id));
                      if (!group.length) return;
                      const x1 = Math.min(...group.map((n) => n.position.x)),
                        y1 = Math.min(...group.map((n) => n.position.y)),
                        x2 = Math.max(
                          ...group.map((n) => n.position.x + (n.measured?.width ?? 248)),
                        ),
                        y2 = Math.max(
                          ...group.map((n) => n.position.y + (n.measured?.height ?? 240)),
                        );
                      if (point.x >= x1 && point.x <= x2 && point.y >= y1 && point.y <= y2)
                        storeRef.current.connectMany(
                          origin.selected.map((target) => ({ source: origin.id, target })),
                          origin.handle?.replace(/^t-/, "s-") ?? undefined,
                          "t-left",
                        );
                    }}
                    defaultViewport={
                      store.config.canvasViews?.[activeFolder] ?? { x: 0, y: 0, zoom: 1 }
                    }
                    onMoveStart={() => flowRef.current?.classList.add("canvas-moving")}
                    onMoveEnd={(_, viewport) => {
                      flowRef.current?.classList.remove("canvas-moving");
                      if (demo) return;
                      // Saving redraws the board, so wait until panning has really stopped.
                      window.clearTimeout(viewTimer.current);
                      viewTimer.current = window.setTimeout(
                        () =>
                          storeRef.current.setPreferences({
                            canvasViews: {
                              ...storeRef.current.config.canvasViews,
                              [activeFolder]: viewport,
                            },
                          }),
                        700,
                      );
                    }}
                    nodes={nodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    onNodesChange={onNodesChange}
                    onNodeDragStop={onNodeDragStop}
                    onSelectionDragStop={(_, group) => {
                      storeRef.current.setPositions(
                        group.map((n) => ({ id: n.id, position: n.position })),
                      );
                    }}
                    nodeDragThreshold={isAndroidApp() ? 8 : 1}
                    onEdgeContextMenu={(event, edge) => {
                      if (demo) {
                        event.preventDefault();
                        return;
                      }
                      event.preventDefault();
                      setMenu({
                        kind: "edge",
                        edgeId: edge.id,
                        x: event.clientX,
                        y: event.clientY,
                      });
                    }}
                    onPaneContextMenu={(event) => {
                      event.preventDefault();
                      if (!demo)
                        setMenu({
                          kind: "pane",
                          x: event.clientX,
                          y: event.clientY,
                          at: screenToFlowPosition({ x: event.clientX, y: event.clientY }),
                        });
                    }}
                    connectionMode={ConnectionMode.Loose}
                    onConnect={onConnect}
                    onReconnect={onReconnect}
                    edgesReconnectable
                    deleteKeyCode={null}
                    zoomOnDoubleClick={false}
                    panOnScroll
                    panOnScrollMode={PanOnScrollMode.Free}
                    multiSelectionKeyCode={["Shift", "Control", "Meta"]}
                    selectionOnDrag={false}
                    selectionMode={SelectionMode.Partial}
                    autoPanOnSelection={false}
                    onEdgesChange={(changes) => {
                      for (const change of changes)
                        if (change.type === "remove") storeRef.current.disconnectEdge(change.id);
                    }}
                    minZoom={0.15}
                    maxZoom={2.5}
                    connectionRadius={32}
                    onDoubleClick={onPaneDoubleClick}
                    defaultEdgeOptions={{ type: "smoothstep" }}
                  >
                    <Background
                      variant={BackgroundVariant.Dots}
                      gap={26}
                      size={1.8}
                      color={dotColor}
                    />
                    <Controls position="bottom-right" showInteractive={false} />
                    <Panel position="top-right">
                      <div className="flex items-center gap-1.5">
                        <button
                          className="icon-button"
                          aria-label="Go to start coordinates"
                          title="Go to start coordinates"
                          onClick={goToStartCoordinates}
                        >
                          <Crosshair size={17} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label="Find nearest note"
                          title="Find nearest note"
                          onClick={findNearestTask}
                        >
                          <LocateFixed size={17} />
                        </button>
                      </div>
                    </Panel>
                    {!visibleTasks.length ? (
                      <Panel position="top-center">
                        <div className="surface-panel animate-fade-in px-4 py-3 text-sm text-muted-foreground">
                          {isAndroidApp()
                            ? "Use New note to add your first card. Hold empty space for canvas actions. Hold a connection to remove it; two-finger tap also works."
                            : "Double-click empty canvas for actions, or use New note to add a card"}
                        </div>
                      </Panel>
                    ) : null}
                  </ReactFlow>
                </div>
              </main>
            )}

            {menu?.kind === "pane" && !demo && (
              <ContextMenu
                x={menu.x}
                y={menu.y}
                heading="Your canvas"
                onClose={() => setMenu(null)}
                items={[
                  {
                    key: "new",
                    label: "New note here",
                    icon: <Pencil size={15} />,
                    onSelect: () =>
                      setModal({ kind: "task", task: null, status: "todo", at: menu.at }),
                  },
                  layoutItem,
                  {
                    key: "fit",
                    label: "Fit all notes",
                    icon: <Maximize2 size={15} />,
                    onSelect: () => {
                      void fitView({ padding: 0.25, duration: 300 });
                    },
                  },
                  {
                    key: "origin",
                    label: "Go to origin",
                    icon: <Crosshair size={15} />,
                    onSelect: goToStartCoordinates,
                  },
                  {
                    key: "nearest",
                    label: "Find nearest note",
                    icon: <LocateFixed size={15} />,
                    onSelect: findNearestTask,
                  },
                  {
                    key: "notes",
                    label: "Switch to notes layout",
                    onSelect: () => store.setLayout("notes"),
                  },
                  {
                    key: "settings",
                    label: "Settings",
                    onSelect: () => setModal({ kind: "settings" }),
                  },
                ]}
              />
            )}
            {menu?.kind === "task" ? (
              <ContextMenu
                x={menu.x}
                y={menu.y}
                heading={menu.task.title}
                items={
                  selectedNodeIds.includes(menu.task.id) && selectedNodeIds.length > 1
                    ? [
                        ...(!demo ? [layoutItem] : []),
                        {
                          key: "delete-selected",
                          label: `Delete ${selectedNodeIds.length} selected notes`,
                          danger: true,
                          onSelect: () => store.deleteNotes(selectedNodeIds),
                        },
                      ]
                    : [...taskMenuItems(menu.task), ...(!demo ? [layoutItem] : [])]
                }
                onClose={() => setMenu(null)}
              />
            ) : null}

            {menu?.kind === "status" ? (
              <ContextMenu
                x={menu.x}
                y={menu.y}
                heading="Status"
                items={statusMenuItems(menu.task)}
                onClose={() => setMenu(null)}
              />
            ) : null}

            {menu?.kind === "tag" ? (
              <ContextMenu
                x={menu.x}
                y={menu.y}
                heading={menu.tag.name}
                items={tagMenuItems(menu.task, menu.tag)}
                onClose={() => setMenu(null)}
              />
            ) : null}

            {!demo && menu?.kind === "edge" ? (
              <ContextMenu
                x={menu.x}
                y={menu.y}
                heading="Connection"
                items={[
                  {
                    key: "remove",
                    label: "Remove connection",
                    icon: <Unlink size={14} />,
                    danger: true,
                    onSelect: () => storeRef.current.disconnectEdge(menu.edgeId),
                  },
                ]}
                onClose={() => setMenu(null)}
              />
            ) : null}

            {demo && modal?.kind === "task" && modal.task?.id === "welcome" ? (
              <DemoNoteEditor
                task={store.board.tasks["welcome"]!}
                onSave={(text) =>
                  store.editTask("welcome", {
                    blocks: store.board.tasks["welcome"]!.blocks.map((block) =>
                      block.type === "text" ? { ...block, text } : block,
                    ),
                  })
                }
                onClose={() => setModal(null)}
              />
            ) : null}

            {!demo && modal?.kind === "task" ? (
              <TaskModal
                task={modal.task}
                defaultStatus={modal.status}
                allTags={store.allTags}
                onAddTag={store.addTag}
                onSave={(data) => {
                  if (modal.task) {
                    store.editTask(modal.task.id, data);
                  } else {
                    const pos = modal.at ?? centerPos();
                    if (hasNativeUI() && pos) {
                      // Do not hide a newly created native card beneath an existing note.
                      for (let attempt = 0; attempt <= nodes.length; attempt++) {
                        const collision = nodes.find(
                          (n) =>
                            pos.x < n.position.x + (n.measured?.width ?? NODE_WIDTH_DEFAULT) + 20 &&
                            pos.x + NODE_WIDTH_DEFAULT + 20 > n.position.x &&
                            pos.y < n.position.y + (n.measured?.height ?? 240) + 20 &&
                            pos.y + 260 > n.position.y,
                        );
                        if (!collision) break;
                        pos.x =
                          collision.position.x +
                          (collision.measured?.width ?? NODE_WIDTH_DEFAULT) +
                          32;
                      }
                    }
                    store.createTask({
                      ...data,
                      folderId:
                        activeFolder === "all" || activeFolder === "unfiled" ? null : activeFolder,
                      ...(pos ? { pos } : {}),
                    });
                  }
                }}
                onClose={() => setModal(null)}
              />
            ) : null}

            {modal?.kind === "view" ? (
              <TaskViewModal
                demo={demo}
                onBlocksChange={(blocks) => store.editTask(modal.task.id, { blocks })}
                task={store.board.tasks[modal.task.id] ?? modal.task}
                onEdit={(task) => {
                  if (!demo || task.id === "welcome")
                    setModal({ kind: "task", task, status: task.status });
                }}
                onClose={() => setModal(null)}
              />
            ) : null}

            {!demo && modal?.kind === "tag" ? (
              <TagEditModal
                tag={store.allTags.find((t) => t.name === modal.tag.name) ?? modal.tag}
                onSave={store.updateTagColors}
                onClose={() => setModal(null)}
              />
            ) : null}

            {!demo && modal?.kind === "settings" ? (
              <SettingsModal
                config={store.config}
                onTheme={store.setTheme}
                onColorTheme={(colorTheme) => store.setPreferences({ colorTheme })}
                onColumnColor={store.setColumnColor}
                onTagColors={store.updateTagColors}
                onBackground={store.setBackground}
                onShortcuts={store.setShortcuts}
                onClose={() => setModal(null)}
              />
            ) : null}

            {!demo && modal?.kind === "trash" ? (
              <TrashModal
                tasks={trashed}
                allNotes={Object.values(store.board.tasks)}
                folders={(store.board.folders ?? []).filter((f) => f.deleted)}
                onRestoreFolder={store.restoreFolder}
                onPurgeFolder={store.purgeFolder}
                onRestore={(ids) => {
                  store.restoreTasks(ids);
                  toast.success(`Restored ${ids.length} note${ids.length === 1 ? "" : "s"}`);
                }}
                onPurge={(ids) => {
                  store.purgeTasks(ids);
                  toast.success(
                    `Deleted ${ids.length} note${ids.length === 1 ? "" : "s"} permanently`,
                  );
                }}
                onClose={() => setModal(null)}
              />
            ) : null}

            {!demo && modal?.kind === "import" ? (
              <ImportErrorModal
                fileName={modal.fileName}
                ok={modal.ok}
                issues={modal.issues}
                onClose={() => setModal(null)}
              />
            ) : null}

            {!demo && modal?.kind === "help" ? (
              <HelpModal config={store.config} onClose={() => setModal(null)} />
            ) : null}
          </>
        )}
      </div>
    </NoteLinksContext.Provider>
  );
};

export const Board = () => (
  <ReactFlowProvider>
    <BoardInner />
  </ReactFlowProvider>
);
