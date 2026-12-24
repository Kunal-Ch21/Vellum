/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { AndroidWorkspaceNav } from "./AndroidWorkspaceNav";
import { hasNativeUI } from "@/lib/native-ui";
import { isAndroidApp } from "@/lib/android-storage";
import { createPortal } from "react-dom";
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { revealMenuItem } from "@/lib/menu-navigation";
import { toast } from "sonner";
import { SoundToggle } from "@/components/site/SoundToggle";
import { isDemo } from "@/lib/demo-board";
import { LogoMark } from "@/components/site/LogoMark";
import { useEffect, useMemo, useDeferredValue, useRef, useState } from "react";
import {
  Sparkles,
  Check,
  BookOpen,
  Network,
  ChevronDown,
  Download,
  HelpCircle,
  ListFilter,
  SlidersHorizontal,
  Plus,
  Search,
  Settings,
  Tags,
  Trash2,
  Upload,
  X,
  LockKeyhole,
  Undo2,
  Redo2,
} from "lucide-react";
import { COLUMNS, type Tag, type Task } from "@/types/board";
import { searchTasks, type SearchHit } from "@/lib/search";

interface TopBarProps {
  folderPicker?: React.ReactNode;
  historyControls?: React.ReactNode;
  layout?: "notes" | "canvas";
  onLayout?: (layout: "notes" | "canvas") => void;
  search: string;
  onSearch: (v: string) => void;
  priority: string;
  onPriority: (v: string) => void;
  status: string;
  onStatus: (v: string) => void;
  tagFilter: string[];
  onTagFilter: (v: string[]) => void;
  allTags: Tag[];
  onAddTask: () => void;
  onSettings: () => void;
  onTrash: () => void;
  onHelp: () => void;
  onExport: () => void;
  onImport: (file: File) => Promise<void>;
  trashCount: number;
  tasks: Task[];
  onOpenTask: (task: Task) => void;
}

const Highlight = ({ hit }: { hit: SearchHit }) => {
  const out: React.ReactNode[] = [];
  let pos = 0;
  hit.marks.forEach(([a, b], i) => {
    if (a < pos) return;
    out.push(hit.snippet.slice(pos, a));
    out.push(
      <mark key={i} className="rounded bg-primary-soft px-0.5 text-primary">
        {hit.snippet.slice(a, b)}
      </mark>,
    );
    pos = b;
  });
  out.push(hit.snippet.slice(pos));
  return <>{out}</>;
};

