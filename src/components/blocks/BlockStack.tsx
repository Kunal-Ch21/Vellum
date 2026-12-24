import { StructuredBoundary } from "./StructuredBoundary";
import { makeDiagram, freshVisuals } from "@/lib/structured";
import type { StructureKind } from "@/types/structured";
import { ChecklistView, DiagramView, StructuredBlockEditor } from "./StructuredBlocks";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { editorAnchor } from "@/lib/editor-anchor";
import { isAndroidApp } from "@/lib/android-storage";
import { NoteTextField } from "./NoteTextField";
import { EditorSelect } from "./EditorSelect";
import { Suspense, lazy, memo, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Code2, GripVertical, Plus, Trash2 } from "lucide-react";
import { BlockPalette } from "./BlockPalette";
import { AskAi } from "@/components/ai/AskAi";
import { ImageGroupEditor, ImageGroupView } from "./ImageGroup";
import { TableBlockEditor, TableBlockView } from "./TableBlockEditor";
import { makeBlock } from "@/lib/blocks";
import { CODE_LANGUAGES, highlightCode, parseMarkdown } from "@/lib/markdown";
import type {
  Block,
  BlockType,
  ChartBlock,
  CodeBlock,
  GraphBlock,
  ImageBlock,
  TableBlock,
} from "@/types/board";

/* Charts pull in the charting library — only load it when a chart exists. */
const ChartView = lazy(() =>
  import("./ChartBlockView").then((m) => ({ default: m.ChartBlockView })),
);
const ChartEditor = lazy(() =>
  import("./ChartBlockView").then((m) => ({ default: m.ChartBlockEditor })),
);

const GraphView = lazy(() =>
  import("./GraphBlockView").then((m) => ({ default: m.GraphBlockView })),
);
const GraphEditor = lazy(() =>
  import("./GraphBlockView").then((m) => ({ default: m.GraphBlockEditor })),
);

const ChartFallback = () => (
  <div className="h-56 animate-pulse rounded-xl border border-border bg-elevated" />
);

/* ---------------- read-only stack ---------------- */

const BlockView = memo(
  ({
    block,
    blocks,
    onChange,
  }: {
    block: Block;
    blocks: Block[];
    onChange?: ((blocks: Block[]) => void) | undefined;
  }) => {
    switch (block.type) {
      case "checklist":
        return (
          <StructuredBoundary
            block={block}
            onChange={
              onChange
                ? (next) => onChange(blocks.map((b) => (b.id === next.id ? next : b)))
                : undefined
            }
          >
            <ChecklistView
              block={block}
              onChange={
                onChange
                  ? (next) => onChange(blocks.map((b) => (b.id === next.id ? next : b)))
                  : undefined
              }
            />
          </StructuredBoundary>
        );
      case "structure":
      case "algorithm":
        return (
          <StructuredBoundary
            block={block}
            onChange={
              onChange
                ? (next) => onChange(blocks.map((b) => (b.id === next.id ? next : b)))
                : undefined
            }
          >
            <DiagramView block={block} />
          </StructuredBoundary>
        );
      case "heading":
        return block.text ? <h3 className="text-base font-bold">{block.text}</h3> : null;
      case "text":
        return block.text ? (
          <div
            className="md-body"
            dangerouslySetInnerHTML={{ __html: parseMarkdown(block.text) }}
          />
        ) : null;
      case "code":
        return (
          <section className="overflow-hidden rounded-lg border border-border bg-elevated">
            <header className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">
              <Code2 size={14} />
              {CODE_LANGUAGES.find((item) => item.value === block.language)?.label ?? "Plain text"}
            </header>
            <pre className="task-code-view overflow-x-auto p-3 font-mono text-xs leading-relaxed">
              <code
                dangerouslySetInnerHTML={{ __html: highlightCode(block.code, block.language) }}
              />
            </pre>
          </section>
        );
      case "image":
        return <ImageGroupView block={block} />;
      case "table":
        return <TableBlockView block={block} />;
      case "chart":
        return (
          <Suspense fallback={<ChartFallback />}>
            <ChartView block={block} blocks={blocks} />
          </Suspense>
        );
      case "graph":
        return (
          <Suspense fallback={<ChartFallback />}>
            <GraphView block={block} blocks={blocks} />
          </Suspense>
        );
      default:
        return null;
    }
  },
);
BlockView.displayName = "BlockView";

