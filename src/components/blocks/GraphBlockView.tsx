import { ColorPicker } from "@/components/common/ColorPicker";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff, Home, Plus, Sigma, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { FormulaInput } from "@/components/common/FormulaInput";
import { Dropdown } from "@/components/common/Dropdown";
import { GRAPH_COLORS, makeGraphVariable, makeSeries } from "@/lib/blocks";
import {
  ExprError,
  compile,
  evaluate,
  freeVariables,
  integrate,
  nthDerivative,
  type Lookup,
} from "@/lib/mathexpr";
import { cellKey, computeTable, variableValue } from "@/lib/table-formula";
import type { Block, GraphBlock, GraphSeries, TableBlock } from "@/types/board";

const MARGIN = { l: 42, r: 12, t: 12, b: 24 };

interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

/** Variables a graph can use: its own sliders plus every table variable in the task. */
const buildValues = (block: GraphBlock, blocks: Block[]): Map<string, number> => {
  const map = new Map<string, number>();
  blocks
    .filter((b): b is TableBlock => b.type === "table")
    .forEach((table) => {
      const calc = computeTable(table);
      (table.variables ?? []).forEach((v) => {
        const value = variableValue(table, v, calc);
        if (v.name && value !== null) map.set(v.name.toLowerCase(), value);
      });
    });
  block.variables.forEach((v) => {
    if (v.name.trim()) map.set(v.name.trim().toLowerCase(), v.value);
  });
  return map;
};

const buildLookup = (block: GraphBlock, blocks: Block[]): Lookup => {
  const map = buildValues(block, blocks);
  return (name) => map.get(name.toLowerCase());
};

/** Strip "y =" or "f(t) =" prefixes; returns the body and the variable named in f(t), if any. */
export const splitExpr = (expr: string): { body: string; declared: string | null } => {
  const fn = expr.match(/^\s*[a-z]\w*\s*\(\s*([a-z]\w*)\s*\)\s*=(?!=)/i);
  if (fn) return { body: expr.slice(fn[0].length), declared: fn[1]!.toLowerCase() };
  return { body: expr.replace(/^\s*y\s*=(?!=)/i, ""), declared: null };
};

export interface SeriesVars {
  /** The variable the curve is plotted against (horizontal axis). */
  variable: string;
  /** Every candidate that could be the horizontal-axis variable. */
  candidates: string[];
  /** Names used in the formula that have no value (no slider/table variable). */
  missing: string[];
}

/** Detect variables in a function: known names (sliders, table variables) are values; the rest are candidates. */
export const seriesVars = (s: GraphSeries, known: Set<string>): SeriesVars => {
  const { body, declared } = splitExpr(s.expr);
  const free = freeVariables(body).filter((n) => !known.has(n));
  const chosenPref = (s.variable ?? "").toLowerCase();
  let variable = "x";
  if (declared && !known.has(declared)) variable = declared;
  else if (chosenPref && !known.has(chosenPref) && (free.includes(chosenPref) || !free.length))
    variable = chosenPref;
  else if (free.includes("x")) variable = "x";
  else if (free.length) variable = free[0]!;
  const candidates = Array.from(new Set([variable, ...free]));
  return { variable, candidates, missing: free.filter((n) => n !== variable) };
};

const usedAxisVars = (block: GraphBlock, known: Set<string>): Set<string> =>
  new Set(
    block.series.filter((s) => s.kind === "function").map((s) => seriesVars(s, known).variable),
  );

export const nextSliderName = (block: GraphBlock, known: Set<string>): string | null => {
  const taken = new Set(block.variables.map((v) => v.name.trim().toLowerCase()).filter(Boolean));
  usedAxisVars(block, known).forEach((name) => taken.add(name));
  for (let code = 97; code <= 122; code++) {
    const name = String.fromCharCode(code);
    if (!taken.has(name)) return name;
  }
  return null;
};

const niceStep = (span: number): number => {
  const raw = span / 8;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.abs(raw) || 1)));
  const norm = raw / mag;
  const step = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
  return step * mag;
};

const fmtTick = (n: number): string => {
  const r = Math.round(n * 1e6) / 1e6;
  if (Math.abs(r) >= 10000 || (Math.abs(r) > 0 && Math.abs(r) < 0.001)) return r.toExponential(1);
  return String(r);
};

const tablePoints = (series: GraphSeries, blocks: Block[]): { x: number; y: number }[] => {
  const table = blocks.find((b): b is TableBlock => b.type === "table" && b.id === series.tableId);
  if (!table || !series.xColumnId || !series.yColumnId) return [];
  const calc = computeTable(table);
  return table.rows
    .map((r, i) => ({
      x: calc.get(cellKey(r.id, series.xColumnId!))?.value ?? i + 1,
      y: calc.get(cellKey(r.id, series.yColumnId!))?.value ?? NaN,
    }))
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
};

