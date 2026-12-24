import { useState } from "react";
import { BarChart3, LineChart, Trash2 } from "lucide-react";
import {
  loadStats,
  PERIODS,
  range,
  removeStats,
  select,
  series,
  type Metric,
  type Period,
  importFromChats,
} from "@/lib/ai/stats";
import { loadChats } from "@/lib/ai/chats";
import { saveUsage, usage, loadProviders } from "@/lib/ai/providers";
import { Confirm, type Question } from "./Confirm";

const METRICS: [Metric, string][] = [
  ["requests", "Requests"],
  ["tokens", "Tokens"],
  ["cost", "Cost"],
];
const show = (metric: Metric, n: number) =>
  metric === "cost" ? `$${n.toFixed(n && n < 0.01 ? 4 : 3)}` : Math.round(n).toLocaleString("en");

/** A chart that can only be looked at. */
function Chart({
  points,
  bars,
  metric,
}: {
  points: [string, number][];
  bars: boolean;
  metric: Metric;
}) {
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(...points.map(([, n]) => n), 0) || 1;
  const step = 300 / points.length;
  const x = (i: number) => i * step + step / 2;
  const y = (n: number) => 110 - (n / most) * 100;
  // Counts have no halves.
  const marks = [
    ...new Set([0, most / 2, most].map((n) => (metric === "cost" ? n : Math.round(n)))),
  ];
  const picked = at === null ? null : points[at];
  return (
    <figure className="ai-chart">
      <figcaption>
        {picked
          ? `${picked[0]} · ${show(metric, picked[1])}`
          : `Highest ${show(metric, Math.max(...points.map(([, n]) => n), 0))}`}
      </figcaption>
      <svg
        viewBox="-44 0 344 116"
        role="img"
        aria-label={`${metric} chart`}
        onPointerLeave={() => setAt(null)}
      >
        {marks.map((n) => (
          <g key={n}>
            <line x1="0" x2="300" y1={y(n)} y2={y(n)} className="grid" />
            <text x="-5" y={y(n) + 3} textAnchor="end">
              {show(metric, n)}
            </text>
          </g>
        ))}
        {bars ? (
          points.map(([label, n], i) => (
            <rect
              key={label}
              x={x(i) - step * 0.35}
              width={step * 0.7}
              y={y(n)}
              height={110 - y(n)}
              rx={Math.min(2, step / 4)}
            />
          ))
        ) : (
          <>
            <polyline points={points.map(([, n], i) => `${x(i)},${y(n)}`).join(" ")} />
            {points.length <= 40 &&
              points.map(([label, n], i) => <circle key={label} cx={x(i)} cy={y(n)} r="2" />)}
          </>
        )}
        {points.map(([label], i) => (
          <rect
            key={label}
            className="hit"
            x={i * step}
            width={step}
            y="0"
            height="112"
            onPointerEnter={() => setAt(i)}
            onPointerDown={() => setAt(i)}
          />
        ))}
      </svg>
      <div>
        <small>{points[0]?.[0]}</small>
        <small>{points.length > 1 ? points.at(-1)![0] : ""}</small>
      </div>
    </figure>
  );
}

export function Usage() {
  const [rows, setRows] = useState(() => {
    importFromChats(loadChats(), loadProviders());
    return loadStats();
  });
  const [period, setPeriod] = useState<Period>("week");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [api, setApi] = useState("");
  const [metric, setMetric] = useState<Metric>("requests");
  const [bars, setBars] = useState(true);
  const [question, setQuestion] = useState<Question | null>(null);
  const span = range(period, from, to);
  const shown = select(rows, span, api);
  const apis = [...new Map(rows.map((r) => [r.id, r.name]))];
  const total = (m: Metric) => shown.reduce((n, r) => n + r[m], 0);
  const ask = () => {
    const who = api ? (apis.find(([id]) => id === api)?.[1] ?? "this API") : "all APIs";
    const when = period === "all" ? "their whole history" : `${span[0]} to ${span[1]}`;
    setQuestion({
      title: "Remove statistics?",
      body: `This removes the numbers of ${who} for ${when}. Chats and saved APIs are kept.`,
      action: "Remove",
      run: () => {
        removeStats(span, api);
        if (period === "all" && !api) saveUsage({ ...usage(), total: 0 });
        setRows(loadStats());
      },
    });
  };
  return (
    <section className="ai-usage" aria-label="API statistics">
      <b>Statistics</b>
      <div className="ai-seg">
        {PERIODS.map(([id, label]) => (
          <button type="button" key={id} aria-pressed={period === id} onClick={() => setPeriod(id)}>
            {label}
          </button>
        ))}
      </div>
      {period === "custom" && (
        <div className="ai-dates">
          <label>
            From{" "}
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To{" "}
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
        </div>
      )}
      <select aria-label="Which API" value={api} onChange={(e) => setApi(e.target.value)}>
        <option value="">All APIs</option>
        {apis.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <div className="ai-totals">
        {METRICS.map(([m, label]) => (
          <button type="button" key={m} aria-pressed={metric === m} onClick={() => setMetric(m)}>
            <b>{show(m, total(m))}</b>
            <small>{label}</small>
          </button>
        ))}
      </div>
      {shown.length ? (
        <>
          <div className="ai-seg">
            <button type="button" aria-pressed={bars} onClick={() => setBars(true)}>
              <BarChart3 size={13} /> Bars
            </button>
            <button type="button" aria-pressed={!bars} onClick={() => setBars(false)}>
              <LineChart size={13} /> Line
            </button>
          </div>
          <Chart points={series(shown, span, metric)} bars={bars} metric={metric} />
          <button type="button" className="ai-btn ai-btn-danger" onClick={ask}>
            <Trash2 size={13} /> Remove these statistics
          </button>
        </>
      ) : (
        <small className="ai-muted">Nothing recorded for this choice yet.</small>
      )}
      {question && <Confirm question={question} onClose={() => setQuestion(null)} />}
    </section>
  );
}
