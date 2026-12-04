'use client';
import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  X,
  Minus,
  Crosshair,
  RotateCcw,
  ChevronDown,
  Waves,
  SlidersHorizontal,
  MoveUpRight,
} from 'lucide-react';
import { compileExpression } from '@/lib/formulas';
import { useStudio } from './StudioContext';
export default function Graph({ embedded = false }: { embedded?: boolean }) {
  const { note, updateNote, mode } = useStudio();
  const readonly = mode === 'readonly';
  const graph = note.graph;
  const [scale, setScale] = useState(31),
    [pan, setPan] = useState({ x: 0, y: 0 }),
    [trace, setTrace] = useState<{ x: number; y: number } | null>(null),
    [tracing, setTracing] = useState(false);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const width = 320,
    height = 300,
    cx = width / 2 + pan.x,
    cy = height / 2 + pan.y;
  const curves = useMemo(
    () =>
      graph.equations.map((eq) => {
        try {
          const fn = compileExpression(eq.expression);
          let d = '';
          let previous = NaN;
          for (let px = 0; px <= width; px += 1.5) {
            const x = (px - cx) / scale,
              y = fn(x, graph.a),
              py = cy - y * scale;
            if (!Number.isFinite(py) || Math.abs(py) > height * 5) {
              previous = NaN;
              continue;
            }
            d += `${Number.isNaN(previous) || Math.abs(previous - py) > height ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)} `;
            previous = py;
          }
          return { ...eq, d, error: '', fn };
        } catch (e) {
          return { ...eq, d: '', error: (e as Error).message, fn: () => NaN };
        }
      }),
    [graph, scale, cx, cy],
  );
  const updateEq = (id: string, patch: Record<string, unknown>) =>
    updateNote({
      graph: {
        ...graph,
        equations: graph.equations.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      },
    });
  const ticks = Array.from({ length: 41 }, (_, i) => i - 20);
  return (
    <section className={`graph-card ${embedded ? 'embedded' : ''}`}>
      <div className="block-header">
        <div>
          <Waves size={16} />
          <span>Graph explorer</span>
        </div>
        <span className="live-label">
          <i /> LIVE
        </span>
      </div>
      <div className="graph-equations">
        {curves.map((eq, i) => (
          <div className="equation-row" key={eq.id}>
            <button
              className={`equation-toggle ${!eq.visible ? 'off' : ''}`}
              style={{ color: eq.color }}
              title="Toggle curve"
              onClick={() => !readonly && updateEq(eq.id, { visible: !eq.visible })}
            >
              <Waves size={19} />
            </button>
            <div>
              <div className="equation-input">
                <span>y =</span>
                <input
                  aria-label={`Equation ${i + 1}`}
                  value={eq.expression}
                  readOnly={readonly}
                  onChange={(e) => updateEq(eq.id, { expression: e.target.value })}
                />
              </div>
              {eq.error && <small className="error-text">{eq.error}</small>}
            </div>
            {!readonly && (
              <button
                className="icon-button subtle"
                title="Remove equation"
                onClick={() =>
                  updateNote({
                    graph: { ...graph, equations: graph.equations.filter((e) => e.id !== eq.id) },
                  })
                }
              >
                <X size={13} />
              </button>
            )}
          </div>
        ))}
        {!readonly && (
          <button
            className="add-equation"
            onClick={() =>
              updateNote({
                graph: {
                  ...graph,
                  equations: [
                    ...graph.equations,
                    {
                      id: crypto.randomUUID(),
                      expression: 'a * x^2',
                      visible: true,
                      color: '#8d80ad',
                    },
                  ],
                },
              })
            }
          >
            <Plus size={12} /> Add expression
          </button>
        )}
      </div>
      <div
        className="graph-plane"
        onWheel={(e) => {
          setScale((s) => Math.max(12, Math.min(100, s * (e.deltaY > 0 ? 0.9 : 1.1))));
        }}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Interactive coordinate plane. Drag to pan, scroll to zoom."
          onPointerDown={(e) => {
            if (!tracing) {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
            }
          }}
          onPointerUp={() => {
            drag.current = null;
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            if (drag.current) {
              setPan({
                x: drag.current.px + ((e.clientX - drag.current.x) * width) / rect.width,
                y: drag.current.py + ((e.clientY - drag.current.y) * height) / rect.height,
              });
            }
            if (tracing) {
              const x = (((e.clientX - rect.left) * width) / rect.width - cx) / scale;
              const y = curves.find((c) => c.visible)?.fn(x, graph.a) ?? 0;
              setTrace({ x, y });
            }
          }}
        >
          <defs>
            <pattern
              id={`grid-${embedded ? 'in' : 'dock'}`}
              x={cx % scale}
              y={cy % scale}
              width={scale}
              height={scale}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M ${scale} 0 L 0 0 0 ${scale}`}
                fill="none"
                stroke="var(--graph-grid)"
                strokeWidth="0.7"
              />
            </pattern>
            <clipPath id={`plot-${embedded ? 'in' : 'dock'}`}>
              <rect width={width} height={height} />
            </clipPath>
          </defs>
          <rect width={width} height={height} fill="var(--graph-bg)" />
          <rect width={width} height={height} fill={`url(#grid-${embedded ? 'in' : 'dock'})`} />
          <line x1="0" y1={cy} x2={width} y2={cy} stroke="var(--graph-axis)" strokeWidth="1" />
          <line x1={cx} y1="0" x2={cx} y2={height} stroke="var(--graph-axis)" strokeWidth="1" />
          {ticks
            .filter((n) => n % 2 === 0 && n !== 0)
            .map((n) => (
              <g key={n} fill="var(--muted)" fontSize="9" fontFamily="monospace">
                <text x={cx + n * scale} y={cy + 14} textAnchor="middle">
                  {n}
                </text>
                <text x={cx - 8} y={cy - n * scale + 3} textAnchor="end">
                  {n}
                </text>
              </g>
            ))}
          <text x={width - 13} y={cy - 9} fontSize="12" fill="var(--muted)" fontStyle="italic">
            x
          </text>
          <text x={cx + 9} y="15" fontSize="12" fill="var(--muted)" fontStyle="italic">
            y
          </text>
          <g clipPath={`url(#plot-${embedded ? 'in' : 'dock'})`}>
            {curves
              .filter((c) => c.visible)
              .map((c) => (
                <path key={c.id} d={c.d} stroke={c.color} strokeWidth="2.2" fill="none" />
              ))}
          </g>
          {trace && tracing && Number.isFinite(trace.y) && (
            <g>
              <line
                x1={cx + trace.x * scale}
                x2={cx + trace.x * scale}
                y1="0"
                y2={height}
                stroke="var(--accent)"
                strokeDasharray="3 3"
                opacity=".5"
              />
              <circle
                cx={cx + trace.x * scale}
                cy={cy - trace.y * scale}
                r="4"
                fill="var(--accent)"
                stroke="white"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
        <div className="graph-zoom">
          <button title="Zoom in" onClick={() => setScale((s) => Math.min(100, s * 1.2))}>
            <Plus size={14} />
          </button>
          <button title="Zoom out" onClick={() => setScale((s) => Math.max(12, s / 1.2))}>
            <Minus size={14} />
          </button>
          <button
            title="Reset graph"
            onClick={() => {
              setPan({ x: 0, y: 0 });
              setScale(31);
            }}
          >
            <RotateCcw size={13} />
          </button>
        </div>
        <button
          className={`trace-button ${tracing ? 'active' : ''}`}
          title="Trace coordinates"
          onClick={() => setTracing(!tracing)}
        >
          <Crosshair size={14} />
        </button>
        <span className="graph-caption">
          {trace && tracing
            ? `(${trace.x.toFixed(2)}, ${trace.y.toFixed(2)})`
            : 'Drag to pan · Scroll to zoom'}
        </span>
      </div>
      <div className="variable-section">
        <div className="variable-title">
          <span>
            <SlidersHorizontal size={13} /> VARIABLES
          </span>
          <ChevronDown size={12} />
        </div>
        <div className="slider-label">
          <span>
            <em>a</em>
            <small>Amplitude</small>
          </span>
          <output>{graph.a.toFixed(1)}</output>
        </div>
        <input
          aria-label="Variable a amplitude"
          type="range"
          min="-5"
          max="5"
          step="0.1"
          value={graph.a}
          disabled={readonly}
          onChange={(e) => updateNote({ graph: { ...graph, a: Number(e.target.value) } })}
        />
        <div className="slider-endpoints">
          <span>−5</span>
          <span>0</span>
          <span>5</span>
        </div>
      </div>
      <div className="graph-footer">
        <span>
          <i className="green-dot" /> {graph.equations.filter((e) => e.visible).length} active
          expression{graph.equations.filter((e) => e.visible).length !== 1 ? 's' : ''}
        </span>
        <MoveUpRight size={12} />
      </div>
    </section>
  );
}
