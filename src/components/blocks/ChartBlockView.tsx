/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartData } from "@/lib/blocks";
import type { Block, ChartBlock, ChartKind, TableBlock } from "@/types/board";
import { Dropdown } from "@/components/common/Dropdown";

export const CHART_KINDS: { id: ChartKind; label: string }[] = [
  { id: "bar", label: "Bar" },
  { id: "hbar", label: "Horizontal bar" },
  { id: "line", label: "Line" },
  { id: "area", label: "Area" },
  { id: "step", label: "Step" },
  { id: "scatter", label: "Scatter" },
  { id: "pie", label: "Pie" },
  { id: "donut", label: "Donut" },
  { id: "radar", label: "Radar" },
  { id: "radial", label: "Radial" },
];

const SLICES = ["#5b8def", "#3fbf7f", "#f4a641", "#e9698b", "#8a7bf0", "#39bcc8"];

const renderChart = (kind: ChartKind, data: { name: string; value: number }[]) => {
  const grid = <CartesianGrid strokeOpacity={0.15} />;
  switch (kind) {
    case "pie":
    case "donut":
      return (
        <PieChart margin={{ top: 24, right: 42, bottom: 24, left: 42 }}>
          <Tooltip />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            outerRadius="58%"
            innerRadius={kind === "donut" ? "42%" : 0}
            label
            isAnimationActive={false}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={SLICES[i % SLICES.length]} />
            ))}
          </Pie>
        </PieChart>
      );
    case "radial": {
      const rows = data.map((d, i) => ({ ...d, fill: SLICES[i % SLICES.length] }));
      return (
        <RadialBarChart data={rows} innerRadius="20%" outerRadius="95%">
          <Tooltip />
          <RadialBar isAnimationActive={false} dataKey="value" background />
          <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
        </RadialBarChart>
      );
    }
    case "radar":
      return (
        <RadarChart data={data} outerRadius="75%">
          <PolarGrid strokeOpacity={0.3} />
          <PolarAngleAxis dataKey="name" fontSize={11} />
          <PolarRadiusAxis fontSize={10} />
          <Tooltip />
          <Radar
            isAnimationActive={false}
            dataKey="value"
            stroke={SLICES[0]}
            fill={SLICES[0]}
            fillOpacity={0.35}
          />
        </RadarChart>
      );
    case "scatter":
      return (
        <ScatterChart>
          {grid}
          <XAxis dataKey="name" type="category" allowDuplicatedCategory={false} fontSize={11} />
          <YAxis dataKey="value" type="number" fontSize={11} />
          <Tooltip />
          <Scatter isAnimationActive={false} data={data} fill={SLICES[0]} />
        </ScatterChart>
      );
    case "line":
    case "step":
      return (
        <LineChart data={data}>
          {grid}
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} />
          <Tooltip />
          <Line
            isAnimationActive={false}
            type={kind === "step" ? "stepAfter" : "monotone"}
            dataKey="value"
            stroke={SLICES[0]}
            strokeWidth={2}
          />
        </LineChart>
      );
    case "area":
      return (
        <AreaChart data={data}>
          {grid}
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} />
          <Tooltip />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="value"
            stroke={SLICES[0]}
            fill={SLICES[0]}
            fillOpacity={0.3}
          />
        </AreaChart>
      );
    case "hbar":
      return (
        <BarChart data={data} layout="vertical">
          {grid}
          <XAxis type="number" fontSize={11} />
          <YAxis type="category" dataKey="name" width={80} fontSize={11} />
          <Tooltip />
          <Bar isAnimationActive={false} dataKey="value" fill={SLICES[0]} radius={[0, 6, 6, 0]} />
        </BarChart>
      );
    default:
      return (
        <BarChart data={data}>
          {grid}
          <XAxis dataKey="name" fontSize={11} />
          <YAxis fontSize={11} />
          <Tooltip />
          <Bar isAnimationActive={false} dataKey="value" fill={SLICES[0]} radius={[6, 6, 0, 0]} />
        </BarChart>
      );
  }
};

export const ChartBlockView = ({ block, blocks }: { block: ChartBlock; blocks: Block[] }) => {
  const data = chartData(block, blocks);

  if (!data.length) {
    return (
      <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
        Pick a table and columns to draw this chart.
      </p>
    );
  }

  return (
    <figure className="flex flex-col gap-2" data-chart-kind={block.kind}>
      {block.title ? <figcaption className="text-sm font-bold">{block.title}</figcaption> : null}
      <div className="task-chart-plot h-56 w-full rounded-xl border border-border bg-elevated p-2">
        <ResponsiveContainer width="100%" height="100%">
          {renderChart(block.kind, data)}
        </ResponsiveContainer>
      </div>
    </figure>
  );
};

interface EditorProps {
  block: ChartBlock;
  blocks: Block[];
  onChange: (block: ChartBlock) => void;
}

export const ChartBlockEditor = ({ block, blocks, onChange }: EditorProps) => {
  const tables = blocks.filter((b): b is TableBlock => b.type === "table");
  const table = tables.find((t) => t.id === block.tableId) ?? null;

  return (
    <div className="flex flex-col gap-2">
      <input
        value={block.title}
        onChange={(e) => onChange({ ...block, title: e.target.value })}
        placeholder="Chart title"
        className="bg-transparent text-sm font-bold outline-none"
      />

      <div className="flex flex-wrap items-center gap-1 self-start rounded-lg border border-border bg-elevated p-0.5">
        {CHART_KINDS.map((k) => (
          <button
            key={k.id}
            onClick={() => onChange({ ...block, kind: k.id })}
            className={`rounded-md px-2 py-1 text-xs font-semibold ${
              block.kind === k.id ? "bg-primary-soft text-primary" : "text-muted-foreground"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {tables.length ? (
        <div className="grid gap-2 sm:grid-cols-3">
          <Dropdown
            compact
            label="Source table"
            placeholder="Choose a table"
            value={block.tableId ?? ""}
            options={tables.map((t) => ({ value: t.id, label: t.name || "Table" }))}
            onChange={(v) =>
              onChange({ ...block, tableId: v || null, labelColumnId: null, valueColumnId: null })
            }
          />
          <Dropdown
            compact
            label="Label column"
            placeholder="Labels column"
            disabled={!table}
            value={block.labelColumnId ?? ""}
            options={(table?.columns ?? []).map((c) => ({ value: c.id, label: c.name }))}
            onChange={(v) => onChange({ ...block, labelColumnId: v || null })}
          />
          <Dropdown
            compact
            label="Values column"
            placeholder="Values column"
            disabled={!table}
            value={block.valueColumnId ?? ""}
            options={(table?.columns ?? []).map((c) => ({ value: c.id, label: c.name }))}
            onChange={(v) => onChange({ ...block, valueColumnId: v || null })}
          />
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Add a table block first — charts read their numbers from a table.
        </p>
      )}

      <ChartBlockView block={block} blocks={blocks} />
    </div>
  );
};
