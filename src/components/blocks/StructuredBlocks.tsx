import { cloneElement, isValidElement, type ReactElement } from "react";
import { StructureVariants } from "./StructureVariants";
import { transformStructure } from "@/lib/structure-transform";
import {
  queueState,
  queueOperation,
  removeQueueCell,
  priorityOrder,
  compactQueueStorage,
} from "@/lib/queue";
import { parseMarkdown } from "@/lib/markdown";
import { DiagramCanvas } from "./DiagramCanvas";
import { EditorSelect } from "./EditorSelect";
import { DiagramStatus } from "./DiagramStatus";
import { StructureIcon } from "./StructureIcon";
import { DiagramAppearanceEditor } from "./DiagramAppearanceEditor";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Modal } from "@/components/board/Modal";
import {
  MARKERS,
  STRUCTURES,
  type ChecklistBlock,
  type DiagramBlock,
  type DiagramNode,
  type StructureKind,
  type FlowShape,
} from "@/types/structured";
import {
  STRUCTURE_NAMES,
  makeDiagram,
  parseDiagram,
  parseChecklist,
  markerSvg,
  defaultAppearance,
  diagramSvg,
  diagramVariantLabel,
  toggleChecklist,
  freshId,
  arrangeDiagram,
  freshVisuals,
} from "@/lib/structured";

export function ChecklistView({
  block,
  onChange,
}: {
  block: ChecklistBlock;
  onChange?: ((b: ChecklistBlock) => void) | undefined;
}) {
  block = parseChecklist(block, block.id);
  return (
    <section className="checklist-block">
      <h3 dangerouslySetInnerHTML={{ __html: parseMarkdown(block.title) }} />
      <div
        role={block.mode === "single" ? "radiogroup" : "group"}
        aria-label={block.title || "Checklist"}
      >
        {block.items.map((item) => (
          <div
            className={`checklist-item ${item.checked && block.strike ? "is-complete" : ""}`}
            key={item.id}
          >
            <button
              type="button"
              role={block.mode === "single" ? "radio" : "checkbox"}
              aria-checked={item.checked}
              aria-label={item.text || "Untitled item"}
              disabled={!onChange}
              onClick={() => onChange?.(toggleChecklist(block, item.id))}
              className="checklist-marker"
              dangerouslySetInnerHTML={{ __html: markerSvg(block.marker, item.checked) }}
            />
            <span dangerouslySetInnerHTML={{ __html: parseMarkdown(item.text) }} />
          </div>
        ))}
      </div>
      {block.progress && (
        <small>
          {block.items.filter((i) => i.checked).length} / {block.items.length} selected
          {!onChange ? " · Read-only" : ""}
        </small>
      )}
    </section>
  );
}
type Tip = { text: string; x: number; y: number; below: boolean };

/** The full text behind the pointer, so shortened cells can still be read. */
function tipFor(target: Element): { text: string; anchor: Element } | null {
  const cell = target.closest("[data-item-key]");
  if (cell) {
    const text = cell.querySelector("text")?.getAttribute("data-full");
    return text ? { text, anchor: cell } : null;
  }
  const node = target.closest("[data-node-id]");
  if (node) {
    const text = node.getAttribute("aria-label")?.replace(/^Node /, "");
    return text ? { text, anchor: node } : null;
  }
  const other = target.closest("[data-full], [data-tip]");
  const text = other?.getAttribute("data-full") ?? other?.getAttribute("data-tip");
  return other && text ? { text, anchor: other } : null;
}

export function DiagramView({
  block,
  onResize,
}: {
  block: DiagramBlock;
  /** Given in editable notes; shows the size control. */
  onResize?: (displayWidth: number) => void;
}) {
  const figure = useRef<HTMLElement>(null),
    viewport = useRef<HTMLDivElement>(null),
    [width, setWidth] = useState<number | undefined>(),
    [tip, setTip] = useState<Tip | null>(null),
    [dragged, setDragged] = useState<number | null>(null);
  const saved = block.appearance?.displayWidth ?? 100;
  const size = dragged ?? saved;
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(Math.round(el.clientWidth));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // A smaller block is the same drawing scaled down, not the cells re-wrapped.
  const svg = useMemo(
    () =>
      diagramSvg(block, undefined, width && Math.round((width * 100) / size)).replace(
        /(<text [^>]*)><title>([^<]*)<\/title>/g,
        '$1 data-full="$2">',
      ),
    [block, width, size],
  );
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [tip]);
  const show = (event: React.PointerEvent) => {
    const found = tipFor(event.target as Element);
    if (!found) return setTip(null);
    const rect = found.anchor.getBoundingClientRect();
    const below = rect.top < 110;
    setTip({
      text: found.text,
      x: Math.max(130, Math.min(window.innerWidth - 130, rect.left + rect.width / 2)),
      y: below ? rect.bottom + 9 : rect.top - 9,
      below,
    });
  };
  const clamp = (n: number) => Math.max(30, Math.min(100, Math.round(n / 5) * 5));
  const resize = (n: number) => {
    if (clamp(n) !== saved) onResize?.(clamp(n));
  };
  /** Drag the corner: the width follows the pointer and is saved on release. */
  const drag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const full = figure.current?.parentElement?.clientWidth;
    const left = figure.current?.getBoundingClientRect().left;
    if (!full || left === undefined) return;
    event.preventDefault();
    let next = saved;
    const move = (e: PointerEvent) => setDragged((next = clamp(((e.clientX - left) / full) * 100)));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setDragged(null);
      resize(next);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  return (
    <figure
      ref={figure}
      className="diagram-block"
      data-kind={block.kind}
      style={{ width: `${size}%`, maxWidth: "100%" }}
      onPointerMove={show}
      onPointerDown={show}
      onPointerLeave={() => setTip(null)}
    >
      <figcaption>
        <span>{block.title}</span>
        <small className="ds-variant-badge">{diagramVariantLabel(block)}</small>
      </figcaption>
      <DiagramStatus block={block} />
      <div
        ref={viewport}
        className="diagram-viewport"
        onDoubleClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {onResize && (
        <div className="ds-size" data-task-find-ui onDoubleClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label="Make smaller"
            disabled={saved <= 30}
            onClick={() => resize(saved - 10)}
          >
            −
          </button>
          <button
            type="button"
            aria-label="Reset size"
            title="Full width"
            onClick={() => resize(100)}
          >
            {size}%
          </button>
          <button
            type="button"
            aria-label="Make bigger"
            disabled={saved >= 100}
            onClick={() => resize(saved + 10)}
          >
            +
          </button>
          <button
            type="button"
            className="ds-grip"
            aria-label="Drag to resize"
            title="Drag to resize"
            onPointerDown={drag}
          >
            ⤡
          </button>
        </div>
      )}
      {tip &&
        createPortal(
          <div
            role="tooltip"
            className="ds-hover-box"
            data-below={tip.below}
            style={{ left: tip.x, top: tip.y }}
          >
            {tip.text}
          </div>,
          document.body,
        )}
    </figure>
  );
}