type Fn = (x: number) => number;

const safe =
  (f: Fn): Fn =>
  (x) => {
    try {
      return f(x);
    } catch {
      return NaN;
    }
  };

const derivOf =
  (f: Fn): Fn =>
  (x) => {
    const h = Math.max(1e-5, Math.abs(x) * 1e-5);
    return (f(x + h) - f(x - h)) / (2 * h);
  };

const bisect = (f: Fn, a: number, b: number): number | null => {
  let fa = f(a);
  if (!Number.isFinite(fa)) return null;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (!Number.isFinite(fm)) return null;
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return (a + b) / 2;
};

export interface KeyPoint {
  x: number;
  y: number;
  kind: "root" | "max" | "min";
}

/** Roots and turning points of f visible in [x0, x1]. */
const findKeyPoints = (f: Fn, x0: number, x1: number, spanY: number): KeyPoint[] => {
  const n = 400;
  const out: KeyPoint[] = [];
  const d = derivOf(f);
  let px = x0;
  let py = f(px);
  // Last sample with a non-zero slope, so a sample landing exactly on a turning point isn't skipped.
  let dpx = x0;
  let pd = d(px);
  for (let i = 1; i <= n && out.length < 40; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = f(x);
    const dy = d(x);
    if (Number.isFinite(y) && Number.isFinite(py) && Math.abs(y - py) < spanY * 4) {
      if (y === 0) out.push({ x, y: 0, kind: "root" });
      else if (Math.sign(y) !== Math.sign(py) && py !== 0) {
        const r = bisect(f, px, x);
        if (r !== null && Math.abs(f(r)) < spanY * 0.01) out.push({ x: r, y: 0, kind: "root" });
      }
      if (
        Number.isFinite(dy) &&
        Number.isFinite(pd) &&
        Math.sign(dy) !== Math.sign(pd) &&
        pd !== 0 &&
        dy !== 0
      ) {
        const r = bisect(d, dpx, x);
        if (r !== null) {
          const fy = f(r);
          if (Number.isFinite(fy)) out.push({ x: r, y: fy, kind: pd > 0 ? "max" : "min" });
        }
      }
    }
    px = x;
    py = y;
    if (dy !== 0 || !Number.isFinite(dy)) {
      pd = dy;
      dpx = x;
    }
  }
  return out;
};

const round = (n: number) => {
  const r = Math.round(n * 1e4) / 1e4;
  return Object.is(r, -0) ? 0 : r;
};

export const DEFAULT_GRAPH_HEIGHT = 300;
export const GRAPH_SIZES: { label: string; value: number | null }[] = [
  { label: "Auto", value: null },
  { label: "Small", value: 220 },
  { label: "Medium", value: 380 },
  { label: "Large", value: 520 },
  { label: "Huge", value: 700 },
];

