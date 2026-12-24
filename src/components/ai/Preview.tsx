/** How proposed changes look in the chat. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FilePlus,
  FolderInput,
  LayoutGrid,
  Link2,
  Maximize2,
  Move,
  MoveVertical,
  Palette,
  Pencil,
  Plus,
  Replace,
  SunMoon,
  Trash2,
  Unlink,
  type LucideIcon,
} from "lucide-react";
import { splitAnswers } from "@/lib/ai/answers";
import { systemCopy } from "@/lib/ai/providers";
import { BlockStackView } from "@/components/blocks/BlockStack";
import { blocksToText } from "@/lib/blocks";
import {
  blockTitle,
  build,
  quick,
  replacementTargets,
  type BlockSpec,
  type Operation,
} from "@/lib/ai/protocol";
import { patchText } from "@/lib/ai/notes";
import { replaceInBlock } from "@/lib/ai/replace";
import type { Block, ChartBlock, TableBlock, Task } from "@/types/board";

/** Follows the pointer until it is released; works with mouse and touch. */
export function drag(event: React.PointerEvent, move: (dx: number, dy: number) => void) {
  event.preventDefault();
  const { clientX, clientY } = event;
  const to = (e: PointerEvent) => move(e.clientX - clientX, e.clientY - clientY);
  const stop = () => {
    window.removeEventListener("pointermove", to);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
  };
  window.addEventListener("pointermove", to);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

/** A flashcard table with its answer column covered until asked for. */
function Covered({ spec, show }: { spec: BlockSpec; show: (spec: BlockSpec) => ReactNode }) {
  const [shown, setShown] = useState(false);
  const column =
    spec.type === "table" ? spec.columns.findIndex((c) => /^answers?$/i.test(c.trim())) : -1;
  if (spec.type !== "table" || column < 0) return <>{show(spec)}</>;
  return (
    <>
      <button type="button" className="ai-btn" onClick={() => setShown(!shown)}>
        {shown ? "Hide answers" : "Show answers"}
      </button>
      <div key={String(shown)}>
        {show(
          shown
            ? spec
            : {
                ...spec,
                rows: spec.rows.map((r) => r.map((c, i) => (i === column ? "• • •" : c))),
              },
        )}
      </div>
    </>
  );
}

/** Returns false only when every way of copying failed. */
export async function copy(text: string): Promise<boolean> {
  if (await systemCopy(text)) return true;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    const done = !!document.execCommand?.("copy");
    area.remove();
    return done;
  }
}

export function CopyButton({
  text,
  label = "Copy",
  big = false,
}: {
  text: string;
  label?: string;
  big?: boolean;
}) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  return (
    <button
      type="button"
      className={big ? "ai-copy-big" : "ai-copy"}
      data-state={state}
      onClick={() =>
        void copy(text).then((ok) => {
          setState(ok ? "done" : "failed");
          setTimeout(() => setState(""), 1800);
        })
      }
    >
      {state === "done" ? <Check size={big ? 19 : 13} /> : <Copy size={big ? 19 : 13} />}{" "}
      {state === "done" ? "Copied" : state === "failed" ? "Could not copy" : label}
    </button>
  );
}

/** Very long text is drawn only in part until asked, so it never stalls the screen. */
export function Long({
  text,
  limit = 4000,
  as: Tag = "p",
}: {
  text: string;
  limit?: number;
  as?: "p" | "pre";
}) {
  const [all, setAll] = useState(false);
  if (text.length <= limit) return <Tag>{text}</Tag>;
  return (
    <>
      <Tag>{all ? text : `${text.slice(0, limit)}…`}</Tag>
      <button type="button" className="ai-btn" onClick={() => setAll(!all)}>
        {all ? "Show less" : `Show all ${text.length.toLocaleString("en")} characters`}
      </button>
    </>
  );
}

const COVER = 30;
export const ANSWERS_LABEL = <p className="ai-answers-label">Answers: (drag the bar to reveal)</p>;

/** A box that can be dragged taller, or opened fully with the arrow. With a title it can also
 *  be folded away to one line. */
