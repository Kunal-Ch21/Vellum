'use client';
import { useId, useMemo, useRef, useState } from 'react';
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
import Select from './Select';
import SuggestionInput from './SuggestionInput';
import { compileExpression } from '@/lib/formulas';
import { useStudio } from './StudioContext';
export default function Graph({ embedded = false }: { embedded?: boolean }) {
  const { note, updateNote, mode } = useStudio();
  const readonly = mode === 'readonly';
  const graph = note.graph;
  const plotId=useId().replaceAll(':','');
  const [optionsOpen,setOptionsOpen]=useState(false),[sampleX,setSampleX]=useState('0'),[traceCurve,setTraceCurve]=useState('');
  const svgRef=useRef<SVGSVGElement>(null);
  const download=(text:string,type:string,name:string)=>{const url=URL.createObjectURL(new Blob([text],{type}));const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const [scale, setScale] = useState(23),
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
          const fn = compileExpression(eq.expression,graph.degrees);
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
        <button className="graph-options-toggle" aria-label="Graph options" title="Graph options" onClick={()=>setOptionsOpen(!optionsOpen)}><SlidersHorizontal size={16}/></button><span className="live-label">
          <i /> LIVE
        </span>
      </div>
      {optionsOpen&&<div className="graph-extra-options"><div className="graph-option-toggles">{(['showGrid','showAxes','degrees'] as const).map(key=><label key={key}><input type="checkbox" disabled={readonly} checked={graph[key]??key!=='degrees'} onChange={event=>updateNote({graph:{...graph,[key]:event.target.checked}})}/>{key==='showGrid'?'Grid':key==='showAxes'?'Axes':'Degrees'}</label>)}</div><label>Line width<input type="range" aria-label="Graph line width" min="1" max="5" step=".5" value={graph.lineWidth??2.2} disabled={readonly} onChange={event=>updateNote({graph:{...graph,lineWidth:Number(event.target.value)}})}/></label><Select aria-label="Graph preset" disabled={readonly} value="" onChange={event=>updateNote({graph:{...graph,equations:[...graph.equations,{id:crypto.randomUUID(),expression:event.target.value,color:['#3388ff','#8b72ec','#e97699','#28b8a4'][graph.equations.length%4],visible:true}]}})}><option value="">Add a preset…</option><option value="sin(x)">Sine wave</option><option value="a * x^2">Parabola</option><option value="cos(x)">Cosine wave</option><option value="abs(x)">Absolute value</option><option value="sqrt(x)">Square root</option><option value="exp(x)">Exponential</option><option value="1 / x">Reciprocal</option></Select><div className="graph-export-actions"><button onClick={()=>{const clone=svgRef.current?.cloneNode(true) as SVGSVGElement;if(!clone)return;clone.setAttribute('xmlns','http://www.w3.org/2000/svg');let text=clone.outerHTML;const style=getComputedStyle(document.documentElement);text=text.replace(/var\((--[a-z-]+)\)/g,(_,key)=>style.getPropertyValue(key).trim());download(text,'image/svg+xml','graph.svg');}}>Export SVG</button><button onClick={()=>{const visible=curves.filter(curve=>curve.visible);const rows=Array.from({length:101},(_,i)=>{const x=(i/100*width-cx)/scale;return[x,...visible.map(curve=>curve.fn(x,graph.a))].join(',');});download(['x,'+visible.map(curve=>'"'+curve.expression.replaceAll('"','""')+'"').join(','),...rows].join('\n'),'text/csv','graph-values.csv');}}>Export values</button></div></div>}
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
                <SuggestionInput kind="math"
                  aria-label={`Equation ${i + 1}`}
                  value={eq.expression}
                  readOnly={readonly}
                  onValue={value => updateEq(eq.id, { expression: value })}
                />
              </div>
              {eq.error && <small className="error-text">{eq.error}</small>}
            </div>
            {!readonly&&<input className="curve-color" type="color" aria-label={`Curve ${i+1} color`} value={eq.color} onChange={event=>updateEq(eq.id,{color:event.target.value})}/>}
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
        <svg ref={svgRef} preserveAspectRatio="none"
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
              const y = curves.find((c) => c.visible&&(!traceCurve||c.id===traceCurve))?.fn(x, graph.a) ?? 0;
              setTrace({ x, y });
            }
          }}
        >
          <defs>
            <pattern
              id={`grid-${plotId}`}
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
            <clipPath id={`plot-${plotId}`}>
              <rect width={width} height={height} />
            </clipPath>
          </defs>
          <rect width={width} height={height} fill="var(--graph-bg)" />
          {graph.showGrid!==false&&<rect width={width} height={height} fill={`url(#grid-${plotId})`} />}
          {graph.showAxes!==false&&<g><line x1="0" y1={cy} x2={width} y2={cy} stroke="var(--graph-axis)" strokeWidth="1" />
          <line x1={cx} y1="0" x2={cx} y2={height} stroke="var(--graph-axis)" strokeWidth="1" /></g>}
          {(graph.showAxes===false?[]:ticks)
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
          {graph.showAxes!==false&&<><text x={width - 13} y={cy - 9} fontSize="12" fill="var(--muted)" fontStyle="italic">
            x
          </text>
          <text x={cx + 9} y="15" fontSize="12" fill="var(--muted)" fontStyle="italic">
            y
          </text></>}
          <g clipPath={`url(#plot-${plotId})`}>
            {curves
              .filter((c) => c.visible)
              .map((c) => (
                <path key={c.id} d={c.d} stroke={c.color} strokeWidth={graph.lineWidth??2.2} fill="none" />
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
              setScale(23);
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
      <div className="graph-value-inspector"><label>x = <input aria-label="Evaluate graph at x" type="number" step=".1" value={sampleX} onChange={event=>setSampleX(event.target.value)}/></label><Select aria-label="Active trace curve" value={traceCurve||curves.find(curve=>curve.visible)?.id||''} onChange={event=>setTraceCurve(event.target.value)}>{curves.filter(curve=>curve.visible).map((curve,index)=><option key={curve.id} value={curve.id}>Curve {index+1}</option>)}</Select>{(()=>{const curve=curves.find(curve=>curve.id===traceCurve)||curves.find(curve=>curve.visible);if(!curve)return null;const x=Number(sampleX),y=curve.fn(x,graph.a),slope=(curve.fn(x+.0001,graph.a)-curve.fn(x-.0001,graph.a))/.0002;return <output>y {Number.isFinite(y)?Number(y.toFixed(4)):'undefined'} · slope {Number.isFinite(slope)?Number(slope.toFixed(4)):'undefined'}</output>;})()}</div>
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