export const GraphCanvas = ({
  block,
  blocks,
  onViewport,
  height: heightProp = 280,
}: {
  block: GraphBlock;
  blocks: Block[];
  onViewport?: (v: Viewport) => void;
  height?: number;
}) => {
  const height = block.viewHeight ?? heightProp;
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [local, setLocal] = useState<Viewport>({
    xMin: block.xMin,
    xMax: block.xMax,
    yMin: block.yMin,
    yMax: block.yMax,
  });
  const [trace, setTrace] = useState<{ x: number; seriesId: string | null } | null>(null);
  const [pinned, setPinned] = useState<KeyPoint | null>(null);
  // The live view is always local so panning/zooming redraws at most once per
  // frame; changes are saved (onViewport) only after the gesture settles.
  const view = local;
  const [interacting, setInteracting] = useState(false);
  const rafRef = useRef<number | null>(null);
  const pendingView = useRef<Viewport | null>(null);
  const commitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onViewportRef = useRef(onViewport);
  onViewportRef.current = onViewport;
  const setView = useCallback((v: Viewport) => {
    pendingView.current = v;
    setInteracting(true);
    if (rafRef.current == null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (pendingView.current) setLocal(pendingView.current);
      });
    }
    if (commitTimer.current) clearTimeout(commitTimer.current);
    commitTimer.current = setTimeout(() => {
      commitTimer.current = null;
      setInteracting(false);
      if (pendingView.current) onViewportRef.current?.(pendingView.current);
      pendingView.current = null;
    }, 220);
  }, []);
  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      if (commitTimer.current) clearTimeout(commitTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (commitTimer.current) return; // mid-gesture: keep the live view
    setLocal({ xMin: block.xMin, xMax: block.xMax, yMin: block.yMin, yMax: block.yMax });
  }, [block.xMin, block.xMax, block.yMin, block.yMax]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(240, el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const iw = Math.max(40, width - MARGIN.l - MARGIN.r);
  const ih = Math.max(40, height - MARGIN.t - MARGIN.b);
  const spanX = view.xMax - view.xMin || 1;
  const spanY = view.yMax - view.yMin || 1;
  const sx = useCallback(
    (x: number) => MARGIN.l + ((x - view.xMin) / spanX) * iw,
    [view.xMin, spanX, iw],
  );
  const sy = useCallback(
    (y: number) => MARGIN.t + ih - ((y - view.yMin) / spanY) * ih,
    [view.yMin, spanY, ih],
  );
  const lookup = useMemo(() => buildLookup(block, blocks), [block, blocks]);
  const knownNames = useMemo(() => new Set(buildValues(block, blocks).keys()), [block, blocks]);

  const curvePaths = useCallback(
    (f: Fn): string[] => {
      const samples = interacting
        ? Math.min(500, Math.max(200, Math.round(iw * 0.8)))
        : Math.min(1400, Math.max(320, Math.round(iw * 2)));
      const paths: string[] = [];
      let current = "";
      let prevY: number | null = null;
      for (let i = 0; i <= samples; i++) {
        const x = view.xMin + (spanX * i) / samples;
        const y = f(x);
        const jumped = prevY !== null && Math.abs(y - prevY) > spanY * 8;
        if (!Number.isFinite(y) || jumped) {
          if (current) paths.push(current);
          current = "";
          prevY = Number.isFinite(y) ? y : null;
          continue;
        }
        const py = sy(Math.max(view.yMin - spanY, Math.min(view.yMax + spanY, y)));
        current += `${current ? "L" : "M"}${sx(x).toFixed(2)} ${py.toFixed(2)}`;
        prevY = y;
      }
      if (current) paths.push(current);
      return paths;
    },
    [interacting, iw, view.xMin, view.yMin, view.yMax, spanX, spanY, sx, sy],
  );

  const plotted = useMemo(() => {
    return block.series
      .filter((s) => s.visible)
      .map((s) => {
        const empty = {
          series: s,
          fn: null as Fn | null,
          paths: [] as string[],
          d1: [] as string[],
          d2: [] as string[],
          keys: [] as KeyPoint[],
          points: [] as { x: number; y: number }[],
          area: null as string | null,
          areaValue: null as number | null,
          error: null as string | null,
        };
        if (s.kind === "points") return { ...empty, points: tablePoints(s, blocks) };
        if (!s.expr.trim()) return empty;
        try {
          const { body } = splitExpr(s.expr);
          const vars = seriesVars(s, knownNames);
          const axis = vars.variable;
          const compiled = compile(body);
          const at = safe((x: number) =>
            compiled((name) => {
              const lower = name.toLowerCase();
              if (lower === axis) return x;
              const fixed = lookup(name);
              if (fixed !== undefined) return fixed;
              // Extra formula variables are functions of the axis variable:
              // they take the same value as x (e.g. sin(x+y-z) plots sin(3x)).
              if (vars.candidates.includes(lower)) return x;
              return undefined;
            }, vars.candidates),
          );
          const paths = curvePaths(at);
          const d1f = derivOf(at);
          const order = Math.max(1, Math.min(6, s.derivOrder ?? 1));
          const d1 = s.showDerivative
            ? curvePaths(order === 1 ? d1f : (x: number) => nthDerivative(at, x, order))
            : [];
          const d2 = s.showSecondDerivative ? curvePaths(derivOf(d1f)) : [];
          const keys =
            s.showKeyPoints && !interacting ? findKeyPoints(at, view.xMin, view.xMax, spanY) : [];

          let area: string | null = null;
          let areaValue: number | null = null;
          if (s.showIntegral) {
            const a = evaluate(s.integralFrom || "0", lookup);
            const b = evaluate(s.integralTo || "0", lookup);
            if (Number.isFinite(a) && Number.isFinite(b) && a !== b) {
              areaValue = integrate(at, a, b);
              const steps = 160;
              const zero = sy(Math.max(view.yMin, Math.min(view.yMax, 0)));
              let d = `M${sx(a).toFixed(2)} ${zero.toFixed(2)}`;
              for (let i = 0; i <= steps; i++) {
                const x = a + ((b - a) * i) / steps;
                let y = at(x);
                if (!Number.isFinite(y)) y = 0;
                d += `L${sx(x).toFixed(2)} ${sy(Math.max(view.yMin, Math.min(view.yMax, y))).toFixed(2)}`;
              }
              d += `L${sx(b).toFixed(2)} ${zero.toFixed(2)}Z`;
              area = d;
            }
          }
          return { ...empty, fn: at, paths, d1, d2, keys, area, areaValue };
        } catch (err) {
          return {
            ...empty,
            error:
              err instanceof ExprError || err instanceof Error ? err.message : "Bad expression",
          };
        }
      });
  }, [
    curvePaths,
    knownNames,
    sx,
    sy,
    view.xMax,
    block.series,
    blocks,
    lookup,
    spanY,
    view.xMin,
    view.yMin,
    view.yMax,
    interacting,
  ]);

  /* ---- zoom helpers ---- */
  const zoomAt = (
    k: number,
    cx = view.xMin + spanX / 2,
    cy = view.yMin + spanY / 2,
    base: Viewport = pendingView.current ?? view,
  ) =>
    setView({
      xMin: cx - (cx - base.xMin) * k,
      xMax: cx + (base.xMax - cx) * k,
      yMin: cy - (cy - base.yMin) * k,
      yMax: cy + (base.yMax - cy) * k,
    });

  const toWorld = (clientX: number, clientY: number, rect: DOMRect, v: Viewport = view) => {
    const fx = (clientX - rect.left - MARGIN.l) / iw;
    const fy = 1 - (clientY - rect.top - MARGIN.t) / ih;
    return {
      x: v.xMin + (v.xMax - v.xMin) * fx,
      y: v.yMin + (v.yMax - v.yMin) * fy,
    };
  };

  // Non-passive wheel listener so the page doesn't scroll while zooming.
  const svgRef = useRef<SVGSVGElement>(null);
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  wheelRef.current = (e: WheelEvent) => {
    if (block.interactionLocked) return;
    e.preventDefault();
    const rect = svgRef.current!.getBoundingClientRect();
    const p = toWorld(e.clientX, e.clientY, rect, pendingView.current ?? view);
    zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y);
  };
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const h = (e: WheelEvent) => wheelRef.current(e);
    el.addEventListener("wheel", h, { passive: false });
    return () => el.removeEventListener("wheel", h);
  }, []);

  /* ---- pan, pinch & trace ---- */
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; view: Viewport; moved: boolean } | null>(null);
  const pinch = useRef<{ dist: number; view: Viewport; cx: number; cy: number } | null>(null);

  const updateTrace = (clientX: number, clientY: number, rect: DOMRect) => {
    const p = toWorld(clientX, clientY, rect);
    let best: { id: string; dist: number } | null = null;
    plotted.forEach((pl) => {
      if (!pl.fn) return;
      const y = pl.fn(p.x);
      if (!Number.isFinite(y)) return;
      const dist = Math.abs(sy(y) - (clientY - rect.top));
      if (!best || dist < best.dist) best = { id: pl.series.id, dist };
    });
    setTrace({ x: p.x, seriesId: (best as { id: string } | null)?.id ?? null });
  };

  const traced = trace?.seriesId ? plotted.find((p) => p.series.id === trace.seriesId) : null;
  const traceY = traced?.fn && trace ? traced.fn(trace.x) : NaN;
  const traceSlope = traced?.fn && trace ? derivOf(traced.fn)(trace.x) : NaN;

  const stepX = niceStep(spanX);
  const stepY = niceStep(spanY);
  const xTicks: number[] = [];
  for (let t = Math.ceil(view.xMin / stepX) * stepX; t <= view.xMax; t += stepX) xTicks.push(t);
  const yTicks: number[] = [];
  for (let t = Math.ceil(view.yMin / stepY) * stepY; t <= view.yMax; t += stepY) yTicks.push(t);

  const inView = (x: number, y: number) =>
    x >= view.xMin && x <= view.xMax && y >= view.yMin && y <= view.yMax;

  return (
    <div ref={wrap} className="relative w-full">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="w-full select-none rounded-xl border border-border bg-elevated"
        style={{ touchAction: block.interactionLocked ? "auto" : "none" }}
        onPointerDown={(e) => {
          if (block.interactionLocked) return;
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()] as [
              { x: number; y: number },
              { x: number; y: number },
            ];
            const rect = e.currentTarget.getBoundingClientRect();
            const c = toWorld((a.x + b.x) / 2, (a.y + b.y) / 2, rect);
            pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, view, cx: c.x, cy: c.y };
            drag.current = null;
          } else {
            drag.current = { x: e.clientX, y: e.clientY, view, moved: false };
          }
        }}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (pointers.current.has(e.pointerId))
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const pz = pinch.current;
          if (pz && pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()] as [
              { x: number; y: number },
              { x: number; y: number },
            ];
            const k = pz.dist / (Math.hypot(a.x - b.x, a.y - b.y) || 1);
            zoomAt(k, pz.cx, pz.cy, pz.view);
            return;
          }
          const d = drag.current;
          if (!d) {
            if (e.pointerType === "mouse") updateTrace(e.clientX, e.clientY, rect);
            return;
          }
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
          if (!d.moved) return;
          const dx = ((e.clientX - d.x) / iw) * (d.view.xMax - d.view.xMin);
          const dy = ((e.clientY - d.y) / ih) * (d.view.yMax - d.view.yMin);
          setView({
            xMin: d.view.xMin - dx,
            xMax: d.view.xMax - dx,
            yMin: d.view.yMin + dy,
            yMax: d.view.yMax + dy,
          });
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size < 2) pinch.current = null;
          const d = drag.current;
          if (d && !d.moved)
            updateTrace(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
          drag.current = null;
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          pinch.current = null;
          drag.current = null;
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse" && !drag.current) setTrace(null);
        }}
      >
        {block.showGrid
          ? [
              ...xTicks.map((t) => (
                <line
                  key={`gx${t}`}
                  x1={sx(t)}
                  x2={sx(t)}
                  y1={MARGIN.t}
                  y2={MARGIN.t + ih}
                  className="stroke-border"
                  strokeWidth={1}
                  opacity={0.6}
                />
              )),
              ...yTicks.map((t) => (
                <line
                  key={`gy${t}`}
                  y1={sy(t)}
                  y2={sy(t)}
                  x1={MARGIN.l}
                  x2={MARGIN.l + iw}
                  className="stroke-border"
                  strokeWidth={1}
                  opacity={0.6}
                />
              )),
            ]
          : null}

        <line
          x1={MARGIN.l}
          x2={MARGIN.l + iw}
          y1={Math.min(MARGIN.t + ih, Math.max(MARGIN.t, sy(0)))}
          y2={Math.min(MARGIN.t + ih, Math.max(MARGIN.t, sy(0)))}
          className="stroke-muted-foreground"
          strokeWidth={1.4}
        />
        <line
          y1={MARGIN.t}
          y2={MARGIN.t + ih}
          x1={Math.min(MARGIN.l + iw, Math.max(MARGIN.l, sx(0)))}
          x2={Math.min(MARGIN.l + iw, Math.max(MARGIN.l, sx(0)))}
          className="stroke-muted-foreground"
          strokeWidth={1.4}
        />

        {xTicks.map((t) => (
          <text
            key={`tx${t}`}
            x={sx(t)}
            y={MARGIN.t + ih + 15}
            textAnchor="middle"
            className="fill-muted-foreground"
            fontSize={10}
          >
            {fmtTick(t)}
          </text>
        ))}
        {yTicks.map((t) => (
          <text
            key={`ty${t}`}
            x={MARGIN.l - 6}
            y={sy(t) + 3}
            textAnchor="end"
            className="fill-muted-foreground"
            fontSize={10}
          >
            {fmtTick(t)}
          </text>
        ))}

        <defs>
          <clipPath id={`clip-${block.id}`}>
            <rect x={MARGIN.l} y={MARGIN.t} width={iw} height={ih} />
          </clipPath>
        </defs>

        <g clipPath={`url(#clip-${block.id})`}>
          {plotted.map((p) => (
            <g key={p.series.id}>
              {p.area ? <path d={p.area} fill={p.series.color} opacity={0.22} /> : null}
              {p.paths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke={p.series.color}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              ))}
              {p.d1.map((d, i) => (
                <path
                  key={`d1${i}`}
                  d={d}
                  fill="none"
                  stroke={p.series.color}
                  strokeWidth={1.6}
                  strokeDasharray="6 4"
                  opacity={0.85}
                />
              ))}
              {p.d2.map((d, i) => (
                <path
                  key={`d2${i}`}
                  d={d}
                  fill="none"
                  stroke={p.series.color}
                  strokeWidth={1.4}
                  strokeDasharray="2 4"
                  opacity={0.75}
                />
              ))}
              {p.points.length ? (
                <>
                  <path
                    d={p.points.map((pt, i) => `${i ? "L" : "M"}${sx(pt.x)} ${sy(pt.y)}`).join("")}
                    fill="none"
                    stroke={p.series.color}
                    strokeWidth={1.5}
                    opacity={0.7}
                  />
                  {p.points.map((pt, i) => (
                    <circle key={i} cx={sx(pt.x)} cy={sy(pt.y)} r={3} fill={p.series.color} />
                  ))}
                </>
              ) : null}
              {p.keys
                .filter((k) => inView(k.x, k.y))
                .map((k, i) => (
                  <circle
                    key={`k${i}`}
                    cx={sx(k.x)}
                    cy={sy(k.y)}
                    r={5}
                    className="fill-card cursor-pointer"
                    stroke={p.series.color}
                    strokeWidth={2}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setPinned(pinned && pinned.x === k.x ? null : k)}
                  >
                    <title>{`${k.kind === "root" ? "Root" : k.kind === "max" ? "Maximum" : "Minimum"} (${round(k.x)}, ${round(k.y)})`}</title>
                  </circle>
                ))}
            </g>
          ))}

          {trace && traced && Number.isFinite(traceY) ? (
            <g pointerEvents="none">
              <line
                x1={sx(trace.x)}
                x2={sx(trace.x)}
                y1={MARGIN.t}
                y2={MARGIN.t + ih}
                className="stroke-muted-foreground"
                strokeDasharray="3 3"
                opacity={0.6}
              />
              <circle
                cx={sx(trace.x)}
                cy={sy(traceY)}
                r={5}
                fill={traced.series.color}
                className="stroke-card"
                strokeWidth={2}
              />
            </g>
          ) : null}
        </g>
      </svg>

      {/* zoom buttons */}
      <div className="absolute right-2 top-2 flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm">
        <button
          className="graph-zoom-btn"
          aria-label="Zoom in"
          disabled={block.interactionLocked}
          onClick={() => zoomAt(1 / 1.4)}
        >
          <ZoomIn size={14} />
        </button>
        <button
          className="graph-zoom-btn"
          aria-label="Zoom out"
          disabled={block.interactionLocked}
          onClick={() => zoomAt(1.4)}
        >
          <ZoomOut size={14} />
        </button>
        <button
          className="graph-zoom-btn"
          disabled={block.interactionLocked}
          aria-label="Reset view"
          onClick={() => setView({ xMin: -10, xMax: 10, yMin: -6, yMax: 6 })}
        >
          <Home size={14} />
        </button>
      </div>

      {(trace && traced && Number.isFinite(traceY)) || pinned ? (
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-secondary px-2 py-1 font-mono text-xs">
          {trace && traced && Number.isFinite(traceY) ? (
            <span>
              <span style={{ color: traced.series.color }}>●</span> x = {round(trace.x)}, y ={" "}
              {round(traceY)}
              {Number.isFinite(traceSlope) ? (
                <span className="text-muted-foreground"> · slope {round(traceSlope)}</span>
              ) : null}
            </span>
          ) : null}
          {pinned ? (
            <span>
              {pinned.kind === "root" ? "Root" : pinned.kind === "max" ? "Max" : "Min"} (
              {round(pinned.x)}, {round(pinned.y)})
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {plotted.map((p) => (
          <span key={p.series.id} className="inline-flex flex-wrap items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ backgroundColor: p.series.color }} />
            <span className="font-mono">
              {p.series.expr || (p.series.kind === "points" ? "table points" : "—")}
            </span>
            {p.d1.length ? <span className="text-muted-foreground">- - f′(x)</span> : null}
            {p.d2.length ? <span className="text-muted-foreground">··· f″(x)</span> : null}
            {p.areaValue !== null ? (
              <span className="text-muted-foreground">
                ∫ = {Math.round(p.areaValue * 1e6) / 1e6}
              </span>
            ) : null}
            {p.keys.length ? (
              <span className="text-muted-foreground">
                {p.keys.filter((k) => k.kind === "root").length} roots ·{" "}
                {p.keys.filter((k) => k.kind !== "root").length} turning points
              </span>
            ) : null}
            {p.error ? <span className="text-destructive">{p.error}</span> : null}
          </span>
        ))}
      </div>
    </div>
  );
};

export const GraphBlockView = ({ block, blocks }: { block: GraphBlock; blocks: Block[] }) => (
  <figure className="flex flex-col gap-2">
    {block.title ? <figcaption className="text-sm font-bold">{block.title}</figcaption> : null}
    <GraphCanvas block={block} blocks={blocks} />
    {block.variables.length ? (
      <p className="text-xs text-muted-foreground">
        {block.variables.map((v) => `${v.name} = ${v.value}`).join(" · ")}
      </p>
    ) : null}
  </figure>
);

/* ---------------- editor ---------------- */

interface EditorProps {
  block: GraphBlock;
  blocks: Block[];
  onChange: (block: GraphBlock) => void;
}

export const GraphBlockEditor = ({ block, blocks, onChange }: EditorProps) => {
  const tables = blocks.filter((b): b is TableBlock => b.type === "table");
  const values = buildValues(block, blocks);
  const knownNames = new Set(values.keys());

  const setSeries = (id: string, patch: Partial<GraphSeries>) =>
    onChange({ ...block, series: block.series.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  return (
    <div className="flex flex-col gap-3">
      <input
        value={block.title}
        onChange={(e) => onChange({ ...block, title: e.target.value })}
        placeholder="Graph title"
        className="bg-transparent text-sm font-bold outline-none"
      />

      <div className="flex flex-col gap-2">
        {block.series.map((s, i) => {
          const table = tables.find((t) => t.id === s.tableId) ?? null;
          const vars = seriesVars(s, knownNames);
          return (
            <div key={s.id} className="rounded-xl border border-border bg-elevated p-2">
              <div className="flex items-center gap-2">
                <ColorPicker
                  value={s.color}
                  onChange={(color) => setSeries(s.id, { color: color })}
                  label="Series color"
                  className="size-8 shrink-0 rounded-md border border-input bg-card p-0.5"
                />
                {s.kind === "function" ? (
                  <FormulaInput
                    graphMode
                    value={s.expr}
                    onValue={(v) => setSeries(s.id, { expr: v })}
                    placeholder="y = e.g. a*sin(x) + x^2"
                    className="field flex-1 font-mono text-xs"
                  />
                ) : (
                  <span className="flex-1 text-xs font-semibold text-muted-foreground">
                    Points from a table
                  </span>
                )}
                <button
                  className="icon-button"
                  aria-label={s.visible ? "Hide series" : "Show series"}
                  onClick={() => setSeries(s.id, { visible: !s.visible })}
                >
                  {s.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
                <button
                  className="icon-button text-destructive"
                  aria-label="Delete series"
                  onClick={() =>
                    onChange({ ...block, series: block.series.filter((x) => x.id !== s.id) })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Dropdown
                  compact
                  className="min-w-36"
                  label="Series type"
                  value={s.kind}
                  options={[
                    { value: "function", label: `Function of ${vars.candidates.join(", ")}` },
                    { value: "points", label: "Table points" },
                  ]}
                  onChange={(v) => setSeries(s.id, { kind: v as GraphSeries["kind"] })}
                />

                {s.kind === "points" ? (
                  <>
                    <Dropdown
                      compact
                      className="w-40"
                      label="Points table"
                      placeholder="Table"
                      value={s.tableId ?? ""}
                      options={tables.map((t) => ({ value: t.id, label: t.name || "Table" }))}
                      onChange={(v) =>
                        setSeries(s.id, { tableId: v, xColumnId: null, yColumnId: null })
                      }
                    />
                    <Dropdown
                      compact
                      className="graph-size-control"
                      label="X column"
                      placeholder="X column"
                      disabled={!table}
                      value={s.xColumnId ?? ""}
                      options={(table?.columns ?? []).map((c) => ({ value: c.id, label: c.name }))}
                      onChange={(v) => setSeries(s.id, { xColumnId: v })}
                    />
                    <Dropdown
                      compact
                      className="graph-size-control"
                      label="Y column"
                      placeholder="Y column"
                      disabled={!table}
                      value={s.yColumnId ?? ""}
                      options={(table?.columns ?? []).map((c) => ({ value: c.id, label: c.name }))}
                      onChange={(v) => setSeries(s.id, { yColumnId: v })}
                    />
                  </>
                ) : (
                  <>
                    {(
                      [
                        [
                          "showIntegral",
                          <>
                            <Sigma size={13} /> Integral
                          </>,
                          "Shade and measure the area",
                        ],
                        ["showDerivative", "f′ Derivative", "Plot the slope curve (dashed)"],
                        [
                          "showSecondDerivative",
                          "f″ 2nd derivative",
                          "Plot the curvature (dotted)",
                        ],
                        [
                          "showKeyPoints",
                          "Roots & turning points",
                          "Mark zeros, maxima and minima",
                        ],
                      ] as const
                    ).map(([key, label, title]) => (
                      <button
                        key={key}
                        title={title}
                        onClick={() => setSeries(s.id, { [key]: !s[key] })}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
                          s[key]
                            ? "bg-primary-soft text-primary"
                            : "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    {s.showDerivative ? (
                      <label className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        order
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={s.derivOrder ?? 1}
                          onChange={(e) =>
                            setSeries(s.id, {
                              derivOrder: Math.max(
                                1,
                                Math.min(6, Math.round(Number(e.target.value)) || 1),
                              ),
                            })
                          }
                          aria-label="Derivative order"
                          className="field w-14 font-mono text-xs"
                        />
                      </label>
                    ) : null}
                    {s.showIntegral ? (
                      <>
                        <input
                          value={s.integralFrom}
                          onChange={(e) => setSeries(s.id, { integralFrom: e.target.value })}
                          aria-label="Integral from"
                          className="field w-20 font-mono text-xs"
                        />
                        <span className="text-xs text-muted-foreground">to</span>
                        <input
                          value={s.integralTo}
                          onChange={(e) => setSeries(s.id, { integralTo: e.target.value })}
                          aria-label="Integral to"
                          className="field w-20 font-mono text-xs"
                        />
                      </>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          );
        })}

        <button
          className="btn-ghost self-start"
          onClick={() =>
            onChange({
              ...block,
              series: [...block.series, makeSeries("", block.series.length)],
            })
          }
        >
          <Plus size={14} /> Add function
        </button>
      </div>

      {/* sliders */}
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-elevated p-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Variables
          </span>
          <button
            className="btn-ghost px-2 py-1 text-xs"
            disabled={nextSliderName(block, knownNames) === null}
            onClick={() => {
              const name = nextSliderName(block, knownNames);
              if (!name) return;
              onChange({ ...block, variables: [...block.variables, makeGraphVariable(name)] });
            }}
          >
            <Plus size={13} /> Add slider
          </button>
        </div>
        {block.variables.length ? (
          block.variables.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center gap-2">
              <input
                value={v.name}
                onChange={(e) => {
                  const name = e.target.value.trim().toLowerCase();
                  const otherNames = new Set(
                    block.variables
                      .filter((x) => x.id !== v.id)
                      .map((x) => x.name.trim().toLowerCase()),
                  );
                  const knownWithoutCurrent = new Set(knownNames);
                  knownWithoutCurrent.delete(v.name.trim().toLowerCase());
                  const axisNames = usedAxisVars(block, knownWithoutCurrent);
                  if (
                    name &&
                    (!/^[a-z][a-z0-9_]*$/.test(name) || otherNames.has(name) || axisNames.has(name))
                  )
                    return;
                  onChange({
                    ...block,
                    variables: block.variables.map((x) => (x.id === v.id ? { ...x, name } : x)),
                  });
                }}
                aria-label="Variable name"
                className="field w-16 font-mono text-xs"
              />
              <input
                type="range"
                min={v.min}
                max={v.max}
                step={v.step}
                value={v.value}
                onChange={(e) =>
                  onChange({
                    ...block,
                    variables: block.variables.map((x) =>
                      x.id === v.id ? { ...x, value: Number(e.target.value) } : x,
                    ),
                  })
                }
                aria-label={`${v.name} value`}
                className="h-1.5 flex-1 accent-[var(--color-primary)]"
              />
              <span className="w-14 text-right font-mono text-xs tabular-nums">
                {Math.round(v.value * 1000) / 1000}
              </span>
              {(["min", "max", "step"] as const).map((k) => (
                <input
                  key={k}
                  type="number"
                  value={v[k]}
                  onChange={(e) =>
                    onChange({
                      ...block,
                      variables: block.variables.map((x) =>
                        x.id === v.id ? { ...x, [k]: Number(e.target.value) } : x,
                      ),
                    })
                  }
                  aria-label={`${v.name} ${k}`}
                  title={k}
                  className="field w-16 text-xs"
                />
              ))}
              <button
                className="icon-button text-destructive"
                aria-label="Delete variable"
                onClick={() =>
                  onChange({ ...block, variables: block.variables.filter((x) => x.id !== v.id) })
                }
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">
            Extra variables in a formula (e.g. <code className="font-mono">sin(x+y-z)</code>) follow
            the axis value — add a slider here only to pin one to a fixed value.{" "}
            <code className="font-mono">deriv(f)</code>,{" "}
            <code className="font-mono">deriv(f, 2)</code> and{" "}
            <code className="font-mono">integral(f)</code> work without extra values.
          </p>
        )}
      </div>

      {/* window */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["xMin", "xMax", "yMin", "yMax"] as const).map((k) => (
          <label key={k} className="flex flex-col gap-1">
            <span className="text-[0.65rem] font-bold uppercase tracking-wide text-muted-foreground">
              {k}
            </span>
            <input
              type="number"
              value={block[k]}
              onChange={(e) => onChange({ ...block, [k]: Number(e.target.value) })}
              className="field text-xs"
            />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          className="btn-ghost px-2 py-1 text-xs"
          onClick={() => onChange({ ...block, xMin: -10, xMax: 10, yMin: -6, yMax: 6 })}
        >
          Reset window
        </button>
        <button
          className="btn-ghost px-2 py-1 text-xs"
          onClick={() => onChange({ ...block, showGrid: !block.showGrid })}
        >
          {block.showGrid ? "Hide grid" : "Show grid"}
        </button>
        <button
          className="btn-ghost text-xs"
          aria-pressed={!!block.interactionLocked}
          onClick={() => onChange({ ...block, interactionLocked: !block.interactionLocked })}
        >
          {block.interactionLocked ? "Unlock graph" : "Lock graph"}
        </button>
        <Dropdown
          compact
          className="graph-size-control"
          label="Graph size"
          value={String(block.viewHeight ?? "auto")}
          options={GRAPH_SIZES.map((s) => ({
            value: String(s.value ?? "auto"),
            label: `Size: ${s.label}`,
          }))}
          onChange={(v) => onChange({ ...block, viewHeight: v === "auto" ? null : Number(v) })}
        />
        <span className="self-center text-xs text-muted-foreground">
          Drag to pan, scroll or pinch to zoom, hover or tap to trace.
        </span>
      </div>

      <GraphCanvas
        block={block}
        blocks={blocks}
        onViewport={(v) => onChange({ ...block, ...v })}
        height={DEFAULT_GRAPH_HEIGHT}
      />
    </div>
  );
};

export { GRAPH_COLORS };