export function Resizable({
  children,
  className = "",
  title,
  fold,
  covered = false,
  tools,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  /** Only the first line shows until the bar is dragged down. */
  covered?: boolean;
  /** Buttons that sit on the same row as the drag bar. */
  tools?: ReactNode;
  /** "Collapse all" / "Expand all" from above; `n` changes on every press. */
  fold?: { closed: boolean; n: number };
}) {
  const body = useRef<HTMLDivElement>(null);
  const start = covered ? COVER : null;
  const [height, setHeight] = useState<number | null>(start);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const [closed, setClosed] = useState(fold?.closed ?? false);
  useEffect(() => {
    if (fold?.n) setClosed(fold.closed);
  }, [fold?.n, fold?.closed]);
  useEffect(() => {
    const el = body.current!;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 2);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const node of [el, ...el.children]) observer.observe(node);
    return () => observer.disconnect();
  }, [height, open]);
  return (
    <div className={`ai-box ${className}`}>
      {title && (
        <button
          type="button"
          className="ai-box-head"
          aria-expanded={!closed}
          aria-label={`${closed ? "Expand" : "Collapse"} ${title}`}
          onClick={() => setClosed(!closed)}
        >
          <span>{title}</span>
          {closed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>
      )}
      <div
        ref={body}
        hidden={closed}
        className="ai-box-body"
        data-covered={covered && !open}
        style={open ? { maxHeight: "none" } : height ? { height, maxHeight: "none" } : undefined}
      >
        {children}
      </div>
      <div className="ai-box-bar" hidden={closed}>
        {tools}
        <button
          type="button"
          className="ai-grip"
          aria-label="Drag to resize"
          title="Drag to resize · double-click to reset"
          onDoubleClick={() => setHeight(start)}
          onPointerDown={(e) => {
            const el = body.current!;
            const from = el.offsetHeight;
            // Never taller than what is inside.
            const last = el.lastElementChild;
            const full = last
              ? Math.ceil(
                  last.getBoundingClientRect().bottom -
                    el.getBoundingClientRect().top +
                    el.scrollTop,
                )
              : from;
            setOpen(false);
            drag(e, (_, dy) =>
              setHeight(Math.min(full || from, Math.max(covered ? COVER : 48, from + dy))),
            );
          }}
        />
        {(cut || open) && (
          <button
            type="button"
            className="ai-fold"
            aria-expanded={open}
            onClick={() => {
              setOpen(!open);
              setHeight(start);
            }}
          >
            {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {open ? "Collapse" : "Show all"}
          </button>
        )}
      </div>
    </div>
  );
}

const cells = (row: string[]) =>
  `| ${row.map((c) => c.replace(/\|/g, "\\|").replace(/\n/g, " ")).join(" | ")} |`;

/** A table made only for drawing and copying a proposed block. */
const draft = (spec: Extract<BlockSpec, { type: "table" }>, id: string): TableBlock => ({
  id,
  type: "table",
  name: spec.name,
  columns: spec.columns.map((name, i) => ({ id: `c${i}`, name, type: "text", options: [] })),
  rows: spec.rows.map((r, i) => ({
    id: `r${i}`,
    cells: Object.fromEntries(r.map((value, j) => [`c${j}`, value])),
  })),
  variables: [],
});

function chart(spec: Extract<BlockSpec, { type: "chart" }>, tables: TableBlock[]) {
  const named = (name?: string) => (t: { name: string }) =>
    !!name && t.name.toLowerCase() === name.toLowerCase();
  const table = tables.find(named(spec.table)) ?? tables[0];
  if (!table) return null;
  const numeric = (id: string) =>
    table.rows.some((r) => r.cells[id]?.trim() && !Number.isNaN(Number(r.cells[id])));
  const label = table.columns.find(named(spec.label)) ?? table.columns[0];
  const value =
    table.columns.find(named(spec.value)) ??
    table.columns.find((c) => c.id !== label?.id && numeric(c.id)) ??
    table.columns[1];
  if (!label || !value) return null;
  const block: ChartBlock = {
    id: "preview",
    type: "chart",
    kind: spec.kind,
    title: spec.title,
    tableId: table.id,
    labelColumnId: label.id,
    valueColumnId: value.id,
  };
  const rows = [
    [label.name, value.name],
    ...table.rows.map((r) => [r.cells[label.id] ?? "", r.cells[value.id] ?? ""]),
  ];
  return { block, table, rows };
}

/** What the Copy button under a proposed block puts on the clipboard. */
function asText(
  spec: BlockSpec,
  tables: TableBlock[],
  source: (ref: string) => Block | undefined,
): string {
  const table = (rows: string[][]) =>
    [cells(rows[0]!), cells(rows[0]!.map(() => "---")), ...rows.slice(1).map(cells)].join("\n");
  switch (spec.type) {
    case "image":
      return (spec.images?.map((i) => i.caption).join("\n") ?? spec.search) || "";
    case "heading":
    case "text":
      return spec.text;
    case "code":
      return spec.code;
    case "table":
      return table([spec.columns, ...spec.rows]);
    case "checklist":
      return spec.items
        .map((i) =>
          typeof i === "string" ? `- [ ] ${i}` : `- [${i.checked ? "x" : " "}] ${i.text}`,
        )
        .join("\n");
    case "chart": {
      const made = chart(spec, tables);
      return made ? `${spec.title}\n\n${table(made.rows)}` : spec.title;
    }
    case "graph":
      return spec.block.series.map((s) => `y = ${s.expr}`).join("\n");
    case "diagram":
      return blocksToText([spec.block]);
    case "copy": {
      const block = source(spec.id);
      return block ? blocksToText([block]) : "";
    }
  }
}

/** A proposed block drawn by the same code that draws it in a note. */
function Spec({
  spec,
  titles,
  tables,
  source,
}: {
  spec: BlockSpec;
  titles: (ref: string) => string;
  tables: TableBlock[];
  source: (ref: string) => Block | undefined;
}) {
  if (spec.type === "chart") {
    const made = chart(spec, tables);
    return made ? (
      <Note blocks={[made.block]} all={[made.table, made.block]} />
    ) : (
      <p>{spec.title}</p>
    );
  }
  if (spec.type === "copy") {
    const found = source(spec.id);
    return found ? (
      <Note blocks={[found]} all={[...tables, found]} />
    ) : (
      <small>copy of {titles(spec.id)}</small>
    );
  }
  return <Built spec={spec} tables={tables} source={source} />;
}

/** Built once per content, so charts and lists are not remade on every redraw. */
function Built({
  spec,
  tables,
  source,
}: {
  spec: BlockSpec;
  tables: TableBlock[];
  source: (ref: string) => Block | undefined;
}) {
  const key = JSON.stringify(spec);
  const block = useMemo(() => build(spec, [], tables, (ref) => source(ref)!), [key]);
  return <Note blocks={[block]} />;
}

export function Note({ blocks, all }: { blocks: Block[]; all?: Block[] }) {
  return (
    <div className="ai-rendered">
      <BlockStackView blocks={blocks} {...(all ? { all } : {})} />
    </div>
  );
}

const ICONS: Partial<Record<Operation["op"], [LucideIcon, string?]>> = {
  add: [Plus, "new"],
  new_note: [FilePlus, "new"],
  update: [Pencil],
  quick: [Pencil],
  note: [Pencil],
  delete: [Trash2, "gone"],
  delete_note: [Trash2, "gone"],
  tag_delete: [Trash2, "gone"],
  folder_delete: [Trash2, "gone"],
  replace: [Replace],
  move: [MoveVertical],
  place: [Move],
  folder: [FolderInput],
  folder_rename: [Pencil],
  connect: [Link2],
  disconnect: [Unlink],
  arrange: [LayoutGrid],
  tag_color: [Palette],
  size: [Maximize2],
  theme: [SunMoon],
};

/** One proposed change, led by an icon that says what kind it is. */
export function Change({ op, text }: { op: Operation; text: string }) {
  const removes = op.op === "quick" && op.do === "remove_items";
  const [Icon, tone] = removes ? [Trash2, "gone"] : (ICONS[op.op] ?? [Pencil]);
  return (
    <span className="ai-what" data-tone={tone}>
      <Icon size={15} />
      <span>{text.replace(/^[^\p{L}\p{N}“"]+\s*/u, "")}</span>
    </span>
  );
}

/** What a small change leaves behind, or the block that will be removed. */
function Result({
  op,
  source,
  done,
}: {
  op: Operation;
  source: (ref: string) => Block | undefined;
  done: boolean;
}) {
  if (op.op === "quick") {
    const old = source(op.id);
    const next = old ? (done ? old : quick(old, op)) : undefined;
    return next && typeof next !== "string" ? (
      <Resizable className="ai-change">
        <Note blocks={[next]} />
      </Resizable>
    ) : null;
  }
  if (op.op === "delete") {
    const old = source(op.id);
    return old ? (
      <Resizable className="ai-change ai-gone">
        <Note blocks={[old]} />
      </Resizable>
    ) : null;
  }
  if (op.op === "tag_color")
    return (
      <div className="ai-tags">
        {op.tags.map((t) => (
          <span key={t.name} style={{ background: t.color, color: t.textColor }}>
            {t.name}
          </span>
        ))}
      </div>
    );
  return null;
}

/** Names for short ids, taken when the reply arrives so they stay right afterwards. */
export function labels(
  operations: Operation[],
  notes: Task[],
  map: Record<string, string>,
  /** Name the note in each line only when several notes are open. */
  several: boolean,
) {
  const note = (ref: string) => notes.find((t) => t.id === map[ref]);
  const name = (ref: string) => note(ref)?.title || "Untitled";
  const block = (ref: string) => {
    const [n, b] = ref.split(".");
    const found = note(n!)?.blocks.find((x) => x.id === map[ref]);
    const where = several ? ` in “${name(n!)}”` : "";
    return `block ${b!.slice(1)}${found ? ` (${blockTitle(found)})` : ""}${where}`;
  };
  const place = (op: { after?: string; before?: string; position?: string; note?: string }) =>
    op.after
      ? ` after ${block(op.after)}`
      : op.before
        ? ` before ${block(op.before)}`
        : `${op.note ? ` in “${name(op.note)}”` : ""}${op.position === "start" ? " at the top" : " at the end"}`;
  const titles = (list: string[]) =>
    list.includes("all") ? "all notes" : list.map((ref) => `“${name(ref)}”`).join(", ");
  return operations.map((op) => {
    switch (op.op) {
      case "add":
        return `+ Add${place(op)}`;
      case "update":
        return `✎ Edit ${block(op.id)}`;
      case "delete":
        return `− Delete ${block(op.id)}`;
      case "replace": {
        const refs = replacementTargets(
          op,
          map,
          Object.keys(map).filter((r) => r.includes(".")),
        );
        const hits = refs.reduce((sum, ref) => {
          const found = note(ref.split(".")[0]!)?.blocks.find((b) => b.id === map[ref]);
          return sum + (found ? replaceInBlock(found, op).count : 0);
        }, 0);
        const scope =
          op.from || op.to
            ? ` in blocks ${op.from?.split(".b")[1] ?? 1} to ${op.to?.split(".b")[1] ?? "the end"}`
            : "";
        return `⇄ Replace “${op.find}” with “${op.with}”${scope} · ${hits} match${hits === 1 ? "" : "es"}`;
      }
      case "quick": {
        const what =
          op.do === "append"
            ? `Add to`
            : op.do === "check"
              ? `${op.checked ? "Tick" : "Clear"} ${op.items === "all" ? "all items" : op.items.join(", ")} in`
              : op.do === "sort"
                ? `Sort ${op.by ? `by ${op.by} ` : ""}`
                : `Remove ${op.match.join(", ")} from`;
        const added =
          op.do === "append"
            ? `: ${[op.text, ...(op.items ?? []), ...(op.rows ?? []).map((r) => r.join(" | "))].filter(Boolean).join(", ")}`
            : "";
        return `✎ ${what} ${block(op.id)}${added}`;
      }
      case "note":
        return `✎ ${titles(op.notes)}: ${patchText(op)}`;
      case "delete_note":
        return `− Move to Trash: ${titles(op.notes)}`;
      case "place":
        return `⇥ Move ${titles(op.notes)} ${
          op.near
            ? `${{ left: "to the left of", right: "to the right of", top: "above", bottom: "below" }[op.near.where]} “${name(op.near.of)}”`
            : op.side === "center"
              ? "to the centre"
              : `to the ${op.side}`
        }`;
      case "move":
        return `↕ Move ${block(op.id)}${place(op)}`;
      case "new_note":
        return `+ New note “${op.title}”`;
      case "connect":
        return `⟶ Connect “${name(op.from)}” to “${name(op.to)}”`;
      case "disconnect":
        return `⨯ Disconnect “${name(op.from)}” and “${name(op.to)}”`;
      case "tag_color":
        return `◐ New colour for ${op.tags.length} tag${op.tags.length === 1 ? "" : "s"}`;
      case "tag_delete":
        return `− Delete ${op.tags.length === 1 ? `the tag “${op.tags[0]}”` : `${op.tags.length} tags: ${op.tags.join(", ")}`}`;
      case "folder":
        return op.notes.length
          ? `▣ Move ${titles(op.notes)} to ${op.folder ? `folder “${op.folder}”` : "Unfiled"}`
          : `▣ New folder “${op.folder}”`;
      case "folder_rename":
        return `✎ Rename folder “${op.from}” to “${op.to}”`;
      case "folder_delete":
        return `− Delete folder “${op.folder}” (its notes are kept)`;
      case "size":
        return `▢ Make ${titles(op.notes)} ${op.size}`;
      case "theme":
        return `◐ Switch to the ${op.mode} theme`;
      case "arrange":
        return `▦ Arrange canvas · ${op.groups ? `${op.groups.length} groups: ${op.groups.map((g) => g.map(name).join(", ")).join(" | ")}` : `${op.layout} layout`}`;
    }
  });
}

export function Changes({
  operations,
  names,
  blockName,
  existing,
  source,
  done = false,
  skipped = [],
  onToggle,
}: {
  /** Unticked changes and blocks, and how to tick them (only before applying). */
  skipped?: string[] | undefined;
  onToggle?: (key: string) => void;
  /** Already applied, so the blocks on screen include the change. */
  done?: boolean;
  operations: Operation[];
  names: string[];
  blockName: (ref: string) => string;
  /** Tables already in the notes, which a proposed chart may draw from. */
  existing: TableBlock[];
  source: (ref: string) => Block | undefined;
}) {
  const tables = [
    ...operations.flatMap((op, i) =>
      "blocks" in op
        ? op.blocks.flatMap((b, j) => (b.type === "table" ? [draft(b, `t${i}.${j}`)] : []))
        : [],
    ),
    ...existing,
  ];
  const total = operations.reduce((n, op) => n + ("blocks" in op ? op.blocks.length || 1 : 1), 0);
  const [fold, setFold] = useState({ closed: false, n: 0 });
  const cards = operations.reduce((n, op) => n + ("blocks" in op ? op.blocks.length : 0), 0);
  return (
    <>
      {total > 1 && (
        <small className="ai-count">
          {total} changes. Untick any you don&apos;t want, then Apply.
        </small>
      )}
      {cards > 1 && (
        <div className="ai-fold-all">
          {[true, false].map((closed) => (
            <button
              type="button"
              className="ai-link"
              key={String(closed)}
              onClick={() => setFold((f) => ({ closed, n: f.n + 1 }))}
            >
              {closed ? "Collapse all" : "Expand all"}
            </button>
          ))}
        </div>
      )}
      {operations.map((op, i) => {
        const blocks = "blocks" in op ? op.blocks : [];
        const draw = (spec: BlockSpec) => (
          <Spec spec={spec} titles={blockName} tables={tables} source={source} />
        );
        const tick = (key: string, what: string) =>
          onToggle && total > 1 ? (
            <label className="ai-include">
              <input
                type="checkbox"
                checked={!skipped.includes(key)}
                onChange={() => onToggle(key)}
              />{" "}
              {what}
            </label>
          ) : null;
        return (
          <div
            key={i}
            className={`ai-group ai-g-${op.op}`}
            style={{ animationDelay: `${Math.min(i, 8) * 140}ms` }}
          >
            <Change
              op={op}
              text={`${names[i] ?? op.op}${blocks.length > 1 ? ` · ${blocks.length} blocks` : ""}`}
            />
            {!blocks.length && tick(`${i}`, "Include this change")}
            <Result op={op} source={source} done={done} />
            {blocks.map((spec, j) => {
              const kind =
                (spec.type === "diagram"
                  ? spec.block.kind.replace("-", " ").replace(/^./, (c) => c.toUpperCase())
                  : spec.type.charAt(0).toUpperCase() + spec.type.slice(1)) + " block";
              const split = spec.type === "text" ? splitAnswers(spec.text) : null;
              // The "Answers" line itself is replaced by the label on the covered box.
              const before = split ? split[0].split("\n").slice(0, -1).join("\n").trim() : "";
              return (
                <div key={j} className="ai-block" data-skipped={skipped.includes(`${i}.${j}`)}>
                  {tick(`${i}.${j}`, "Include this block")}
                  {(!split || before) && (
                    <Resizable className={`ai-change ai-${op.op}`} title={kind} fold={fold}>
                      {split && spec.type === "text" ? (
                        draw({ ...spec, text: before })
                      ) : (
                        <Covered spec={spec} show={draw} />
                      )}
                    </Resizable>
                  )}
                  {split && spec.type === "text" && (
                    <Resizable className={`ai-change ai-${op.op}`} title={kind} fold={fold} covered>
                      {ANSWERS_LABEL}
                      {draw({ ...spec, text: split[1] })}
                    </Resizable>
                  )}
                  <CopyButton text={asText(spec, tables, source)} />
                </div>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