export const BlockStackView = ({
  blocks,
  onChange,
  all,
}: {
  /** Blocks charts and graphs may read from, when not all of them are shown. */
  all?: Block[];
  blocks: Block[];
  onChange?: ((blocks: Block[]) => void) | undefined;
}) => {
  if (!blocks.length) return null;
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((b) => (
        <BlockView key={b.id} block={b} blocks={all ?? blocks} onChange={onChange} />
      ))}
    </div>
  );
};

/* ---------------- editor ---------------- */

interface RowProps {
  block: Block;
  blocks: Block[];
  index: number;
  dragging: boolean;
  onChange: (block: Block) => void;
  onGrab: (index: number, e: React.PointerEvent) => void;
  onRemove: (id: string) => void;
}

interface BlockDrag {
  from: number;
  to: number;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

const BlockRow = memo(
  ({ block, blocks, index, dragging, onChange, onGrab, onRemove }: RowProps) => (
    <div
      data-block-row
      data-block-id={block.id}
      data-block-type={block.type}
      data-block-index={index}
      className={`rounded-xl border bg-card p-3 transition-[border-color,box-shadow] ${
        dragging ? "pointer-events-none invisible border-primary" : "border-border"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5">
          <button
            className="grid size-7 cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-accent active:cursor-grabbing"
            aria-label="Drag to reorder block"
            title="Drag to move"
            onPointerDown={(e) => onGrab(index, e)}
          >
            <GripVertical size={15} />
          </button>
          <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted-foreground">
            {block.type}
          </span>
        </span>
        <div className="flex items-center gap-1">
          <button
            className="icon-button text-destructive"
            aria-label="Delete block"
            onClick={() => onRemove(block.id)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {block.type === "heading" ? (
        <input
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
          placeholder="Section heading"
          className="w-full bg-transparent text-base font-bold outline-none"
        />
      ) : block.type === "text" ? (
        <NoteTextField
          value={block.text}
          onChange={(text) => onChange({ ...block, text })}
          onCommand={(type, remaining) => {
            if (type !== "ask-ai" && !remaining.trim()) {
              const replacement = makeBlock(type);
              onChange({ ...replacement, id: block.id });
            } else {
              onChange({ ...block, text: remaining });
              setTimeout(
                () =>
                  window.dispatchEvent(
                    new CustomEvent("vellum:insert-block", { detail: { after: block.id, type } }),
                  ),
                0,
              );
            }
          }}
        />
      ) : block.type === "code" ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            Language
            <EditorSelect
              aria-label="Code language"
              value={block.language || "text"}
              onChange={(event) => onChange({ ...block, language: event.target.value })}
              className="max-w-48"
            >
              {CODE_LANGUAGES.map((language) => (
                <option key={language.value} value={language.value}>
                  {language.label}
                </option>
              ))}
            </EditorSelect>
          </div>
          <textarea
            value={block.code}
            onChange={(event) => onChange({ ...block, code: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              event.preventDefault();
              const field = event.currentTarget;
              const start = field.selectionStart;
              const end = field.selectionEnd;
              const next = `${block.code.slice(0, start)}  ${block.code.slice(end)}`;
              onChange({ ...block, code: next });
              requestAnimationFrame(() => field.setSelectionRange(start + 2, start + 2));
            }}
            rows={8}
            spellCheck={false}
            placeholder="Write or paste code…"
            className="field resize-y whitespace-pre font-mono text-xs leading-relaxed"
          />
        </div>
      ) : block.type === "checklist" || block.type === "structure" || block.type === "algorithm" ? (
        <StructuredBoundary block={block} onChange={onChange}>
          <StructuredBlockEditor block={block} onChange={onChange} />
        </StructuredBoundary>
      ) : block.type === "image" ? (
        <ImageGroupEditor block={block} onChange={(b: ImageBlock) => onChange(b)} />
      ) : block.type === "table" ? (
        <TableBlockEditor block={block} onChange={(b: TableBlock) => onChange(b)} />
      ) : block.type === "graph" ? (
        <Suspense fallback={<ChartFallback />}>
          <GraphEditor block={block} blocks={blocks} onChange={(b: GraphBlock) => onChange(b)} />
        </Suspense>
      ) : (
        <Suspense fallback={<ChartFallback />}>
          <ChartEditor block={block} blocks={blocks} onChange={(b: ChartBlock) => onChange(b)} />
        </Suspense>
      )}
    </div>
  ),
  (a, b) =>
    a.block === b.block &&
    a.index === b.index &&
    a.dragging === b.dragging &&
    a.onChange === b.onChange &&
    a.onGrab === b.onGrab &&
    a.onRemove === b.onRemove &&
    (!["chart", "graph"].includes(a.block.type) || a.blocks === b.blocks),
);
BlockRow.displayName = "BlockRow";

interface StackProps {
  slashFirst?: boolean;
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
}

const InsertGap = ({
  onAdd,
  onReveal,
  visible = false,
  touchMode,
}: {
  onAdd: () => void;
  onReveal: () => void;
  visible?: boolean;
  touchMode: boolean;
}) => (
  <div
    data-insert-gap
    className={`group relative -my-1.5 flex h-3 items-center justify-center ${visible ? "insert-gap-visible" : ""}`}
  >
    <div className="absolute inset-x-6 h-px bg-primary opacity-0 transition-opacity group-hover:opacity-50" />
    <button
      onClick={() => {
        onReveal();
        onAdd();
      }}
      aria-label="Add block here"
      title="Add block here"
      className="block-insert-button relative z-10 grid size-6 scale-75 place-items-center rounded-full bg-primary text-primary-foreground opacity-0 shadow-card transition-all group-hover:scale-100 group-hover:opacity-100 focus-visible:scale-100 focus-visible:opacity-100"
    >
      <Plus size={14} strokeWidth={2.6} />
    </button>
  </div>
);

export const BlockStackEditor = memo(({ blocks, onChange, slashFirst = false }: StackProps) => {
  const android = isAndroidApp();
  const [palette, setPalette] = useState(false);
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [visibleInsertAt, setVisibleInsertAt] = useState<number | null>(null);
  const [drag, setDrag] = useState<BlockDrag | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [paletteAnchor, setPaletteAnchor] = useState<DOMRect | null>(null);
  const touchMode =
    typeof window !== "undefined" && window.matchMedia("(hover: none), (pointer: coarse)").matches;

  /* Ctrl+Enter (or Cmd+Enter) opens the command menu anywhere in the editor. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.defaultPrevented) {
        const target = e.target as HTMLElement;
        if (!listRef.current?.contains(target)) return;
        e.preventDefault();
        e.stopPropagation();
        const row = target.closest<HTMLElement>("[data-block-index]");
        setInsertAt(row ? Number(row.dataset["blockIndex"]) + 1 : blocks.length);
        setPaletteAnchor(editorAnchor(target));
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [blocks.length]);

  /** Where an "Ask AI" answer will go, while its box is open. */
  const [asking, setAsking] = useState<number | null>(null);
  const add = useCallback(
    (type: BlockType | "ask-ai", kind?: StructureKind) => {
      if (type === "ask-ai") {
        setAsking(insertAt ?? blocks.length);
        setPalette(false);
        setInsertAt(null);
        setReplaceId(null);
        return;
      }
      const next = [...blocks];
      const replacement = makeBlock(type);
      if (kind && replacement.type === "structure") {
        Object.assign(replacement, makeDiagram(kind, replacement.id));
        freshVisuals.set(replacement.id, "edit");
      }
      const replaceIndex = replaceId ? next.findIndex((b) => b.id === replaceId) : -1;
      if (replaceIndex >= 0) next.splice(replaceIndex, 1, replacement);
      else next.splice(insertAt ?? next.length, 0, replacement);
      setReplaceId(null);
      onChange(next);
      setPalette(false);
      setInsertAt(null);
      const index = replaceIndex >= 0 ? replaceIndex : (insertAt ?? next.length - 1);
      requestAnimationFrame(() =>
        listRef.current
          ?.querySelector<HTMLElement>(
            `[data-block-index="${index}"] input,[data-block-index="${index}"] textarea`,
          )
          ?.focus(),
      );
    },
    [blocks, onChange, insertAt, replaceId],
  );

  useEffect(() => {
    const insert = (event: Event) => {
      const { after, type } = (event as CustomEvent).detail;
      const index = blocks.findIndex((b) => b.id === after);
      if (index < 0) return;
      const next = [...blocks];
      if (type === "ask-ai") return setAsking(index + 1);
      next.splice(index + 1, 0, makeBlock(type));
      onChange(next);
    };
    window.addEventListener("vellum:insert-block", insert);
    return () => window.removeEventListener("vellum:insert-block", insert);
  }, [blocks, onChange]);
  const update = useCallback(
    (next: Block) => onChange(blocks.map((b) => (b.id === next.id ? next : b))),
    [blocks, onChange],
  );

  /* Pointer-based dragging works the same for mouse, pen and touch. */
  const grab = useCallback(
    (from: number, e: React.PointerEvent) => {
      e.preventDefault();
      const row = e.currentTarget.closest<HTMLElement>("[data-block-row]");
      if (!row) return;
      const rect = row.getBoundingClientRect();
      e.currentTarget.setPointerCapture(e.pointerId);
      let to = from;
      const base = {
        from,
        to,
        x: e.clientX,
        y: e.clientY,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
      };
      setDrag(base);
      const targetFor = (y: number) => {
        const rows = Array.from(
          listRef.current?.querySelectorAll<HTMLElement>("[data-block-row]") ?? [],
        );
        let idx = rows.length - 1;
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i]!.getBoundingClientRect();
          if (y < r.top + r.height / 2) {
            idx = i;
            break;
          }
        }
        return idx;
      };
      const onMove = (ev: PointerEvent) => {
        to = targetFor(ev.clientY);
        setDrag((current) =>
          current ? { ...current, to, x: ev.clientX, y: ev.clientY } : current,
        );
        const edge = 60;
        if (ev.clientY < edge) window.scrollBy(0, -12);
        const scroller = listRef.current?.closest(".overflow-y-auto, .overflow-auto");
        if (scroller) {
          const r = scroller.getBoundingClientRect();
          if (ev.clientY < r.top + edge) scroller.scrollTop -= 12;
          else if (ev.clientY > r.bottom - edge) scroller.scrollTop += 12;
        }
      };
      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        setDrag(null);
        if (to !== from) {
          const next = [...blocks];
          const [item] = next.splice(from, 1);
          next.splice(to, 0, item!);
          onChange(next);
        }
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [blocks, onChange],
  );

  const openAt = (i: number) => {
    const buttons = listRef.current?.querySelectorAll<HTMLElement>("[data-insert-gap] button");
    setPaletteAnchor(
      buttons?.[i]?.getBoundingClientRect() ?? listRef.current?.getBoundingClientRect() ?? null,
    );
    setInsertAt(i);
    setPalette(true);
  };

  const remove = useCallback(
    (id: string) => onChange(blocks.filter((b) => b.id !== id)),
    [blocks, onChange],
  );

  const rowHandlers = useRef({ update, grab, remove });
  rowHandlers.current = { update, grab, remove };
  const changeRow = useCallback((b: Block) => rowHandlers.current.update(b), []);
  const grabRow = useCallback(
    (i: number, e: React.PointerEvent) => rowHandlers.current.grab(i, e),
    [],
  );
  const removeRow = useCallback((id: string) => rowHandlers.current.remove(id), []);
  const draggedBlock = drag ? blocks[drag.from] : undefined;

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      if (listRef.current?.contains(event.target as Node)) return;
      setVisibleInsertAt(null);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, []);

  return (
    <div
      ref={listRef}
      className={`note-flow-editor flex flex-col gap-3 ${slashFirst ? "is-slash-first" : ""}`}
      onPointerDownCapture={(event) => {
        if (event.pointerType === "mouse") return;
        const target = event.target as HTMLElement;
        if (target.closest("[data-insert-gap]")) return;
        const row = target.closest<HTMLElement>("[data-block-index]");
        const index = row ? Number(row.dataset["blockIndex"]) + 1 : null;
        setVisibleInsertAt(index !== null && Number.isFinite(index) ? index : null);
      }}
    >
      {blocks.length ? (
        blocks.map((b, i) => (
          <div key={b.id} className="contents">
            {drag && drag.to === i && drag.from > i ? (
              <div className="drop-placeholder" style={{ height: drag.height }}>
                Drop block here
              </div>
            ) : !drag ? (
              <InsertGap
                visible={visibleInsertAt === i}
                touchMode={touchMode}
                onReveal={() => setVisibleInsertAt(i)}
                onAdd={() => openAt(i)}
              />
            ) : null}
            <BlockRow
              block={b}
              blocks={blocks}
              index={i}
              dragging={drag?.from === i}
              onChange={changeRow}
              onGrab={grabRow}
              onRemove={removeRow}
            />
            {drag && drag.to === i && drag.from < i ? (
              <div className="drop-placeholder" style={{ height: drag.height }}>
                Drop block here
              </div>
            ) : null}
          </div>
        ))
      ) : slashFirst ? null : (
        <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
          Nothing here yet. Press <kbd className="font-bold">Ctrl</kbd> +{" "}
          <kbd className="font-bold">Enter</kbd> to add text, images, a table, a chart or a graph.
        </p>
      )}

      {blocks.length ? (
        <InsertGap
          visible={visibleInsertAt === blocks.length}
          touchMode={touchMode}
          onReveal={() => setVisibleInsertAt(blocks.length)}
          onAdd={() => openAt(blocks.length)}
        />
      ) : null}

      {!slashFirst && (
        <button className="btn-ghost self-start" onClick={() => openAt(blocks.length)}>
          <Plus size={14} /> {android ? "Add block" : "Add block (Ctrl+Enter)"}
        </button>
      )}
      {android && slashFirst && (
        <button
          type="button"
          className="android-add-block btn-ghost"
          onClick={() => openAt(blocks.length)}
        >
          <Plus size={16} /> Add block
        </button>
      )}
      {slashFirst && (
        <div className={`notion-tail ${android && !blocks.length ? "android-empty-writing" : ""}`}>
          <NoteTextField
            value=""
            onChange={(text) => {
              const b = makeBlock("text");
              if (b.type === "text") {
                onChange([...blocks, { ...b, text }]);
                requestAnimationFrame(() =>
                  listRef.current
                    ?.querySelector<HTMLTextAreaElement>(
                      `[data-block-index="${blocks.length}"] textarea`,
                    )
                    ?.focus(),
                );
              }
            }}
            onCommand={(type) =>
              type === "ask-ai" ? setAsking(blocks.length) : onChange([...blocks, makeBlock(type)])
            }
          />
        </div>
      )}

      {asking !== null && (
        <AskAi
          blocks={blocks}
          onClose={() => setAsking(null)}
          onInsert={(made) =>
            onChange([...blocks.slice(0, asking), ...made, ...blocks.slice(asking)])
          }
        />
      )}
      {palette ? (
        <BlockPalette
          anchor={paletteAnchor}
          onPick={add}
          onClose={() => {
            setPalette(false);
            setInsertAt(null);
            setReplaceId(null);
          }}
        />
      ) : null}

      {drag && draggedBlock
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[100] origin-top-left rotate-1 scale-[1.02] opacity-95 shadow-float"
              style={{
                left: drag.x - drag.offsetX,
                top: drag.y - drag.offsetY,
                width: drag.width,
              }}
            >
              <BlockRow
                block={draggedBlock}
                blocks={blocks}
                index={drag.from}
                dragging={false}
                onChange={() => undefined}
                onGrab={() => undefined}
                onRemove={() => undefined}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
});
