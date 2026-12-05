'use client';
import Select from './Select';
import { useState } from 'react';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  Table2,
  ChartNoAxesColumnIncreasing,
  Plus,
  ChevronDown,
  FunctionSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { columnLabel, evaluateCell } from '@/lib/formulas';
import { useStudio } from './StudioContext';
import Graph from './Graph';
import { resolveAsset } from '@/lib/vlmBinary';
export function TableBlock({ node }: NodeViewProps) {
  const { note, updateNote, mode } = useStudio(),
    table = note.tables.find((t) => t.id === node.attrs.id);
  const [selected, setSelected] = useState<[number, number]>([0, 0]);
  const [editing, setEditing] = useState<string | null>(null);
  if (!table) return <NodeViewWrapper>Table unavailable</NodeViewWrapper>;
  const [r, c] = selected;
  const save = (row: number, col: number, value: string) => {
    const rows = table.rows.map((a) => [...a]);
    rows[row][col] = value;
    updateNote({ tables: note.tables.map((t) => (t.id === table.id ? { ...t, rows } : t)) });
  };
  return (
    <NodeViewWrapper className="data-block table-block" contentEditable={false}>
      <div className="block-header">
        <div>
          <Table2 size={15} />
          <span>{table.name}</span>
        </div>
        <span className="tiny-badge">TABLE</span>
      </div>
      <div className="formula-bar">
        <span className="cell-address">
          {columnLabel(c)}
          {r + 1}
        </span>
        <FunctionSquare size={13} />
        <input
          aria-label="Cell formula"
          placeholder="Enter a value or =SUM(A1:A5)"
          value={table.rows[r]?.[c] ?? ''}
          readOnly={mode === 'readonly'}
          onChange={(e) => save(r, c, e.target.value)}
        />
      </div>
      <div className="table-scroll">
        <table className="smart-table">
          <thead>
            <tr>
              <th></th>
              {table.headers.map((h, i) => (
                <th key={i}>
                  <span className="column-letter">{columnLabel(i)}</span>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr key={ri} className={row[0] === 'Total' ? 'total-row' : ''}>
                <td>{ri + 1}</td>
                {row.map((val, ci) => (
                  <td
                    key={ci}
                    className={r === ri && c === ci ? 'selected-cell' : ''}
                    onClick={() => setSelected([ri, ci])}
                  >
                    <input
                      aria-label={`${columnLabel(ci)}${ri + 1}`}
                      readOnly={mode === 'readonly'}
                      value={
                        editing === `${ri}:${ci}` ? val : String(evaluateCell(table.rows, ri, ci))
                      }
                      onFocus={() => {
                        setSelected([ri, ci]);
                        setEditing(`${ri}:${ci}`);
                      }}
                      onBlur={() => setEditing(null)}
                      onChange={(e) => save(ri, ci, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>
          {table.rows.length} rows · {table.headers.length} columns
        </span>
        {mode !== 'readonly' && (
          <button
            title="Add row"
            onClick={() => {
              const rows = [...table.rows, table.headers.map(() => '')];
              updateNote({
                tables: note.tables.map((t) => (t.id === table.id ? { ...t, rows } : t)),
              });
            }}
          >
            <Plus size={12} /> Row
          </button>
        )}
      </div>
    </NodeViewWrapper>
  );
}
const COLORS = ['#60bfdb', '#8d9ce5', '#a990d7', '#67bbb0', '#d7b17d', '#86a9d5'];
export function ChartBlock({ node, updateAttributes }: NodeViewProps) {
  const { note, mode } = useStudio();
  const table = note.tables.find((t) => t.id === node.attrs.id) || note.tables[0];
  const type = node.attrs.chart || 'bar';
  const data =
    table?.rows
      .map((row, i) => ({
        name: String(evaluateCell(table.rows, i, 0)),
        value: Number(evaluateCell(table.rows, i, 1)) || 0,
      }))
      .filter((d) => d.name !== 'Total') ?? [];
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="var(--border)" />
      <XAxis
        dataKey="name"
        tick={{ fontSize: 10, fill: 'var(--muted)' }}
        axisLine={false}
        tickLine={false}
        dy={7}
      />
      <YAxis
        width={30}
        tick={{ fontSize: 10, fill: 'var(--muted)' }}
        axisLine={false}
        tickLine={false}
      />
      <Tooltip
        contentStyle={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          fontSize: 11,
        }}
        cursor={{ fill: 'var(--accent-soft)' }}
      />
    </>
  );
  return (
    <NodeViewWrapper className="data-block chart-block" contentEditable={false}>
      <div className="block-header">
        <div>
          <ChartNoAxesColumnIncreasing size={15} />
          <span>Amplitude over time</span>
        </div>
        <Select
          aria-label="Chart type"
          value={type}
          disabled={mode === 'readonly'}
          onChange={(e) => updateAttributes({ chart: e.target.value })}
        >
          <option value="bar">Bar</option>
          <option value="line">Line</option>
          <option value="area">Area</option>
          <option value="pie">Pie</option>
        </Select>
      </div>
      <div className="chart-body">
        <ResponsiveContainer width="100%" height={215}>
          {type === 'line' ? (
            <LineChart data={data} margin={{ top: 18, right: 12, bottom: 8, left: -8 }}>
              {axes}
              <Line
                type="monotone"
                dataKey="value"
                stroke={COLORS[0]}
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          ) : type === 'area' ? (
            <AreaChart data={data} margin={{ top: 18, right: 12, bottom: 8, left: -8 }}>
              {axes}
              <Area
                type="monotone"
                dataKey="value"
                stroke={COLORS[0]}
                fill={COLORS[1]}
                fillOpacity={0.35}
              />
            </AreaChart>
          ) : type === 'pie' ? (
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={44}
                outerRadius={76}
                paddingAngle={3}
              >
                {data.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 18, right: 12, bottom: 8, left: -8 }}>
              {axes}
              <Bar dataKey="value" fill={COLORS[0]} radius={[3, 3, 0, 0]} maxBarSize={24}>
                {data.map((_, i) => (
                  <Cell key={i} fill={i % 2 === 0 ? COLORS[0] : COLORS[1]} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <div className="chart-footer">
        <span className="chart-legend">
          <i /> Amplitude
        </span>
        <span className="chart-source">
          <i />{' '}
          <Select
            title="Bound table"
            aria-label="Chart source table"
            value={table?.id ?? ''}
            disabled={mode === 'readonly'}
            onChange={(e) => updateAttributes({ id: e.target.value })}
          >
            {note.tables.map((t) => (
              <option value={t.id} key={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </span>
      </div>
      {!table && <div className="chart-empty">Insert a smart table to connect your data.</div>}
    </NodeViewWrapper>
  );
}
export function GraphBlock() {
  return (
    <NodeViewWrapper className="embedded-graph" contentEditable={false}>
      <Graph embedded />
    </NodeViewWrapper>
  );
}
export function AttachmentBlock({ node }: NodeViewProps) {
  const { note, notify } = useStudio();
  const asset = note.assets.find((a) => a.id === node.attrs.id);
  return (
    <NodeViewWrapper className="attachment-card" contentEditable={false}>
      <span>↳</span>
      <div>
        <strong>{asset?.name ?? node.attrs.name ?? 'Attachment'}</strong>
        <small>
          {asset
            ? `${((asset.size ?? asset.bytes.length) / 1024).toFixed(1)} KB · Stored locally`
            : 'File reference · binary not included'}
        </small>
      </div>
      <button
        className="secondary-button"
        onClick={async () => {
          if (!asset) {
            notify('This is a file reference; binary data was not included.');
            return;
          }
          const loaded = await resolveAsset(note, asset);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(
            new Blob([new Uint8Array(loaded.bytes)], { type: asset.mime }),
          );
          a.download = asset.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Download
      </button>
    </NodeViewWrapper>
  );
}
