/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { SelectOptionsDialog } from "./SelectOptionsDialog";
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { handleMenuKeys } from "@/lib/menu-navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  FunctionSquare as FunctionIcon,
  ImagePlus,
  Plus,
  Sigma,
  Trash2,
} from "lucide-react";
import { createPortal } from "react-dom";
import { Dropdown } from "@/components/common/Dropdown";
import { FormulaInput } from "@/components/common/FormulaInput";
import { makeColumn, makeRow, makeVariable } from "@/lib/blocks";
import { fileToImageDataUrl } from "@/lib/images";
import {
  cellKey,
  cellRef,
  colLabel,
  computeTable,
  formatStat,
  rangeRef,
  selectionStats,
  variableValue,
} from "@/lib/table-formula";
import type { ColumnType, TableBlock, TableColumn } from "@/types/board";

const COLUMN_TYPES: { id: ColumnType; label: string }[] = [
  { id: "text", label: "Text" },
  { id: "number", label: "Number" },
  { id: "date", label: "Date" },
  { id: "check", label: "Checkbox" },
  { id: "select", label: "Select" },
  { id: "image", label: "Image" },
  { id: "function", label: "Function" },
];

/* ---------------- read-only ---------------- */

export const TableBlockView = ({ block }: { block: TableBlock }) => {
  const calc = useMemo(() => computeTable(block), [block]);
  const variables = block.variables ?? [];

  return (
    <figure className="flex flex-col gap-2">
      {block.name ? <figcaption className="text-sm font-bold">{block.name}</figcaption> : null}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-elevated">
              {block.columns.map((c) => (
                <th
                  key={c.id}
                  className="border-b border-border px-3 py-2 text-left text-xs font-bold uppercase tracking-wide text-muted-foreground"
                >
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                {block.columns.map((c) => {
                  const cell = calc.get(cellKey(r.id, c.id));
                  const v = cell?.display ?? r.cells[c.id] ?? "";
                  return (
                    <td key={c.id} className="px-3 py-2 align-top">
                      {c.type === "check" ? (
                        <input
                          type="checkbox"
                          checked={(r.cells[c.id] ?? "") === "true"}
                          readOnly
                        />
                      ) : c.type === "image" ? (
                        v ? (
                          <img
                            src={v}
                            alt=""
                            loading="eager"
                            decoding="sync"
                            className="h-14 w-20 rounded-md object-cover"
                          />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )
                      ) : (
                        <span
                          className={`${c.type === "number" || cell?.isFormula ? "tabular-nums" : ""} ${
                            cell?.error ? "text-destructive" : ""
                          }`}
                        >
                          {v || "—"}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {variables.length ? (
        <p className="text-xs text-muted-foreground">
          {variables
            .map((v) => {
              const value = variableValue(block, v, calc);
              return `${v.name} = ${value === null ? v.value : formatStat(value)}`;
            })
            .join(" · ")}
        </p>
      ) : null}
    </figure>
  );
};

/* ---------------- editable ---------------- */

const ImageCell = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-1">
      {value ? <img src={value} alt="" className="h-10 w-14 rounded-md object-cover" /> : null}
      <button
        className="icon-button size-7"
        aria-label="Upload cell image"
        onClick={() => input.current?.click()}
      >
        <ImagePlus size={14} />
      </button>
      {value ? (
        <button
          className="icon-button size-7"
          aria-label="Clear image"
          onClick={() => onChange("")}
        >
          <Trash2 size={14} />
        </button>
      ) : null}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            onChange(await fileToImageDataUrl(file, 900));
          } catch {
            /* ignore unreadable file */
          }
        }}
      />
    </div>
  );
};

const ColumnMenu = ({
  column,
  index,
  canDelete,
  onChange,
  onDelete,
  onSelectColumn,
  onManageOptions,
}: {
  column: TableColumn;
  index: number;
  canDelete: boolean;
  onChange: (c: TableColumn) => void;
  onDelete: () => void;
  onSelectColumn: () => void;
  onManageOptions: () => void;
}) => {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  const { style } = useAnchoredMenu(open, toggle, menu, () => setOpen(false), 200, 320, "right");

  return (
    <div
      ref={wrap}
      className="relative"
      onKeyDown={(e) => {
        if (open) handleMenuKeys(e, menu.current, toggle.current, () => setOpen(false));
        else if (e.target === toggle.current && ["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }
      }}
    >
      <button
        onClick={onSelectColumn}
        className="mb-0.5 block w-full text-left text-[0.6rem] font-bold uppercase tracking-wider text-muted-foreground hover:text-primary"
        title="Select whole column"
      >
        {colLabel(index)}
      </button>
      <div className="flex items-center gap-1">
        <input
          value={column.name}
          onChange={(e) => onChange({ ...column, name: e.target.value })}
          className="w-full min-w-24 bg-transparent text-xs font-bold uppercase tracking-wide outline-none"
        />
        <button
          ref={toggle}
          onClick={() => setOpen((o) => !o)}
          aria-label="Column options"
          aria-expanded={open}
          aria-haspopup="menu"
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <ChevronDown size={13} />
        </button>
      </div>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menu}
              role="menu"
              aria-label="Column options menu"
              style={style}
              className="z-[130] rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float"
            >
              <p className="px-2 pb-1 pt-1.5 text-[0.6rem] font-bold uppercase tracking-wide text-muted-foreground">
                Column type
              </p>
              {COLUMN_TYPES.map((t) => (
                <button
                  key={t.id}
                  onClick={() => {
                    onChange({ ...column, type: t.id });
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs ${
                    column.type === t.id
                      ? "bg-primary-soft text-primary"
                      : "hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  {t.label}
                </button>
              ))}
              {column.type === "select" ? (
                <button
                  type="button"
                  className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border px-2 py-2 text-left text-xs font-semibold text-primary hover:bg-accent"
                  onClick={() => {
                    setOpen(false);
                    onManageOptions();
                  }}
                >
                  <Plus size={14} /> Manage select options
                </button>
              ) : null}
              {canDelete ? (
                <button
                  onClick={() => {
                    onDelete();
                    setOpen(false);
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-destructive hover:bg-destructive-soft"
                >
                  <Trash2 size={13} /> Delete column
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};

interface Sel {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

const normalize = (s: Sel) => ({
  top: Math.min(s.r1, s.r2),
  bottom: Math.max(s.r1, s.r2),
  left: Math.min(s.c1, s.c2),
  right: Math.max(s.c1, s.c2),
});

interface Props {
  block: TableBlock;
  onChange: (block: TableBlock) => void;
}

export const TableBlockEditor = ({ block, onChange }: Props) => {
  const variables = block.variables ?? [];
  const calc = useMemo(() => computeTable(block), [block]);
  const [sel, setSel] = useState<Sel>({ r1: 0, c1: 0, r2: 0, c2: 0 });
  const [editing, setEditing] = useState<{ r: number; c: number } | null>(null);
  const dragging = useRef(false);
  const wrap = useRef<HTMLDivElement>(null);
  const [extendSelection, setExtendSelection] = useState(false);
  const [optionsColumnId, setOptionsColumnId] = useState<string | null>(null);
  const optionsColumn = block.columns.find((c) => c.id === optionsColumnId);

  const setCell = useCallback(
    (rowId: string, colId: string, value: string) =>
      onChange({
        ...block,
        rows: block.rows.map((r) =>
          r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: value } } : r,
        ),
      }),
    [block, onChange],
  );

  const bounds = normalize(sel);
  const multi = bounds.top !== bounds.bottom || bounds.left !== bounds.right;

  const selectedChecks = useMemo(() => {
    const checks: { rowId: string; colId: string; checked: boolean }[] = [];
    block.rows.forEach((row, ri) => {
      if (ri < bounds.top || ri > bounds.bottom) return;
      block.columns.forEach((col, ci) => {
        if (ci >= bounds.left && ci <= bounds.right && col.type === "check")
          checks.push({ rowId: row.id, colId: col.id, checked: row.cells[col.id] === "true" });
      });
    });
    return checks;
  }, [block, bounds.top, bounds.bottom, bounds.left, bounds.right]);
  const toggleChecks = useCallback(() => {
    if (!selectedChecks.length) return;
    const checked = !selectedChecks.every((c) => c.checked);
    const ids = new Set(selectedChecks.map((c) => c.rowId + ":" + c.colId));
    onChange({
      ...block,
      rows: block.rows.map((r) => {
        const cells = { ...r.cells };
        for (const col of block.columns)
          if (ids.has(r.id + ":" + col.id)) cells[col.id] = checked ? "true" : "";
        return { ...r, cells };
      }),
    });
  }, [selectedChecks, block, onChange]);

  const focusCell = useCallback((r: number, c: number) => {
    const td = wrap.current?.querySelector<HTMLElement>(`[data-cell="${r}-${c}"]`);
    if (!td) return;
    const inner = td.querySelector<HTMLElement>("input:not([type=file]),button");
    (inner ?? td).focus();
  }, []);

  const moveTo = useCallback(
    (r: number, c: number, extend: boolean) => {
      const rr = Math.max(0, Math.min(block.rows.length - 1, r));
      const cc = Math.max(0, Math.min(block.columns.length - 1, c));
      if (extend) {
        setSel((s) => ({ ...s, r2: rr, c2: cc }));
        wrap.current?.focus({ preventScroll: true });
        return;
      }
      setSel({ r1: rr, c1: cc, r2: rr, c2: cc });
      requestAnimationFrame(() => focusCell(rr, cc));
    },
    [block.rows.length, block.columns.length, focusCell],
  );

  const onCellKey = (e: React.KeyboardEvent<HTMLElement>, ri: number, ci: number) => {
    if (e.defaultPrevented) return;
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") return;
    if (
      (e.key === "Enter" || e.key === " ") &&
      multi &&
      selectedChecks.length &&
      !(e.ctrlKey || e.metaKey || e.altKey)
    ) {
      e.preventDefault();
      e.stopPropagation();
      toggleChecks();
      return;
    }
    const input =
      e.target instanceof HTMLInputElement && e.target.type === "text" ? e.target : null;
    const atStart = !input || (input.selectionStart === 0 && input.selectionEnd === 0);
    const atEnd = !input || input.selectionStart === input.value.length;
    const fromR = e.shiftKey ? sel.r2 : ri;
    const fromC = e.shiftKey ? sel.c2 : ci;
    let to: [number, number] | null = null;
    if (e.key === "Enter") to = [ri + (e.shiftKey ? -1 : 1), ci];
    else if (e.key === "ArrowDown") to = [fromR + 1, fromC];
    else if (e.key === "ArrowUp") to = [fromR - 1, fromC];
    else if (e.key === "ArrowLeft" && (atStart || e.shiftKey)) to = [fromR, fromC - 1];
    else if (e.key === "ArrowRight" && (atEnd || e.shiftKey)) to = [fromR, fromC + 1];
    if (!to) return;
    e.preventDefault();
    if (e.key === "Enter" && ri === block.rows.length - 1 && !e.shiftKey) {
      onChange({ ...block, rows: [...block.rows, makeRow(block.columns)] });
      setSel({ r1: ri + 1, c1: ci, r2: ri + 1, c2: ci });
      setTimeout(() => focusCell(ri + 1, ci), 30);
      return;
    }
    moveTo(to[0], to[1], e.shiftKey && e.key !== "Enter");
  };
  const inSelection = (r: number, c: number) =>
    r >= bounds.top && r <= bounds.bottom && c >= bounds.left && c <= bounds.right;

  const selectedValues = useMemo(() => {
    const out: (number | null)[] = [];
    for (let r = bounds.top; r <= bounds.bottom; r++)
      for (let c = bounds.left; c <= bounds.right; c++) {
        const row = block.rows[r];
        const col = block.columns[c];
        if (!row || !col) continue;
        out.push(calc.get(cellKey(row.id, col.id))?.value ?? null);
      }
    return out;
  }, [bounds.top, bounds.bottom, bounds.left, bounds.right, block.rows, block.columns, calc]);

  const stats = selectionStats(selectedValues);
  const activeRow = block.rows[sel.r1];
  const activeCol = block.columns[sel.c1];
  const activeRaw = activeRow && activeCol ? (activeRow.cells[activeCol.id] ?? "") : "";
  const activeCalc =
    activeRow && activeCol ? calc.get(cellKey(activeRow.id, activeCol.id)) : undefined;

  /* ---- clipboard & delete ---- */
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;

    const onCopy = (e: ClipboardEvent) => {
      if (!el.contains(document.activeElement) && !el.contains(e.target as Node)) return;
      const lines: string[] = [];
      for (let r = bounds.top; r <= bounds.bottom; r++) {
        const cells: string[] = [];
        for (let c = bounds.left; c <= bounds.right; c++) {
          const row = block.rows[r];
          const col = block.columns[c];
          cells.push(row && col ? (calc.get(cellKey(row.id, col.id))?.display ?? "") : "");
        }
        lines.push(cells.join("\t"));
      }
      if (lines.length === 1 && !lines[0]) return;
      e.clipboardData?.setData("text/plain", lines.join("\n"));
      e.preventDefault();
    };

    const onPaste = (e: ClipboardEvent) => {
      if (!el.contains(e.target as Node)) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!text.includes("\t") && !text.includes("\n")) return;
      e.preventDefault();
      const grid = text
        .replace(/\r/g, "")
        .split("\n")
        .map((line) => line.split("\t"));
      const columns = [...block.columns];
      const rows = block.rows.map((r) => ({ ...r, cells: { ...r.cells } }));
      grid.forEach((line, ri) => {
        const rIdx = bounds.top + ri;
        while (rows.length <= rIdx) rows.push(makeRow(columns));
        line.forEach((value, ci) => {
          const cIdx = bounds.left + ci;
          while (columns.length <= cIdx) {
            const col = makeColumn(`Column ${columns.length + 1}`);
            columns.push(col);
            rows.forEach((r) => (r.cells[col.id] = ""));
          }
          rows[rIdx]!.cells[columns[cIdx]!.id] = value;
        });
      });
      onChange({ ...block, columns, rows });
    };

    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document.querySelector('[role="listbox"],[role="menu"],[data-keyboard-menu]') ||
        !el.contains(e.target as Node)
      )
        return;
      const target = e.target as HTMLElement;
      const typing = target.tagName === "INPUT" || target.tagName === "TEXTAREA";
      const many = bounds.top !== bounds.bottom || bounds.left !== bounds.right;
      if (
        many &&
        selectedChecks.length &&
        (e.key === "Enter" || e.key === " ") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        e.stopPropagation();
        toggleChecks();
        return;
      }
      if (!typing && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const dr = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        const dc = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        moveTo(sel.r2 + dr, sel.c2 + dc, e.shiftKey);
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && (!typing || many)) {
        e.preventDefault();
        const rows = block.rows.map((r, ri) => {
          if (ri < bounds.top || ri > bounds.bottom) return r;
          const cells = { ...r.cells };
          for (let c = bounds.left; c <= bounds.right; c++) {
            const col = block.columns[c];
            if (col) cells[col.id] = "";
          }
          return { ...r, cells };
        });
        onChange({ ...block, rows });
      }
    };

    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    el.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      el.removeEventListener("keydown", onKey);
    };
  }, [
    selectedChecks,
    toggleChecks,
    block,
    bounds.top,
    bounds.bottom,
    bounds.left,
    bounds.right,
    calc,
    onChange,
    moveTo,
    sel.r2,
    sel.c2,
  ]);

  useEffect(() => {
    const stop = () => (dragging.current = false);
    window.addEventListener("mouseup", stop);
    return () => window.removeEventListener("mouseup", stop);
  }, []);

  const insertTotal = () => {
    const ref = rangeRef(bounds.top, bounds.left, bounds.bottom, bounds.right);
    const targetRowIdx = bounds.bottom + 1;
    const col = block.columns[bounds.left];
    if (!col) return;
    const rows = block.rows.map((r) => ({ ...r, cells: { ...r.cells } }));
    if (!rows[targetRowIdx]) rows.push(makeRow(block.columns));
    rows[targetRowIdx]!.cells[col.id] = `=SUM(${ref})`;
    onChange({ ...block, rows });
    setSel({ r1: targetRowIdx, c1: bounds.left, r2: targetRowIdx, c2: bounds.left });
  };

  return (
    <div ref={wrap} className="flex flex-col gap-2" tabIndex={-1}>
      <input
        value={block.name}
        onChange={(e) => onChange({ ...block, name: e.target.value })}
        placeholder="Table name"
        className="bg-transparent text-sm font-bold outline-none"
      />

      {/* formula bar */}
      <div className="flex items-center gap-2 rounded-lg border border-border bg-elevated px-2 py-1">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground">
          <FunctionIcon size={13} />
          {activeRow && activeCol ? cellRef(sel.r1, sel.c1) : "—"}
        </span>
        <FormulaInput
          value={activeRaw}
          alwaysFormula={activeCol?.type === "function"}
          onValue={(v) => activeRow && activeCol && setCell(activeRow.id, activeCol.id, v)}
          placeholder="Value, or =SUM(A1:A5) / =B2*rate"
          className="min-w-0 flex-1 bg-transparent font-mono text-xs outline-none"
        />
        {activeCalc?.error ? (
          <span className="shrink-0 text-xs text-destructive">{activeCalc.error}</span>
        ) : activeCalc?.isFormula ? (
          <span className="shrink-0 font-mono text-xs text-primary">= {activeCalc.display}</span>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="vellum-data-table w-full border-collapse text-sm select-none">
          <thead>
            <tr className="bg-elevated">
              <th className="w-9 border-b border-r border-border px-1 py-1 text-[0.6rem] text-muted-foreground" />
              {block.columns.map((c, ci) => (
                <th
                  key={c.id}
                  className="border-b border-r border-border px-2 py-1.5 text-left align-bottom"
                >
                  <ColumnMenu
                    column={c}
                    onManageOptions={() => setOptionsColumnId(c.id)}
                    index={ci}
                    canDelete={block.columns.length > 1}
                    onSelectColumn={() =>
                      setSel({ r1: 0, c1: ci, r2: Math.max(0, block.rows.length - 1), c2: ci })
                    }
                    onChange={(next) =>
                      onChange({
                        ...block,
                        columns: block.columns.map((col) => (col.id === c.id ? next : col)),
                      })
                    }
                    onDelete={() =>
                      onChange({
                        ...block,
                        columns: block.columns.filter((col) => col.id !== c.id),
                      })
                    }
                  />
                </th>
              ))}
              <th className="w-9 border-b border-border px-1">
                <button
                  onClick={() => {
                    const col = makeColumn(`Column ${block.columns.length + 1}`);
                    onChange({
                      ...block,
                      columns: [...block.columns, col],
                      rows: block.rows.map((r) => ({ ...r, cells: { ...r.cells, [col.id]: "" } })),
                    });
                  }}
                  aria-label="Add column"
                  className="rounded-md p-1 text-muted-foreground hover:text-primary"
                >
                  <Plus size={14} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {block.rows.map((r, ri) => (
              <tr key={r.id} className="border-b border-border last:border-0">
                <th
                  onClick={() =>
                    setSel({ r1: ri, c1: 0, r2: ri, c2: Math.max(0, block.columns.length - 1) })
                  }
                  className="w-9 cursor-pointer border-r border-border bg-elevated px-1 text-center text-[0.65rem] font-bold text-muted-foreground hover:text-primary"
                  title="Select whole row"
                >
                  {ri + 1}
                </th>
                {block.columns.map((c, ci) => {
                  const raw = r.cells[c.id] ?? "";
                  const cell = calc.get(cellKey(r.id, c.id));
                  const isEditing = editing?.r === ri && editing.c === ci;
                  const selected = inSelection(ri, ci);
                  const active = sel.r1 === ri && sel.c1 === ci;
                  const shown = isEditing || !cell?.isFormula ? raw : (cell?.display ?? "");
                  return (
                    <td
                      key={c.id}
                      data-cell={`${ri}-${ci}`}
                      tabIndex={-1}
                      onKeyDown={(e) => onCellKey(e, ri, ci)}
                      onMouseDown={(e) => {
                        if (e.shiftKey) {
                          e.preventDefault();
                          setSel((s) => ({ ...s, r2: ri, c2: ci }));
                          (document.activeElement as HTMLElement | null)?.blur();
                          wrap.current?.focus({ preventScroll: true });
                        } else if (extendSelection) {
                          e.preventDefault();
                          setSel((s) => ({ ...s, r2: ri, c2: ci }));
                          wrap.current?.focus({ preventScroll: true });
                        } else if (
                          multi &&
                          inSelection(ri, ci) &&
                          (e.target as HTMLElement).closest('input[type="checkbox"]')
                        ) {
                          // Preserve the range so a click applies one consistent state.
                        } else {
                          dragging.current = true;
                          setSel({ r1: ri, c1: ci, r2: ri, c2: ci });
                        }
                      }}
                      onMouseEnter={() => {
                        if (!dragging.current) return;
                        setSel((s) => ({ ...s, r2: ri, c2: ci }));
                        const act = document.activeElement as HTMLElement | null;
                        if (act && act !== wrap.current && wrap.current?.contains(act)) {
                          act.blur();
                          wrap.current?.focus({ preventScroll: true });
                        }
                        window.getSelection()?.removeAllRanges();
                      }}
                      className={`border-r border-border px-2 py-1 align-middle outline-none ${
                        selected ? "bg-primary-soft" : ""
                      } ${active ? "outline outline-2 -outline-offset-2 outline-[var(--color-primary)]" : ""}`}
                    >
                      {c.type === "check" ? (
                        <input
                          type="checkbox"
                          aria-label={`${c.name}, row ${ri + 1}`}
                          checked={raw === "true"}
                          onClick={(e) => {
                            if (extendSelection) {
                              e.preventDefault();
                              return;
                            }
                            if (multi && inSelection(ri, ci)) {
                              e.preventDefault();
                              toggleChecks();
                            }
                          }}
                          onChange={(e) => {
                            if (!multi && !extendSelection)
                              setCell(r.id, c.id, e.target.checked ? "true" : "");
                          }}
                        />
                      ) : c.type === "select" ? (
                        <Dropdown
                          compact
                          className="min-w-24"
                          label={`${c.name} value`}
                          placeholder="—"
                          value={raw}
                          options={[
                            { value: "", label: "Clear selection" },
                            ...[
                              ...new Set([
                                ...c.options,
                                ...(raw && !c.options.includes(raw) ? [raw] : []),
                              ]),
                            ].map((o) => ({ value: o, label: o })),
                          ]}
                          action={{ label: "Add options", onClick: () => setOptionsColumnId(c.id) }}
                          onChange={(v) => setCell(r.id, c.id, v)}
                        />
                      ) : c.type === "image" ? (
                        <ImageCell value={raw} onChange={(next) => setCell(r.id, c.id, next)} />
                      ) : (
                        <FormulaInput
                          alwaysFormula={c.type === "function"}
                          placeholder={c.type === "function" ? "SUM(A1:A3)" : undefined}
                          type={c.type === "date" && !raw.startsWith("=") ? "date" : "text"}
                          inputMode={c.type === "number" ? "decimal" : undefined}
                          value={shown}
                          onFocus={() => {
                            setEditing({ r: ri, c: ci });
                            if (!dragging.current || !multi)
                              setSel({ r1: ri, c1: ci, r2: ri, c2: ci });
                          }}
                          onBlur={() => setEditing(null)}
                          onValue={(v) => setCell(r.id, c.id, v)}
                          className={`w-full min-w-24 select-text bg-transparent text-sm outline-none ${
                            cell?.error
                              ? "text-destructive"
                              : cell?.isFormula && !isEditing
                                ? "font-semibold tabular-nums text-primary"
                                : ""
                          }`}
                        />
                      )}
                    </td>
                  );
                })}
                <td className="px-1">
                  <button
                    onClick={() =>
                      onChange({ ...block, rows: block.rows.filter((row) => row.id !== r.id) })
                    }
                    aria-label="Delete row"
                    className="rounded-md p-1 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="table-selection-actions">
        <button
          type="button"
          className="btn-ghost"
          aria-pressed={extendSelection}
          onClick={() => setExtendSelection((v) => !v)}
        >
          Select range
        </button>
        {multi && selectedChecks.length > 0 && (
          <button type="button" className="btn-primary" onClick={toggleChecks}>
            {selectedChecks.every((c) => c.checked) ? "Uncheck" : "Check"} {selectedChecks.length}{" "}
            selected
          </button>
        )}
        <span role="status">
          {extendSelection
            ? "Tap a cell to extend the range. Tap Select range again to finish."
            : multi && selectedChecks.length
              ? "Mixed values check all; all checked unchecks all. Enter or Space also works."
              : "Shift + arrows, drag, or Select range to choose cells."}
        </span>
      </div>
      {/* selection summary — the Excel-style status bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border bg-elevated px-2.5 py-1.5 text-xs">
        <span className="font-bold text-muted-foreground">
          {rangeRef(bounds.top, bounds.left, bounds.bottom, bounds.right)}
        </span>
        <span>
          Sum <b className="tabular-nums">{formatStat(stats.sum)}</b>
        </span>
        <span>
          Avg <b className="tabular-nums">{formatStat(stats.average)}</b>
        </span>
        <span>
          Min <b className="tabular-nums">{formatStat(stats.min)}</b>
        </span>
        <span>
          Max <b className="tabular-nums">{formatStat(stats.max)}</b>
        </span>
        <span className="text-muted-foreground">
          {stats.numbers}/{stats.cells} numeric
        </span>
        <button className="btn-ghost ml-auto px-2 py-1 text-xs" onClick={insertTotal}>
          <Sigma size={13} /> Insert total below
        </button>
      </div>

      {/* variables */}
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-elevated p-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Variables
          </span>
          <button
            className="btn-ghost px-2 py-1 text-xs"
            onClick={() =>
              onChange({
                ...block,
                variables: [...variables, makeVariable(`var${variables.length + 1}`, "1")],
              })
            }
          >
            <Plus size={13} /> Add variable
          </button>
        </div>

        {variables.length ? (
          variables.map((v) => {
            const value = variableValue(block, v, calc);
            const numeric = Number(v.value.trim());
            const isPlainNumber = v.value.trim() !== "" && Number.isFinite(numeric);
            return (
              <div key={v.id} className="flex flex-wrap items-center gap-2">
                <input
                  value={v.name}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      variables: variables.map((x) =>
                        x.id === v.id ? { ...x, name: e.target.value } : x,
                      ),
                    })
                  }
                  aria-label="Variable name"
                  className="field w-24 font-mono text-xs"
                />
                <input
                  value={v.value}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      variables: variables.map((x) =>
                        x.id === v.id ? { ...x, value: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="12, =A1*2 or A1:A8"
                  aria-label="Variable value"
                  className="field w-40 font-mono text-xs"
                />
                {isPlainNumber && v.slider ? (
                  <>
                    <input
                      type="range"
                      min={v.min}
                      max={v.max}
                      step={v.step || 0.1}
                      value={numeric}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          variables: variables.map((x) =>
                            x.id === v.id ? { ...x, value: e.target.value } : x,
                          ),
                        })
                      }
                      aria-label={`${v.name} slider`}
                      className="h-1.5 min-w-32 flex-1 accent-[var(--color-primary)]"
                    />
                    {(["min", "max", "step"] as const).map((k) => (
                      <input
                        key={k}
                        type="number"
                        title={k}
                        aria-label={`${v.name} ${k}`}
                        value={v[k]}
                        onChange={(e) =>
                          onChange({
                            ...block,
                            variables: variables.map((x) =>
                              x.id === v.id ? { ...x, [k]: Number(e.target.value) } : x,
                            ),
                          })
                        }
                        className="field w-16 text-xs"
                      />
                    ))}
                  </>
                ) : null}
                <span className="font-mono text-xs text-muted-foreground">
                  = {value === null ? "—" : formatStat(value)}
                </span>
                {isPlainNumber ? (
                  <button
                    className="btn-ghost px-2 py-1 text-xs"
                    onClick={() =>
                      onChange({
                        ...block,
                        variables: variables.map((x) =>
                          x.id === v.id ? { ...x, slider: !x.slider } : x,
                        ),
                      })
                    }
                  >
                    {v.slider ? "Hide range" : "Set range"}
                  </button>
                ) : null}
                <button
                  className="icon-button size-7 text-destructive"
                  aria-label="Delete variable"
                  onClick={() =>
                    onChange({ ...block, variables: variables.filter((x) => x.id !== v.id) })
                  }
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })
        ) : (
          <p className="text-xs text-muted-foreground">
            Name a value once and reuse it everywhere — e.g.{" "}
            <code className="font-mono">rate = 0.2</code> then write{" "}
            <code className="font-mono">=B2*rate</code>. A variable can also hold a range like{" "}
            <code className="font-mono">A1:A8</code> for{" "}
            <code className="font-mono">=SUM(sales)</code>.
          </p>
        )}
      </div>

      {optionsColumn
        ? createPortal(
            <SelectOptionsDialog
              column={optionsColumn}
              onSave={(options) => {
                onChange({
                  ...block,
                  columns: block.columns.map((c) =>
                    c.id === optionsColumn.id ? { ...c, options } : c,
                  ),
                });
                setOptionsColumnId(null);
              }}
              onClose={() => setOptionsColumnId(null)}
            />,
            document.body,
          )
        : null}

      <button
        className="btn-ghost self-start"
        onClick={() => onChange({ ...block, rows: [...block.rows, makeRow(block.columns)] })}
      >
        <Plus size={14} /> Add row
      </button>
    </div>
  );
};
