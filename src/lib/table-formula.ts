/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/**
 * Spreadsheet behaviour for table blocks.
 *
 * Cells starting with "=" are formulas. They can use:
 *   - cell references: A1, B2
 *   - ranges inside functions: SUM(A1:A8), AVERAGE(B2:B9)
 *   - table variables (defined per table, optionally with a slider range)
 *   - every function of the maths engine (sin, sqrt, integral, sum(…), IF, …)
 */

import { ExprError, evaluate } from "./mathexpr";
import type { TableBlock, TableColumn, TableRow, TableVariable } from "@/types/board";

export interface CellCalc {
  /** What the user sees in read-only mode. */
  display: string;
  /** Numeric value, or null when the cell isn't a number. */
  value: number | null;
  isFormula: boolean;
  error?: string;
}

export type TableCalc = Map<string, CellCalc>;

export const cellKey = (rowId: string, colId: string) => `${rowId}|${colId}`;

/** 0 -> A, 25 -> Z, 26 -> AA */
export const colLabel = (index: number): string => {
  let n = index;
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
};

export const colIndexFromLabel = (label: string): number => {
  let n = 0;
  for (const ch of label.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

export const cellRef = (rowIndex: number, colIndex: number) =>
  `${colLabel(colIndex)}${rowIndex + 1}`;

const REF = /\b([A-Za-z]{1,3})([0-9]{1,5})\b/g;
const RANGE = /\b([A-Za-z]{1,3})([0-9]{1,5})\s*:\s*([A-Za-z]{1,3})([0-9]{1,5})\b/g;

export const numberFrom = (raw: string): number | null => {
  const clean = raw.replace(/[\s,%$€£]/g, "");
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
};

const formatNumber = (n: number): string => {
  if (!Number.isFinite(n)) return "—";
  const rounded = Math.round(n * 1e10) / 1e10;
  if (Number.isInteger(rounded)) return String(rounded);
  return String(Number(rounded.toFixed(6)));
};

const expandRanges = (src: string): string =>
  src.replace(RANGE, (_m, c1: string, r1: string, c2: string, r2: string) => {
    const a = colIndexFromLabel(c1);
    const b = colIndexFromLabel(c2);
    const t = Number(r1) - 1;
    const u = Number(r2) - 1;
    const refs: string[] = [];
    for (let c = Math.min(a, b); c <= Math.max(a, b); c++)
      for (let r = Math.min(t, u); r <= Math.max(t, u); r++) refs.push(cellRef(r, c));
    return refs.join(",") || "0";
  });

const substituteVariables = (src: string, variables: TableVariable[], depth = 0): string => {
  if (depth > 5 || !variables.length) return src;
  let changed = false;
  const out = src.replace(/\b[A-Za-z_][A-Za-z0-9_]*\b/g, (word) => {
    const v = variables.find((x) => x.name && x.name.toLowerCase() === word.toLowerCase());
    if (!v) return word;
    changed = true;
    const def = v.value.trim() || "0";
    return RANGE.test(def) || /^[A-Za-z]{1,3}[0-9]{1,5}$/.test(def) ? ` ${def} ` : `(${def})`;
  });
  RANGE.lastIndex = 0;
  return changed ? substituteVariables(out, variables, depth + 1) : out;
};

/** Evaluates every cell of a table, resolving references and catching cycles. */
export const computeTable = (block: TableBlock): TableCalc => {
  const calc: TableCalc = new Map();
  const visiting = new Set<string>();
  const variables = block.variables ?? [];

  const colAt = (i: number): TableColumn | undefined => block.columns[i];
  const rowAt = (i: number): TableRow | undefined => block.rows[i];

  const valueOfRef = (ref: string): number | undefined => {
    const m = /^([A-Za-z]{1,3})([0-9]{1,5})$/.exec(ref);
    if (!m) return undefined;
    const col = colAt(colIndexFromLabel(m[1]!));
    const row = rowAt(Number(m[2]) - 1);
    if (!col || !row) return 0;
    return cellOf(row, col).value ?? 0;
  };

  const lookup = (name: string): number | undefined => {
    const asRef = valueOfRef(name);
    if (asRef !== undefined) return asRef;
    return undefined;
  };

  const cellOf = (row: TableRow, col: TableColumn): CellCalc => {
    const key = cellKey(row.id, col.id);
    const cached = calc.get(key);
    if (cached) return cached;

    const raw = (row.cells[col.id] ?? "").trim();
    let result: CellCalc;

    const asFormula = raw.startsWith("=") || (col.type === "function" && raw !== "");
    if (asFormula) {
      if (visiting.has(key)) {
        result = { display: "#CYCLE", value: null, isFormula: true, error: "Circular reference" };
        calc.set(key, result);
        return result;
      }
      visiting.add(key);
      try {
        const prepared = expandRanges(
          substituteVariables(raw.startsWith("=") ? raw.slice(1) : raw, variables),
        );
        const value = evaluate(prepared, lookup);
        result = Number.isFinite(value)
          ? { display: formatNumber(value), value, isFormula: true }
          : { display: "#NUM", value: null, isFormula: true, error: "Result is not a number" };
      } catch (err) {
        result = {
          display: "#ERR",
          value: null,
          isFormula: true,
          error: err instanceof ExprError || err instanceof Error ? err.message : "Bad formula",
        };
      } finally {
        visiting.delete(key);
      }
    } else {
      result = {
        display: raw,
        value: col.type === "check" ? (raw === "true" ? 1 : 0) : numberFrom(raw),
        isFormula: false,
      };
    }

    calc.set(key, result);
    return result;
  };

  block.rows.forEach((row) => block.columns.forEach((col) => cellOf(row, col)));
  return calc;
};

/** Value of a table variable (its definition may itself be a formula). */
export const variableValue = (
  block: TableBlock,
  v: TableVariable,
  calc: TableCalc,
): number | null => {
  const def = v.value.trim();
  if (!def) return null;
  const direct = numberFrom(def);
  if (direct !== null) return direct;
  try {
    const prepared = expandRanges(substituteVariables(def, block.variables ?? []));
    const value = evaluate(prepared, (name) => {
      const m = /^([A-Za-z]{1,3})([0-9]{1,5})$/.exec(name);
      if (!m) return undefined;
      const col = block.columns[colIndexFromLabel(m[1]!)];
      const row = block.rows[Number(m[2]) - 1];
      if (!col || !row) return 0;
      return calc.get(cellKey(row.id, col.id))?.value ?? 0;
    });
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
};

export interface SelectionStats {
  cells: number;
  numbers: number;
  sum: number;
  average: number;
  min: number;
  max: number;
}

export const selectionStats = (values: (number | null)[]): SelectionStats => {
  const nums = values.filter((n): n is number => n !== null && Number.isFinite(n));
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
    cells: values.length,
    numbers: nums.length,
    sum,
    average: nums.length ? sum / nums.length : 0,
    min: nums.length ? Math.min(...nums) : 0,
    max: nums.length ? Math.max(...nums) : 0,
  };
};

export const formatStat = formatNumber;

/** Reference of a range like "A1:B4" for the formula helpers. */
export const rangeRef = (r1: number, c1: number, r2: number, c2: number): string =>
  `${cellRef(Math.min(r1, r2), Math.min(c1, c2))}:${cellRef(Math.max(r1, r2), Math.max(c1, c2))}`;

/** Shift relative cell references (Excel fill). "$" locks a column or row. */
export const shiftRefs = (formula: string, dr: number, dc: number): string =>
  formula.replace(
    /(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,5})\b(?!\s*\()/g,
    (m, lc: string, c: string, lr: string, r: string) => {
      const ci = lc ? colIndexFromLabel(c) : colIndexFromLabel(c) + dc;
      const ri = lr ? Number(r) : Number(r) + dr;
      if (ci < 0 || ri < 1) return m;
      return `${lc}${colLabel(ci)}${lr}${ri}`;
    },
  );