function Picker({ onPick }: { onPick: (kind: StructureKind | "algorithm") => void }) {
  return (
    <div className="structure-picker">
      <div className="structure-grid">
        {STRUCTURES.map((kind) => (
          <button
            type="button"
            title={STRUCTURE_NAMES[kind]}
            aria-label={STRUCTURE_NAMES[kind]}
            key={kind}
            onClick={() => onPick(kind)}
          >
            <StructureIcon kind={kind} />
            <span className="ds-tooltip">{STRUCTURE_NAMES[kind]}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn-primary algorithm-choice"
        onClick={() => onPick("algorithm")}
      >
        <StructureIcon kind="algorithm" /> Algorithm
      </button>
    </div>
  );
}
export { Picker as StructurePicker };

export function StructuredBlockEditor({
  block,
  onChange,
}: {
  block: ChecklistBlock | DiagramBlock;
  onChange: (b: ChecklistBlock | DiagramBlock) => void;
}) {
  const [creation] = useState(() => freshVisuals.get(block.id));
  const [open, setOpen] = useState(!!creation);
  const [picking, setPicking] = useState(creation === "pick");
  const [draft, setDraft] = useState(block);
  const [raw, setRaw] = useState(false);
  const [source, setSource] = useState("");
  const [error, setError] = useState("");
  const [keepSingle, setKeepSingle] = useState(false);
  const [selected, setSelected] = useState(
    block.type === "checklist" ? "" : (block.nodes[0]?.id ?? ""),
  );
  const [selectedEdge, setSelectedEdge] = useState("");
  const [connect, setConnect] = useState(false);
  const history = useRef<{ past: (typeof draft)[]; future: (typeof draft)[] }>({
    past: [],
    future: [],
  });
  const [historyVersion, setHistoryVersion] = useState(0);
  const [value, setValue] = useState("");
  const [keyValue, setKeyValue] = useState("");
  const [newPriority, setNewPriority] = useState(0);
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("edit");
  const [tab, setTab] = useState<"content" | "type" | "look">("content");
  const [operationMessage, setOperationMessage] = useState("");
  const [confirmation, setConfirmation] = useState<{
    title: string;
    message: string;
    action: () => void;
  } | null>(null);
  const confirmAction = (title: string, message: string, action: () => void) =>
    setConfirmation({ title, message, action });
  const addValue = () => {
    if (draft.type === "checklist" || !value.trim()) return;
    if (draft.kind === "queue") {
      runQueue("enqueue");
      return;
    }
    if (
      draft.values.length >= 150 ||
      (["fixed", "bounded"].includes(draft.options.variant ?? "") &&
        draft.values.length >= (draft.options.capacity ?? 150))
    ) {
      setError("Capacity reached. Remove an item or increase capacity.");
      return;
    }
    update({ ...draft, values: [...draft.values, value] });
    setOperationMessage(
      draft.kind === "stack"
        ? `Pushed ${value} to TOP [${draft.values.length}].`
        : `Added ${value}.`,
    );
    setValue("");
  };
  const addPair = () => {
    if (draft.type === "checklist" || !keyValue.trim() || draft.entries.length >= 150) return;
    if (draft.entries.some((e) => e.key === keyValue)) {
      setError("This key already exists.");
      return;
    }
    update({ ...draft, entries: [...draft.entries, { id: freshId(), key: keyValue, value }] });
    setKeyValue("");
    setValue("");
  };

  useEffect(() => {
    freshVisuals.delete(block.id);
  }, [block.id]);
  const update = (next: typeof draft) => {
    try {
      if (next.type !== "checklist") next = parseDiagram(next, next.id, { allowUnplaced: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid structure data.");
      return false;
    }
    if (next !== draft) {
      history.current.past = [...history.current.past, draft].slice(-60);
      history.current.future = [];
      setHistoryVersion((v) => v + 1);
    }
    setDraft(next);
    setError("");
    setOperationMessage("");
    return true;
  };
  const runQueue = (operation: "enqueue" | "dequeue" | "enqueue-front" | "dequeue-rear") => {
    if (draft.type === "checklist" || draft.kind !== "queue") return;
    try {
      const result = queueOperation(draft, operation, value, newPriority);
      const apply = () => {
        if (update(result.block)) {
          setOperationMessage(result.message);
          if (operation.startsWith("enqueue")) setValue("");
        }
      };
      if (result.overwrite)
        confirmAction(
          "Reuse inactive queue cell?",
          `Cell [${result.overwrite.index}] still stores “${result.overwrite.value}”. Enqueue will replace that inactive value. Other cells stay unchanged.`,
          apply,
        );
      else apply();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Queue operation failed.");
    }
  };
  const changeKind = (kind: StructureKind | "algorithm") => {
    if (draft.type === "checklist" || draft.kind === kind) return;
    const conversion = transformStructure(draft, kind);
    const adopt = (next: DiagramBlock, message: string) => {
      if (update(next)) {
        setSelected(next.nodes[0]?.id ?? "");
        setSelectedEdge("");
        setConnect(false);
        setMobilePane("edit");
        setOperationMessage(message);
        setValue("");
        setKeyValue("");
      }
    };
    if (conversion.compatible) adopt(conversion.block, conversion.message);
    else
      confirmAction(
        "Replace incompatible draft?",
        conversion.message +
          " No data has changed. Continue only to replace this draft with a new example; the saved block stays unchanged until Apply.",
        () =>
          adopt(
            makeDiagram(kind, block.id),
            "Created a new example. Undo can restore your previous draft.",
          ),
      );
  };
  const undo = () => {
    const previous = history.current.past.pop();
    if (previous) {
      history.current.future.push(draft);
      setDraft(previous);
      setError("");
      setHistoryVersion((v) => v + 1);
    }
  };
  const redo = () => {
    const next = history.current.future.pop();
    if (next) {
      history.current.past.push(draft);
      setDraft(next);
      setError("");
      setHistoryVersion((v) => v + 1);
    }
  };
  const start = () => {
    history.current = { past: [], future: [] };
    setHistoryVersion((v) => v + 1);
    setSelected(block.type === "checklist" ? "" : (block.nodes[0]?.id ?? ""));
    setSelectedEdge("");
    setConnect(false);
    setDraft(block);
    setRaw(false);
    setError("");
    setOpen(true);
    setPicking(false);
    setMobilePane("edit");
    setTab("content");
    setOperationMessage("");
  };
  const changeRaw = (next: boolean) => {
    if (next) {
      setSource(JSON.stringify(draft, null, 2));
      setRaw(true);
      setError("");
      return;
    }
    try {
      const parsed =
        draft.type === "checklist"
          ? parseChecklist(JSON.parse(source), block.id)
          : parseDiagram(JSON.parse(source), block.id);
      if (parsed.type !== draft.type) throw Error("Keep the same block type.");
      update(parsed);
      setRaw(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid data.");
    }
  };
  const save = () => {
    try {
      const input = raw ? JSON.parse(source) : draft;
      const parsed =
        draft.type === "checklist"
          ? parseChecklist(input, block.id)
          : parseDiagram(input, block.id);
      if (parsed.type !== draft.type) throw Error("Keep the same block type.");
      onChange(parsed);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Invalid data.");
    }
  };
  const field = (label: string, child: React.ReactNode) => (
    <label className="visual-field" key={label}>
      <span>{label}</span>
      {isValidElement(child) && child.type === EditorSelect
        ? cloneElement(child as ReactElement<{ "aria-label"?: string }>, { "aria-label": label })
        : child}
    </label>
  );
  const textInput = (label: string, v: string, fn: (value: string) => void, enter?: () => void) =>
    field(
      label,
      <input
        className="field"
        value={v}
        onChange={(e) => fn(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && enter) {
            e.preventDefault();
            e.stopPropagation();
            enter();
          }
        }}
      />,
    );
  const checkOption = (label: string, v: boolean, fn: (value: boolean) => void) => (
    <label className="visual-check">
      <input type="checkbox" checked={v} onChange={(e) => fn(e.target.checked)} />
      {label}
    </label>
  );
  const moveItem = <T,>(items: T[], index: number, delta: number) => {
    const next = [...items],
      to = index + delta;
    if (to < 0 || to >= items.length) return next;
    [next[index], next[to]] = [next[to]!, next[index]!];
    return next;
  };
  const diagram = draft.type === "checklist" ? null : draft;
  const edge = diagram?.edges.find((e) => e.id === selectedEdge);
  const activeEdgeId =
    diagram?.kind === "tree"
      ? (diagram.nodes.find((n) => n.id === selectedEdge && n.parentId)?.id ?? "")
      : (edge?.id ?? "");
  const node = activeEdgeId ? undefined : diagram?.nodes.find((n) => n.id === selected);
  const nodeUpdate = (changes: Partial<DiagramNode>) => {
    if (diagram && node)
      update({
        ...diagram,
        nodes: diagram.nodes.map((n) => (n.id === node.id ? { ...n, ...changes } : n)),
      });
  };
  const addNode = (
    shape: FlowShape = "process",
    sibling = false,
    position?: { x: number; y: number },
    parent?: string,
  ) => {
    if (!diagram) return;
    if (diagram.nodes.length >= 100) {
      setError("Use at most 100 nodes in one block.");
      return;
    }
    const n: DiagramNode = {
      id: freshId(),
      label:
        shape === "process"
          ? "Node"
          : shape === "input"
            ? "Input / output"
            : shape[0]!.toUpperCase() + shape.slice(1),
      x: Math.max(
        65,
        Math.min(diagram.width - 65, position?.x ?? 90 + (diagram.nodes.length % 4) * 140),
      ),
      y: Math.max(
        35,
        Math.min(
          diagram.height - 35,
          position?.y ?? 70 + Math.floor(diagram.nodes.length / 4) * 80,
        ),
      ),
      parentId:
        diagram.kind === "tree"
          ? (parent ??
            (node ? (sibling ? node.parentId : node.id) : (diagram.nodes[0]?.id ?? null)))
          : null,
      shape,
    };
    if (diagram.kind === "tree" && sibling && node?.parentId === null) {
      setError("A tree has one root. Add a child instead.");
      return;
    }
    if (!update({ ...diagram, nodes: [...diagram.nodes, n] })) return;
    setSelected(n.id);
    setSelectedEdge("");
  };
  const connectNodes = (from: string, to: string) => {
    if (
      !diagram ||
      from === to ||
      !diagram.nodes.some((n) => n.id === from) ||
      !diagram.nodes.some((n) => n.id === to)
    )
      return false;
    if (diagram.kind !== "tree" && diagram.edges.some((e) => e.from === from && e.to === to)) {
      setError("These nodes are already connected. Select the line to edit it.");
      return false;
    }
    if (diagram.kind === "tree") {
      try {
        return update(
          parseDiagram(
            {
              ...diagram,
              nodes: diagram.nodes.map((n) => (n.id === to ? { ...n, parentId: from } : n)),
            },
            diagram.id,
          ),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "Invalid parent.");
        return false;
      }
    } else if (diagram.edges.length < 250) {
      const id = freshId();
      const ok = update({ ...diagram, edges: [...diagram.edges, { id, from, to, label: "" }] });
      if (ok) {
        setSelectedEdge(id);
        setSelected("");
      }
      return ok;
    } else {
      setError("Use at most 250 connections.");
      return false;
    }
  };
  const deleteNode = (id = node?.id) => {
    if (!diagram || !id) return;
    const ids = new Set([id]);
    if (diagram.kind === "tree") {
      let count = 0;
      do {
        count = ids.size;
        for (const n of diagram.nodes) if (n.parentId && ids.has(n.parentId)) ids.add(n.id);
      } while (count !== ids.size);
    }
    const remove = () => {
      update({
        ...diagram,
        nodes: diagram.nodes.filter((n) => !ids.has(n.id)),
        edges: diagram.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to)),
      });
      setSelected("");
      setSelectedEdge("");
      setOperationMessage(
        `Removed ${ids.size} node${ids.size === 1 ? "" : "s"} and attached connections. Undo is available.`,
      );
    };
    if (ids.size > 1)
      confirmAction(
        "Delete branch?",
        `Delete this branch and its ${ids.size - 1} child nodes?`,
        remove,
      );
    else remove();
  };
  const deleteEdge = (id: string) => {
    if (!diagram) return;
    if (diagram.kind === "tree") {
      deleteNode(id);
      return;
    }
    update({ ...diagram, edges: diagram.edges.filter((e) => e.id !== id) });
    setSelectedEdge("");
    setOperationMessage("Connection removed. Undo is available.");
  };
  const duplicateNode = (id: string) => {
    if (!diagram || diagram.nodes.length >= 100) return;
    const original = diagram.nodes.find((n) => n.id === id);
    if (!original) return;
    const copy = {
      ...original,
      id: freshId(),
      label: original.label + " copy",
      x: Math.min(diagram.width - 65, original.x + 30),
      y: Math.min(diagram.height - 35, original.y + 45),
      parentId: diagram.kind === "tree" ? (original.parentId ?? original.id) : original.parentId,
    };
    update({
      ...diagram,
      nodes: [...diagram.nodes, copy],
      ...(diagram.appearance?.items[id]
        ? {
            appearance: {
              ...diagram.appearance,
              items: {
                ...diagram.appearance.items,
                [copy.id]: { ...diagram.appearance.items[id] },
              },
            },
          }
        : {}),
    });
    setSelected(copy.id);
    setSelectedEdge("");
  };
  const editSelection = (kind: "node" | "edge", id: string) => {
    if (diagram?.kind === "tree" && kind === "edge") kind = "node";
    if (kind === "node") {
      setSelected(id);
      setSelectedEdge("");
    } else {
      setSelected("");
      setSelectedEdge(id);
    }
    setMobilePane("edit");
    setTab("content");
    requestAnimationFrame(() => {
      const label = kind === "node" ? "Node label" : "Connection label / weight";
      const field = [...document.querySelectorAll<HTMLLabelElement>(".visual-form label")].find(
        (el) => el.querySelector("span")?.textContent === label,
      );
      const input = field?.querySelector("input");
      input?.scrollIntoView({ block: "nearest" });
      input?.focus();
      input?.select();
    });
  };
  const valueRow = (v: string, i: number) => {
    if (draft.type === "checklist") return null;
    return (
      <div
        className="visual-item-row"
        key={i}
        data-queue-inactive={draft.kind === "queue" && !queueState(draft).active.includes(i)}
      >
        <input
          className="field"
          aria-label={`Value ${i + 1}`}
          value={v}
          onChange={(e) =>
            update({
              ...draft,
              values: draft.values.map((x, j) => (j === i ? e.target.value : x)),
            })
          }
        />
        {draft.kind === "queue" && draft.options.queueType === "priority" && (
          <input
            key={`${i}:${v}:${draft.options.queuePriorities?.[i] ?? 0}`}
            className="field ds-priority-input"
            type="number"
            aria-label={`Priority ${i + 1}`}
            defaultValue={draft.options.queuePriorities?.[i] ?? 0}
            onBlur={(e) => {
              const priority = +e.target.value;
              if (!Number.isFinite(priority) || Math.abs(priority) > 1000000000) {
                setError("Priority must be a finite number between −1 billion and 1 billion.");
                return;
              }
              const priorities = [...(draft.options.queuePriorities ?? [])];
              priorities[i] = priority;
              update(
                priorityOrder({
                  ...draft,
                  options: {
                    ...draft.options,
                    queuePriorities: priorities,
                  },
                }),
              );
            }}
          />
        )}
        <button
          type="button"
          className="icon-button"
          aria-label={`Move value ${i + 1} up`}
          disabled={!i || draft.kind === "queue"}
          onClick={() => update({ ...draft, values: moveItem(draft.values, i, -1) })}
        >
          ↑
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={`Remove value ${i + 1}`}
          onClick={() =>
            update(
              draft.kind === "queue"
                ? removeQueueCell(draft, i)
                : {
                    ...draft,
                    values: draft.values.filter((_, j) => j !== i),
                  },
            )
          }
        >
          ×
        </button>
      </div>
    );
  };
  return (
    <div className="structured-block-editor" data-structured-editor>
      {block.type === "checklist" ? (
        <ChecklistView block={block} onChange={onChange} />
      ) : (
        <DiagramView
          block={block}
          onResize={(displayWidth) =>
            onChange({
              ...block,
              appearance: { ...(block.appearance ?? defaultAppearance(block.kind)), displayWidth },
            })
          }
        />
      )}
      <button type="button" className="btn-ghost ds-edit" onClick={start}>
        {block.type === "checklist" ? "Edit checklist" : "Edit structure"}
      </button>
      {open &&
        createPortal(
          <Modal
            title={
              picking
                ? "Choose a data structure"
                : `${creation ? "Create / Edit" : "Edit"} ${draft.type === "checklist" ? "checklist" : draft.kind === "algorithm" ? "Algorithm" : STRUCTURE_NAMES[draft.kind]}`
            }
            onClose={() => setOpen(false)}
            baseWidth={picking ? 340 : 1160}
            {...(!picking ? { fixedHeight: 760 } : {})}
            resizable={false}
            headerActions={
              !picking ? (
                <button
                  type="button"
                  className="btn-ghost"
                  aria-pressed={raw}
                  onClick={() => changeRaw(!raw)}
                >
                  {raw ? "Visual" : "Raw"}
                </button>
              ) : null
            }
            footer={
              !picking ? (
                <>
                  <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                  <button type="button" className="btn-primary" onClick={save}>
                    Apply changes
                  </button>
                </>
              ) : undefined
            }
          >
            {picking ? (
              <Picker
                onPick={(kind) => {
                  setDraft(makeDiagram(kind, block.id));
                  setPicking(false);
                }}
              />
            ) : (
              <>
                {error && (
                  <p role="alert" className="visual-error">
                    {error}
                  </p>
                )}
                {raw ? (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Edit the same block as JSON. Invalid data stays here until corrected; nothing
                      changes until Apply.
                    </p>
                    <textarea
                      aria-label="Raw structure data"
                      data-structured-editor
                      className="field visual-raw"
                      value={source}
                      onChange={(e) => setSource(e.target.value)}
                      spellCheck={false}
                    />
                  </>
                ) : (
                  <>
                    <div
                      className="visual-mobile-tabs"
                      role="tablist"
                      aria-label="Structure editor panels"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mobilePane === "edit"}
                        onClick={() => setMobilePane("edit")}
                      >
                        {draft.type !== "checklist" &&
                        ["tree", "graph", "algorithm"].includes(draft.kind)
                          ? "Properties"
                          : "Edit values"}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mobilePane === "preview"}
                        onClick={() => setMobilePane("preview")}
                      >
                        {draft.type !== "checklist" &&
                        ["tree", "graph", "algorithm"].includes(draft.kind)
                          ? "Canvas"
                          : "Live preview"}
                      </button>
                    </div>
                    <div
                      className={`visual-editor ${draft.type !== "checklist" && ["tree", "graph", "algorithm"].includes(draft.kind) ? "visual-node-editor" : ""}`}
                      data-mobile-pane={mobilePane}
                      data-structured-editor
                    >
                      <div className="visual-form">
                        <div className="ds-inspector-heading">
                          <span>PROPERTIES</span>
                          <small>Changes stay in this draft until Apply.</small>
                        </div>
                        {draft.type !== "checklist" &&
                          operationMessage &&
                          !["queue", "stack", "array", "linked-list"].includes(draft.kind) && (
                            <p className="ds-operation-status" role="status">
                              {operationMessage}
                            </p>
                          )}
                        {draft.type !== "checklist" && (
                          <div className="ds-draft-history">
                            <button
                              type="button"
                              className="btn-ghost"
                              disabled={!history.current.past.length}
                              onClick={undo}
                            >
                              Undo type / data change
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              disabled={!history.current.future.length}
                              onClick={redo}
                            >
                              Redo type / data change
                            </button>
                          </div>
                        )}
                        {textInput("Title", draft.title, (title) => update({ ...draft, title }))}
                        {draft.type === "checklist" ? (
                          <>
                            {field(
                              "Selection mode",
                              <EditorSelect
                                className="field"
                                value={draft.mode}
                                onChange={(e) => {
                                  if (
                                    e.target.value === "single" &&
                                    draft.items.filter((i) => i.checked).length > 1
                                  )
                                    setKeepSingle(true);
                                  else
                                    update({
                                      ...draft,
                                      mode: e.target.value as ChecklistBlock["mode"],
                                    });
                                }}
                              >
                                <option value="multiple">Multiple choices</option>
                                <option value="single">Single choice / radio</option>
                              </EditorSelect>,
                            )}
                            {keepSingle && (
                              <div
                                className="visual-notice"
                                role="group"
                                aria-label="Choose selection to keep"
                              >
                                <p>Choose which checked item to keep:</p>
                                {draft.items
                                  .filter((i) => i.checked)
                                  .map((i) => (
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      key={i.id}
                                      onClick={() => {
                                        update({
                                          ...draft,
                                          mode: "single",
                                          items: draft.items.map((x) => ({
                                            ...x,
                                            checked: x.id === i.id,
                                          })),
                                        });
                                        setKeepSingle(false);
                                      }}
                                    >
                                      {i.text}
                                    </button>
                                  ))}
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => setKeepSingle(false)}
                                >
                                  Keep multiple mode
                                </button>
                              </div>
                            )}
                            {field(
                              "Marker shape",
                              <div className="marker-grid">
                                {MARKERS.map((marker) => (
                                  <button
                                    type="button"
                                    key={marker}
                                    aria-pressed={draft.marker === marker}
                                    onClick={() => update({ ...draft, marker })}
                                  >
                                    <span
                                      dangerouslySetInnerHTML={{
                                        __html: markerSvg(marker, draft.marker === marker),
                                      }}
                                    />
                                    {marker}
                                  </button>
                                ))}
                              </div>,
                            )}
                            {checkOption("Show progress", draft.progress, (progress) =>
                              update({ ...draft, progress }),
                            )}
                            {checkOption("Strike completed items", draft.strike, (strike) =>
                              update({ ...draft, strike }),
                            )}
                            <h4>Items</h4>
                            {draft.items.map((item, i) => (
                              <div className="visual-item-row" key={item.id}>
                                <input
                                  className="field"
                                  aria-label={`Item ${i + 1}`}
                                  value={item.text}
                                  onChange={(e) =>
                                    update({
                                      ...draft,
                                      items: draft.items.map((x) =>
                                        x.id === item.id ? { ...x, text: e.target.value } : x,
                                      ),
                                    })
                                  }
                                />
                                <button
                                  type="button"
                                  className="icon-button"
                                  aria-label={`Move item ${i + 1} up`}
                                  disabled={!i}
                                  onClick={() =>
                                    update({ ...draft, items: moveItem(draft.items, i, -1) })
                                  }
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="icon-button"
                                  aria-label={`Move item ${i + 1} down`}
                                  disabled={i === draft.items.length - 1}
                                  onClick={() =>
                                    update({ ...draft, items: moveItem(draft.items, i, 1) })
                                  }
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  className="icon-button"
                                  aria-label={`Delete item ${i + 1}`}
                                  onClick={() =>
                                    update({
                                      ...draft,
                                      items: draft.items.filter((x) => x.id !== item.id),
                                    })
                                  }
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              className="btn-ghost"
                              disabled={draft.items.length >= 500}
                              onClick={() =>
                                update({
                                  ...draft,
                                  items: [
                                    ...draft.items,
                                    { id: freshId(), text: "", checked: false },
                                  ],
                                })
                              }
                            >
                              + Add item
                            </button>
                          </>
                        ) : (
                          <>
                            <div className="ds-tabs" role="tablist" aria-label="Editor sections">
                              {(
                                [
                                  ["content", "Data"],
                                  ["type", "Type"],
                                  ["look", "Look"],
                                ] as const
                              ).map(([id, name]) => (
                                <button
                                  type="button"
                                  role="tab"
                                  key={id}
                                  aria-selected={tab === id}
                                  onClick={() => setTab(id)}
                                >
                                  {name}
                                </button>
                              ))}
                            </div>
                            <div className="ds-tab" data-on={tab === "look"}>
                              <DiagramAppearanceEditor block={draft} onChange={update} />
                              {["queue", "stack", "linked-list", "tree"].includes(draft.kind) &&
                                checkOption(
                                  "Show pointer labels",
                                  draft.options.pointers !== false,
                                  (pointers) =>
                                    update({
                                      ...draft,
                                      options: { ...draft.options, pointers },
                                    }),
                                )}
                            </div>
                            <div className="ds-tab" data-on={tab === "type"}>
                              <div className="ds-kinds" role="group" aria-label="Structure kind">
                                {[...STRUCTURES, "algorithm" as const].map((k) => (
                                  <button
                                    type="button"
                                    key={k}
                                    aria-pressed={draft.kind === k}
                                    onClick={() => changeKind(k)}
                                  >
                                    <StructureIcon kind={k} />
                                    <span>
                                      {k === "algorithm" ? "Algorithm" : STRUCTURE_NAMES[k]}
                                    </span>
                                  </button>
                                ))}
                              </div>
                              <StructureVariants key={draft.kind} block={draft} onChange={update} />
                            </div>
                            <div className="ds-tab" data-on={tab === "content"}>
                              {["array", "queue", "stack", "linked-list"].includes(draft.kind) && (
                                <>
                                  <DiagramStatus block={draft} />
                                  <div className="ds-operation-controls">
                                    {" "}
                                    {textInput(
                                      "New value",
                                      value,
                                      setValue,
                                      draft.kind === "hash-table" ? addPair : addValue,
                                    )}
                                    {draft.kind === "queue" &&
                                      draft.options.queueType === "priority" &&
                                      field(
                                        "New item priority",
                                        <input
                                          className="field"
                                          type="number"
                                          min={-1000000000}
                                          max={1000000000}
                                          value={newPriority}
                                          onChange={(e) => setNewPriority(+e.target.value)}
                                        />,
                                      )}
                                    <div className="visual-actions">
                                      <button
                                        type="button"
                                        className="btn-ghost"
                                        disabled={
                                          !value.trim() ||
                                          (draft.kind !== "queue" &&
                                            (draft.values.length >= 150 ||
                                              (["fixed", "bounded"].includes(
                                                draft.options.variant ?? "",
                                              ) &&
                                                draft.values.length >=
                                                  (draft.options.capacity ?? 150))))
                                        }
                                        onClick={addValue}
                                      >
                                        {draft.kind === "stack"
                                          ? "Push to top"
                                          : draft.kind === "queue"
                                            ? "Enqueue"
                                            : "+ Add value"}
                                      </button>
                                      {["stack", "queue"].includes(draft.kind) && (
                                        <button
                                          type="button"
                                          className="btn-ghost"
                                          disabled={
                                            draft.kind === "queue"
                                              ? queueState(draft).empty
                                              : !draft.values.length
                                          }
                                          onClick={() => {
                                            if (draft.kind === "queue") {
                                              runQueue("dequeue");
                                              return;
                                            }
                                            const removed =
                                              draft.kind === "stack"
                                                ? draft.values.at(-1)
                                                : draft.values[0];
                                            const values =
                                              draft.kind === "stack"
                                                ? draft.values.slice(0, -1)
                                                : draft.values.slice(1);
                                            update({ ...draft, values });
                                            setOperationMessage(
                                              `${draft.kind === "stack" ? "Popped" : "Dequeued"} ${removed ?? ""}. ${values.length ? (draft.kind === "stack" ? `TOP → ${values.at(-1)}` : `FRONT → ${values[0]}`) : "The structure is now empty."}`,
                                            );
                                          }}
                                        >
                                          {draft.kind === "stack" ? "Pop top" : "Dequeue front"}
                                        </button>
                                      )}
                                    </div>
                                    {draft.kind === "queue" &&
                                      draft.options.queueType === "deque" && (
                                        <div className="visual-actions">
                                          <button
                                            type="button"
                                            className="btn-ghost"
                                            disabled={!value.trim()}
                                            onClick={() => runQueue("enqueue-front")}
                                          >
                                            Enqueue front
                                          </button>
                                          <button
                                            type="button"
                                            className="btn-ghost"
                                            disabled={queueState(draft).empty}
                                            onClick={() => runQueue("dequeue-rear")}
                                          >
                                            Dequeue rear
                                          </button>
                                        </div>
                                      )}
                                    <p
                                      role="status"
                                      aria-live="polite"
                                      className="ds-operation-status"
                                    >
                                      {operationMessage}
                                    </p>
                                  </div>
                                  <h4>
                                    {draft.kind === "stack"
                                      ? "Items · bottom to top"
                                      : draft.kind === "queue"
                                        ? "Active items · front to rear"
                                        : "Values in order"}
                                  </h4>
                                  {draft.kind === "queue" ? (
                                    <>
                                      {queueState(draft).empty && (
                                        <p className="ds-variant-hint">
                                          The queue is empty. Enqueue a value or choose an active
                                          range.
                                        </p>
                                      )}
                                      {queueState(draft).active.map((i) =>
                                        valueRow(draft.values[i]!, i),
                                      )}
                                      {draft.values.some(
                                        (_, i) => !queueState(draft).active.includes(i),
                                      ) && (
                                        <details className="queue-hidden-values">
                                          <summary>
                                            Hidden values outside range (
                                            {draft.values.length - queueState(draft).active.length})
                                          </summary>
                                          <p>
                                            These values are not drawn in the queue. Change
                                            Front/Rear to include them again, or edit/remove them
                                            here.
                                          </p>
                                          {draft.values.some(
                                            (v, i) =>
                                              v === "" && !queueState(draft).active.includes(i),
                                          ) && (
                                            <button
                                              type="button"
                                              className="btn-ghost"
                                              onClick={() => {
                                                if (update(compactQueueStorage(draft)))
                                                  setOperationMessage(
                                                    "Removed unused blank cells. Filled values were kept; cell indices were adjusted.",
                                                  );
                                              }}
                                            >
                                              Remove unused blank cells
                                            </button>
                                          )}
                                          {draft.values.map((v, i) =>
                                            queueState(draft).active.includes(i)
                                              ? null
                                              : valueRow(v, i),
                                          )}
                                        </details>
                                      )}
                                    </>
                                  ) : (
                                    draft.values.map(valueRow)
                                  )}
                                  {checkOption(
                                    "Show indices / labels",
                                    draft.options.indices,
                                    (indices) =>
                                      update({ ...draft, options: { ...draft.options, indices } }),
                                  )}
                                  {draft.kind === "linked-list" && (
                                    <>
                                      {checkOption(
                                        "Doubly linked",
                                        draft.options.doubly,
                                        (doubly) =>
                                          update({
                                            ...draft,
                                            options: { ...draft.options, doubly },
                                          }),
                                      )}
                                      {checkOption(
                                        "Circular list",
                                        draft.options.circular,
                                        (circular) =>
                                          update({
                                            ...draft,
                                            options: { ...draft.options, circular },
                                          }),
                                      )}
                                    </>
                                  )}
                                </>
                              )}
                              {draft.kind === "matrix" && (
                                <>
                                  <div className="visual-actions">
                                    {(["Rows", "Columns"] as const).map((s, i) =>
                                      field(
                                        s,
                                        <input
                                          type="number"
                                          className="field"
                                          min={1}
                                          max={20}
                                          value={
                                            i ? (draft.matrix[0]?.length ?? 1) : draft.matrix.length
                                          }
                                          onChange={(e) => {
                                            const size = Math.max(
                                                1,
                                                Math.min(20, Math.round(+e.target.value) || 1),
                                              ),
                                              rows =
                                                draft.options.variant === "square"
                                                  ? size
                                                  : i
                                                    ? draft.matrix.length
                                                    : size,
                                              cols =
                                                draft.options.variant === "square"
                                                  ? size
                                                  : i
                                                    ? size
                                                    : (draft.matrix[0]?.length ?? 1);
                                            const resize = () =>
                                              update({
                                                ...draft,
                                                matrix: Array.from({ length: rows }, (_, r) =>
                                                  Array.from(
                                                    { length: cols },
                                                    (_, c) => draft.matrix[r]?.[c] ?? "0",
                                                  ),
                                                ),
                                              });
                                            if (
                                              rows < draft.matrix.length ||
                                              cols < (draft.matrix[0]?.length ?? 0)
                                            )
                                              confirmAction(
                                                "Resize matrix?",
                                                "Cells outside the new size will be removed from this draft.",
                                                resize,
                                              );
                                            else resize();
                                          }}
                                        />,
                                      ),
                                    )}
                                  </div>
                                  <div
                                    className="matrix-inputs"
                                    style={{
                                      gridTemplateColumns: `repeat(${draft.matrix[0]?.length ?? 1},minmax(64px,1fr))`,
                                    }}
                                  >
                                    {draft.matrix.flatMap((r, ri) =>
                                      r.map((v, ci) => (
                                        <input
                                          className="field"
                                          key={`${ri}:${ci}`}
                                          aria-label={`Row ${ri + 1} column ${ci + 1}`}
                                          value={v}
                                          onChange={(e) =>
                                            update({
                                              ...draft,
                                              matrix: draft.matrix.map((row, rj) =>
                                                row.map((cell, cj) =>
                                                  rj === ri && cj === ci ? e.target.value : cell,
                                                ),
                                              ),
                                            })
                                          }
                                        />
                                      )),
                                    )}
                                  </div>
                                  <div className="visual-actions">
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() =>
                                        update({
                                          ...draft,
                                          matrix: draft.matrix.map((r) => r.map(() => "0")),
                                        })
                                      }
                                    >
                                      Fill zeroes
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() =>
                                        update({
                                          ...draft,
                                          matrix: draft.matrix.map((r, i) =>
                                            r.map((_, j) => (i === j ? "1" : "0")),
                                          ),
                                        })
                                      }
                                    >
                                      Identity
                                    </button>
                                  </div>
                                </>
                              )}
                              {draft.kind === "hash-table" && (
                                <>
                                  {field(
                                    "Bucket count",
                                    <input
                                      type="number"
                                      className="field"
                                      min={1}
                                      max={32}
                                      value={draft.options.buckets}
                                      onChange={(e) =>
                                        update({
                                          ...draft,
                                          options: {
                                            ...draft.options,
                                            buckets: Math.max(
                                              1,
                                              Math.min(32, Math.round(+e.target.value) || 1),
                                            ),
                                          },
                                        })
                                      }
                                    />,
                                  )}
                                  {field(
                                    "Collision strategy",
                                    <EditorSelect
                                      className="field"
                                      value={draft.options.collision ?? "chaining"}
                                      onChange={(e) =>
                                        update({
                                          ...draft,
                                          options: {
                                            ...draft.options,
                                            collision: e.target.value as NonNullable<
                                              DiagramBlock["options"]["collision"]
                                            >,
                                          },
                                        })
                                      }
                                    >
                                      <option value="chaining">
                                        Separate chaining — share a bucket
                                      </option>
                                      <option value="linear">
                                        Linear probing — next free slot
                                      </option>
                                      <option value="quadratic">
                                        Quadratic probing — squared steps
                                      </option>
                                      <option value="double">
                                        Double hashing — second-hash steps
                                      </option>
                                    </EditorSelect>,
                                  )}
                                  <small>
                                    Hash: sum of character codes modulo buckets. Probing stores one
                                    key per slot; increase buckets if placement fails. Duplicate
                                    keys are never silently overwritten.
                                  </small>
                                  {draft.entries.map((entry, i) => (
                                    <div className="visual-item-row" key={entry.id}>
                                      <input
                                        className="field"
                                        aria-label={`Key ${i + 1}`}
                                        value={entry.key}
                                        onChange={(e) =>
                                          update({
                                            ...draft,
                                            entries: draft.entries.map((x) =>
                                              x.id === entry.id ? { ...x, key: e.target.value } : x,
                                            ),
                                          })
                                        }
                                      />
                                      <input
                                        className="field"
                                        aria-label={`Entry value ${i + 1}`}
                                        value={entry.value}
                                        onChange={(e) =>
                                          update({
                                            ...draft,
                                            entries: draft.entries.map((x) =>
                                              x.id === entry.id
                                                ? { ...x, value: e.target.value }
                                                : x,
                                            ),
                                          })
                                        }
                                      />
                                      <button
                                        type="button"
                                        className="icon-button"
                                        aria-label={`Remove entry ${i + 1}`}
                                        onClick={() =>
                                          update({
                                            ...draft,
                                            entries: draft.entries.filter((x) => x.id !== entry.id),
                                          })
                                        }
                                      >
                                        ×
                                      </button>
                                    </div>
                                  ))}
                                  {textInput("New key", keyValue, setKeyValue, addPair)}
                                  {textInput(
                                    "New value",
                                    value,
                                    setValue,
                                    draft.kind === "hash-table" ? addPair : addValue,
                                  )}
                                  <button
                                    type="button"
                                    className="btn-ghost"
                                    disabled={!keyValue || draft.entries.length >= 150}
                                    onClick={addPair}
                                  >
                                    + Add pair
                                  </button>
                                </>
                              )}
                              {["tree", "graph", "algorithm"].includes(draft.kind) && (
                                <>
                                  {draft.kind === "algorithm" ? (
                                    <div className="flow-palette">
                                      {(
                                        [
                                          "start",
                                          "process",
                                          "decision",
                                          "input",
                                          "end",
                                          "note",
                                        ] as const
                                      ).map((shape) => (
                                        <button
                                          type="button"
                                          className="btn-ghost"
                                          key={shape}
                                          onClick={() => addNode(shape)}
                                        >
                                          + {shape}
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() => addNode()}
                                    >
                                      + {draft.kind === "tree" ? "Add child" : "Add node"}
                                    </button>
                                  )}
                                  {field(
                                    "Selected node",
                                    <EditorSelect
                                      className="field"
                                      value={node?.id ?? ""}
                                      onChange={(e) => {
                                        setSelected(e.target.value);
                                        setSelectedEdge("");
                                      }}
                                    >
                                      <option value="" disabled>
                                        No node selected
                                      </option>
                                      {draft.nodes.map((n) => (
                                        <option key={n.id} value={n.id}>
                                          {n.label || "Untitled node"}
                                        </option>
                                      ))}
                                    </EditorSelect>,
                                  )}
                                  {node && (
                                    <>
                                      {textInput("Node label", node.label, (label) =>
                                        nodeUpdate({ label }),
                                      )}
                                      {draft.kind === "algorithm" &&
                                        field(
                                          "Block shape",
                                          <EditorSelect
                                            className="field"
                                            value={node.shape}
                                            onChange={(e) =>
                                              nodeUpdate({ shape: e.target.value as FlowShape })
                                            }
                                          >
                                            {(
                                              [
                                                "start",
                                                "process",
                                                "decision",
                                                "input",
                                                "end",
                                                "note",
                                              ] as const
                                            ).map((shape) => (
                                              <option key={shape} value={shape}>
                                                {shape === "input" ? "Input / output" : shape}
                                              </option>
                                            ))}
                                          </EditorSelect>,
                                        )}
                                      {draft.kind === "tree" &&
                                        field(
                                          "Parent",
                                          <EditorSelect
                                            className="field"
                                            value={node.parentId ?? ""}
                                            onChange={(e) => {
                                              try {
                                                update(
                                                  parseDiagram(
                                                    {
                                                      ...draft,
                                                      nodes: draft.nodes.map((n) =>
                                                        n.id === node.id
                                                          ? {
                                                              ...n,
                                                              parentId: e.target.value || null,
                                                            }
                                                          : n,
                                                      ),
                                                    },
                                                    draft.id,
                                                  ),
                                                );
                                              } catch (e) {
                                                setError(
                                                  e instanceof Error
                                                    ? e.message
                                                    : "Invalid parent.",
                                                );
                                              }
                                            }}
                                          >
                                            <option value="">Root</option>
                                            {draft.nodes
                                              .filter((n) => n.id !== node.id)
                                              .map((n) => (
                                                <option key={n.id} value={n.id}>
                                                  {n.label}
                                                </option>
                                              ))}
                                          </EditorSelect>,
                                        )}
                                      {draft.kind === "tree" && (
                                        <button
                                          type="button"
                                          className="btn-ghost"
                                          onClick={() => addNode("process", true)}
                                        >
                                          + Add sibling
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className="btn-ghost"
                                        onClick={() => deleteNode()}
                                      >
                                        Delete {draft.kind === "tree" ? "node / branch" : "node"}
                                      </button>
                                    </>
                                  )}
                                  <div className="visual-actions">
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      aria-pressed={connect}
                                      onClick={() => {
                                        setConnect(!connect);
                                        setMobilePane("preview");
                                      }}
                                    >
                                      {connect ? "Stop connecting" : "Connect on canvas"}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() => update(arrangeDiagram(draft))}
                                    >
                                      Arrange
                                    </button>
                                  </div>
                                  {draft.kind !== "tree" && (
                                    <>
                                      {checkOption(
                                        "Directed connections",
                                        draft.options.directed,
                                        (directed) =>
                                          update({
                                            ...draft,
                                            options: { ...draft.options, directed },
                                          }),
                                      )}
                                      {checkOption(
                                        "Show edge labels / weights",
                                        draft.options.weights,
                                        (weights) =>
                                          update({
                                            ...draft,
                                            options: { ...draft.options, weights },
                                          }),
                                      )}
                                      {field(
                                        "Selected connection",
                                        <EditorSelect
                                          className="field"
                                          value={edge?.id ?? ""}
                                          onChange={(e) => setSelectedEdge(e.target.value)}
                                        >
                                          <option value="">Choose a connection</option>
                                          {draft.edges.map((e) => (
                                            <option key={e.id} value={e.id}>
                                              {draft.nodes.find((n) => n.id === e.from)?.label} →{" "}
                                              {draft.nodes.find((n) => n.id === e.to)?.label}
                                            </option>
                                          ))}
                                        </EditorSelect>,
                                      )}
                                      {edge && (
                                        <>
                                          {textInput(
                                            "Connection label / weight",
                                            edge.label,
                                            (label) =>
                                              update({
                                                ...draft,
                                                edges: draft.edges.map((e) =>
                                                  e.id === edge.id ? { ...e, label } : e,
                                                ),
                                              }),
                                          )}
                                          <button
                                            type="button"
                                            className="btn-ghost"
                                            onClick={() => {
                                              deleteEdge(edge.id);
                                            }}
                                          >
                                            Delete connection
                                          </button>
                                        </>
                                      )}
                                    </>
                                  )}
                                  <small>
                                    Canvas: {draft.width} × {draft.height} · content is kept inside
                                    its bounds.
                                  </small>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                      <div className="visual-preview">
                        {draft.type === "checklist" ? (
                          <ChecklistView block={draft} onChange={update} />
                        ) : ["tree", "graph", "algorithm"].includes(draft.kind) ? (
                          <DiagramCanvas
                            key={`${draft.id}:${draft.kind}`}
                            block={draft}
                            selected={activeEdgeId ? "" : (node?.id ?? "")}
                            selectedEdge={activeEdgeId}
                            onSelect={(id) => {
                              setSelected(id);
                              setSelectedEdge("");
                            }}
                            onChange={update}
                            connect={connect}
                            onConnect={connectNodes}
                            onEdge={(id) => {
                              setSelectedEdge(id);
                              if (id) setSelected("");
                            }}
                            onToggleConnect={() => setConnect((v) => !v)}
                            onDeleteNode={deleteNode}
                            onDeleteEdge={deleteEdge}
                            onDuplicate={duplicateNode}
                            onEdit={editSelection}
                            onAdd={(shape, position, parent) =>
                              addNode(shape, false, position, parent)
                            }
                            onArrange={() => update(arrangeDiagram(draft))}
                            onUndo={undo}
                            onRedo={redo}
                            canUndo={history.current.past.length > 0}
                            canRedo={history.current.future.length > 0}
                          />
                        ) : (
                          <DiagramView block={draft} />
                        )}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </Modal>,
          document.body,
        )}
      {confirmation &&
        createPortal(
          <Modal
            title={confirmation.title}
            onClose={() => setConfirmation(null)}
            baseWidth={460}
            resizable={false}
            footer={
              <>
                <button type="button" className="btn-ghost" onClick={() => setConfirmation(null)}>
                  Keep draft
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    const action = confirmation.action;
                    setConfirmation(null);
                    action();
                  }}
                >
                  Continue
                </button>
              </>
            }
          >
            <p className="text-sm">{confirmation.message}</p>
          </Modal>,
          document.body,
        )}
    </div>
  );
}