const PRIORITIES = [
  { value: "", label: "All priorities" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

function Dropdown({
  label,
  icon,
  active,
  align = "left",
  children,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  align?: "left" | "right";
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const { style } = useAnchoredMenu(
    open,
    trigger,
    popup,
    () => setOpen(false),
    224,
    288,
    align === "right" || label === "Tags" ? "right" : "left",
  );

  return (
    <div
      ref={ref}
      className="relative"
      onKeyDown={(e) => {
        if (!open) {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }
          return;
        }
        e.stopPropagation();
        const buttons = [
          ...popup.current!.querySelectorAll<HTMLButtonElement>(
            "button:not([aria-expanded]):not(:disabled)",
          ),
        ];
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const n =
            i < 0
              ? e.key === "ArrowDown"
                ? 0
                : buttons.length - 1
              : (i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
          buttons[n]?.focus({ preventScroll: true });
          revealMenuItem(popup.current, buttons[n]);
        }
        if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          const item = buttons[e.key === "Home" ? 0 : buttons.length - 1];
          item?.focus({ preventScroll: true });
          revealMenuItem(popup.current, item);
        }
        if (e.key === "Tab") setOpen(false);
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
          ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        aria-haspopup="menu"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-[2.375rem] items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors ${
          active
            ? "border-primary bg-primary-soft text-primary"
            : "border-border bg-elevated text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        }`}
      >
        {icon}
        <span className="filter-label">{label}</span>
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open
        ? createPortal(
            <div
              ref={popup}
              role="menu"
              aria-label={`${label} filter options`}
              style={style}
              className="z-[120] overflow-y-auto rounded-xl border border-border bg-popover p-1 shadow-float"
            >
              {children(() => setOpen(false))}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

const menuItemClass = (selected: boolean) =>
  `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
    selected ? "bg-primary-soft text-primary" : "hover:bg-accent hover:text-accent-foreground"
  }`;

export const TopBar = ({
  folderPicker,
  historyControls,
  layout = "canvas",
  onLayout,
  search,
  onSearch,
  priority,
  onPriority,
  status,
  onStatus,
  tagFilter,
  onTagFilter,
  allTags,
  onAddTask,
  onSettings,
  onTrash,
  onHelp,
  onExport,
  onImport,
  trashCount,
  tasks,
  onOpenTask,
}: TopBarProps) => {
  const android = isAndroidApp();
  const [androidTools, setAndroidTools] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!isDemo()) return;
    headerRef.current?.querySelectorAll<HTMLElement>("button,a,input").forEach((el) => {
      if (!el.getAttribute("aria-label") && el.title) el.setAttribute("aria-label", el.title);
      el.title = "Download the app to use this feature";
      el.setAttribute("aria-disabled", "true");
      if (el instanceof HTMLInputElement) el.readOnly = true;
    });
  }, []);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(0);
  const query = useDeferredValue(search);
  const hits = useMemo(() => (query.trim() ? searchTasks(tasks, query) : []), [tasks, query]);
  const showResults = focused && hits.length > 0;
  const open = (t: Task) => {
    setFocused(false);
    (document.activeElement as HTMLElement | null)?.blur();
    onOpenTask(t);
  };

  return (
    <header
      ref={headerRef}
      data-demo-ui={isDemo() || undefined}
      onPointerOverCapture={(e) => {
        if (!isDemo()) return;
        const button = (e.target as HTMLElement).closest("button");
        if (button) {
          button.title = "Download the app to use this feature";
          button.setAttribute("aria-disabled", "true");
        }
      }}
      onFocusCapture={(e) => {
        if (isDemo() && e.target instanceof HTMLButtonElement) {
          e.target.title = "Download the app to use this feature";
          e.target.setAttribute("aria-disabled", "true");
        }
      }}
      onClickCapture={(e) => {
        if (isDemo() && (e.target as HTMLElement).closest("button,a")) {
          e.preventDefault();
          e.stopPropagation();
          toast.info(
            "Download the app to use this feature. Move, connect and open the sample cards below.",
          );
        }
      }}
      className="workspace-topbar sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-3 py-2.5 sm:px-5 sm:py-3">
        {/* Row 1 — brand, new task, search, settings, help */}
        <div className="workspace-primary-row flex items-center gap-2">
          <a
            data-app-brand
            href={hasNativeUI() ? undefined : "/"}
            aria-label={hasNativeUI() ? "Vellum" : "Vellum home"}
            title={hasNativeUI() ? "Vellum" : "Vellum home"}
            className="flex shrink-0 items-center gap-2 mr-1"
          >
            <LogoMark />
            <span className="hidden lg:inline font-display text-lg font-semibold tracking-tight">
              vellum.
            </span>
          </a>
          <button
            onClick={onAddTask}
            className="workspace-new-note btn-primary h-[2.375rem] shrink-0 px-3 shadow-card"
            title="Add new note"
          >
            <Plus size={18} strokeWidth={2.6} />
            <span className="hidden md:inline">{layout === "notes" ? "New note" : "New note"}</span>
          </button>

          {!android && historyControls}
          {isDemo() && (
            <>
              <button
                aria-label="Undo"
                className="icon-button"
                title="Download the app to use this feature"
              >
                <Undo2 size={16} />
              </button>
              <button
                aria-label="Redo"
                className="icon-button"
                title="Download the app to use this feature"
              >
                <Redo2 size={16} />
              </button>
            </>
          )}
          <div className="workspace-search relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="board-search"
              value={search}
              onChange={(e) => {
                onSearch(e.target.value);
                setActive(0);
              }}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 150)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setFocused(false);
                  e.currentTarget.blur();
                  return;
                }
                if (!hits.length) return;
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => (a + 1) % hits.length);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => (a - 1 + hits.length) % hits.length);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const selectedHit = hits[active] ?? hits[0];
                  if (selectedHit) open(selectedHit.task);
                }
              }}
              placeholder="Search notes, tags, content…"
              className="field h-[2.375rem] pl-9 pr-9"
              aria-label="Search notes"
            />
            {search ? (
              <button
                onClick={() => onSearch("")}
                className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-accent"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            ) : null}
            {showResults ? (
              <div className="absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-xl border border-border bg-popover shadow-float animate-slide-down">
                <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[0.65rem] font-bold uppercase tracking-wide text-muted-foreground">
                  <span>
                    {hits.length} best match{hits.length === 1 ? "" : "es"}
                  </span>
                  {!android && <span className="hidden sm:inline">↑↓ to move · Enter to open</span>}
                </div>
                <ul className="max-h-80 overflow-y-auto p-1">
                  {hits.map((h, i) => (
                    <li key={h.task.id}>
                      <button
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => open(h.task)}
                        className={`flex w-full flex-col gap-0.5 rounded-lg px-3 py-2 text-left transition-colors ${
                          i === active ? "bg-accent text-accent-foreground" : ""
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold">{h.task.title}</span>
                          <span className="ml-auto shrink-0 rounded-full border border-border px-1.5 text-[0.6rem] font-bold uppercase text-muted-foreground">
                            {h.field}
                          </span>
                        </span>
                        <span className="line-clamp-2 text-xs text-muted-foreground">
                          <Highlight hit={h} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <button
            onClick={onSettings}
            className="workspace-settings icon-button shrink-0"
            title="Settings"
          >
            <Settings size={17} />
          </button>
          {!android && !isDemo() && (
            <button
              onClick={() => window.dispatchEvent(new CustomEvent("vellum:open-ai"))}
              className="icon-button shrink-0"
              title="AI Mode"
              aria-label="AI Mode"
            >
              <Sparkles size={17} />
            </button>
          )}
          <button
            onClick={onHelp}
            className="workspace-help icon-button shrink-0"
            title="Help & formatting"
            aria-label="Help & formatting"
          >
            <HelpCircle size={17} />
          </button>
          {android && (
            <button
              className="android-tools-toggle icon-button"
              aria-label="Filters and tools"
              aria-expanded={androidTools}
              onClick={() => setAndroidTools(!androidTools)}
            >
              <SlidersHorizontal size={18} />
              {(priority || status || tagFilter.length > 0) && (
                <i className="android-filter-active" />
              )}
            </button>
          )}
        </div>

        <div className="workspace-view-switch" aria-label="Workspace layout">
          <button aria-pressed={layout === "notes"} onClick={() => onLayout?.("notes")}>
            <BookOpen size={15} />
            <span>Notes</span>
          </button>
          <button aria-pressed={layout === "canvas"} onClick={() => onLayout?.("canvas")}>
            <Network size={15} />
            <span>Canvas</span>
          </button>
          <span>
            {isDemo() ? (
              <>
                <LockKeyhole size={12} /> Full tools shown · download to unlock
              </>
            ) : (
              "Your notes. A different perspective."
            )}
          </span>
        </div>
        {/* Row 2 — filters and data actions */}
        <div
          className="workspace-secondary-row flex items-center gap-1.5 sm:gap-2"
          data-expanded={!android || androidTools}
        >
          <Dropdown label="Priority" icon={<ListFilter size={16} />} active={!!priority}>
            {(close) =>
              PRIORITIES.map((p) => (
                <button
                  key={p.value || "all"}
                  className={menuItemClass(priority === p.value)}
                  onClick={() => {
                    onPriority(p.value);
                    close();
                  }}
                >
                  {p.label}
                </button>
              ))
            }
          </Dropdown>

          <Dropdown label="Status" icon={<ListFilter size={16} />} active={!!status}>
            {(close) =>
              [{ key: "", label: "All statuses" }, ...COLUMNS].map((item) => (
                <button
                  key={item.key || "all"}
                  className={menuItemClass(status === item.key)}
                  onClick={() => {
                    onStatus(item.key);
                    close();
                  }}
                >
                  {item.label}
                </button>
              ))
            }
          </Dropdown>

          <Dropdown label="Tags" icon={<Tags size={16} />} active={tagFilter.length > 0}>
            {() => (
              <>
                <button
                  className={menuItemClass(!tagFilter.length)}
                  onClick={() => onTagFilter([])}
                >
                  All tags
                </button>
                {allTags.length ? (
                  allTags.map((t) => {
                    const selected = tagFilter.includes(t.name);
                    return (
                      <button
                        key={t.name}
                        className={menuItemClass(selected)}
                        onClick={() =>
                          onTagFilter(
                            selected
                              ? tagFilter.filter((n) => n !== t.name)
                              : [...tagFilter, t.name],
                          )
                        }
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="grid size-4 shrink-0 place-items-center rounded border border-border">
                            {selected ? <Check size={12} /> : null}
                          </span>
                          <span className="truncate">{t.name}</span>
                        </span>
                        <span
                          className="size-3.5 shrink-0 rounded-full border border-border"
                          style={{ backgroundColor: t.color }}
                        />
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-2 text-sm text-muted-foreground">No tags yet</p>
                )}
              </>
            )}
          </Dropdown>

          {folderPicker}
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button onClick={onTrash} className="icon-button relative" title="Trash">
              <Trash2 size={17} />
              {trashCount ? (
                <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[0.6rem] font-bold text-destructive-foreground">
                  {trashCount}
                </span>
              ) : null}
            </button>
            <button onClick={onExport} className="icon-button" title="Download board data">
              <Download size={17} />
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="icon-button"
              title="Import .nlm notes or .vlm packages (adds content)"
            >
              <Upload size={17} />
            </button>
            {/* Android providers frequently report custom extensions as binary/text.
                No picker filter on Android; the importer validates document content. */}
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={
                android
                  ? undefined
                  : ".nlm,.vlm,.json,application/vnd.vellum.note,application/vnd.vellum.workspace,application/json"
              }
              aria-label="Choose Vellum files to import"
              className="hidden"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                for (const file of files) await onImport(file);
              }}
            />
          </div>
        </div>

        {android && androidTools && <div className="android-extra-tools">{historyControls}</div>}
        {tagFilter.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {tagFilter.map((name) => {
              const tag = allTags.find((t) => t.name === name);
              return (
                <span
                  key={name}
                  style={tag ? { backgroundColor: tag.color, color: tag.textColor } : undefined}
                  className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 text-[0.7rem] font-semibold text-primary"
                >
                  {name}
                  <button
                    onClick={() => onTagFilter(tagFilter.filter((n) => n !== name))}
                    aria-label={`Remove ${name} filter`}
                    className="opacity-70 transition-opacity hover:opacity-100"
                  >
                    <X size={11} />
                  </button>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
      {android && (
        <AndroidWorkspaceNav layout={layout ?? "notes"} {...(onLayout ? { onLayout } : {})} />
      )}
    </header>
  );
};
