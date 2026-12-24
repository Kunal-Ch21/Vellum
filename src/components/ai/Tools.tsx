import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  BarChart3,
  Blocks,
  BookOpen,
  CalendarClock,
  Code2,
  Copy,
  Eraser,
  Hash,
  Link2,
  ListChecks,
  ListTree,
  Network,
  Palette,
  Replace,
  Search,
  ArrowDownAZ,
  Sparkles,
  SquareDashed,
  Tags,
  Type,
  WholeWord,
  type LucideIcon,
  Image as ImageIcon,
} from "lucide-react";
import type { Stats } from "@/lib/ai/notes";
import { TOOLS, type ToolId } from "@/lib/ai/tools";

const ICONS: Record<ToolId, LucideIcon> = {
  outline: ListTree,
  words: WholeWord,
  todo: ListChecks,
  due: CalendarClock,
  tags: Tags,
  links: Link2,
  twins: Copy,
  spacing: Eraser,
  lines: SquareDashed,
  sink: ArrowDownToLine,
  sort: ArrowDownAZ,
  untick: ListChecks,
  name: Type,
  colors: Palette,
};

const look = (preset: string): [LucideIcon, string, string] => {
  if (/quiz|blank|flashcard|study/i.test(preset))
    return [BookOpen, "Study", "Practise from your own words"];
  if (/summar|key points/i.test(preset))
    return [Sparkles, "Study", "The sentences that matter most"];
  if (/code/i.test(preset)) return [Code2, "Make blocks", "Sort out program code"];
  if (/table|chart|algorithm/i.test(preset)) return [Blocks, "Make blocks", "Built from your text"];
  return [Network, "Canvas", "Arrange your notes"];
};

interface Item {
  group: string;
  name: string;
  about: string;
  Icon: LucideIcon;
  run: () => void;
}

/** Ready-made actions that run on the device. */
export function ToolsMenu({
  scope,
  presets,
  onRun,
  onTool,
  onStats,
  onReplace,
  onPictures,
  onBack,
}: {
  scope: string;
  presets: readonly string[];
  onRun: (preset: string) => void;
  onTool: (id: ToolId, name: string) => void;
  onStats: () => void;
  onReplace: () => void;
  onPictures: (query: string, count: number) => void;
  onBack: () => void;
}) {
  const [search, setSearch] = useState("");
  const [asking, setAsking] = useState(false);
  const [subject, setSubject] = useState("");
  const [count, setCount] = useState(3);
  const items: Item[] = [
    {
      group: "Look through",
      name: "Statistics",
      about: "Words, blocks, totals and progress",
      Icon: BarChart3,
      run: onStats,
    },
    ...TOOLS.map((t) => ({ ...t, Icon: ICONS[t.id], run: () => onTool(t.id, t.name) })),
    {
      group: "Tidy up",
      name: "Replace words…",
      about: "Change a word everywhere",
      Icon: Replace,
      run: onReplace,
    },
    {
      group: "Make blocks",
      name: "Find pictures",
      about: "Search online, no AI needed",
      Icon: ImageIcon,
      run: () => setAsking(true),
    },
    ...presets.map((p) => {
      const [Icon, group, about] = look(p);
      return { group, name: p, about, Icon, run: () => onRun(p) };
    }),
  ];
  const wanted = search.trim().toLowerCase();
  const shown = items.filter((i) =>
    `${i.name} ${i.about} ${i.group}`.toLowerCase().includes(wanted),
  );
  return (
    <div className="ai-body ai-tool-menu">
      <div className="ai-tool-head">
        <button type="button" className="ai-btn" onClick={onBack}>
          <ArrowLeft size={14} /> Back to chat
        </button>
        <span className="ai-offline">
          <Hash size={12} /> On your device
        </span>
      </div>
      <label className="ai-search">
        <Search size={15} />
        <input
          type="search"
          aria-label="Search tools"
          placeholder={`Search tools for ${scope}…`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
        />
      </label>
      {asking && (
        <form
          className="ai-find"
          onSubmit={(e) => {
            e.preventDefault();
            if (subject.trim()) onPictures(subject.trim(), count);
          }}
        >
          <b>Find pictures</b>
          <input
            autoFocus
            aria-label="Pictures of"
            placeholder="Pictures of… for example: blue whale"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
          <label>
            How many
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="ai-btn" disabled={!subject.trim()}>
            Search
          </button>
          <small>Needs the internet. Safe search is always on.</small>
        </form>
      )}
      {["Study", "Look through", "Tidy up", "Make blocks", "Canvas"].map((group) => {
        const list = shown.filter((i) => i.group === group);
        return list.length ? (
          <section key={group}>
            <h4>{group}</h4>
            <div>
              {list.map((item, i) => (
                <button
                  type="button"
                  key={item.name}
                  data-group={group}
                  style={{ animationDelay: `${i * 30}ms` }}
                  onClick={item.run}
                >
                  <i>
                    <item.Icon size={16} />
                  </i>
                  <b>{item.name}</b>
                  <small>{item.about}</small>
                </button>
              ))}
            </div>
          </section>
        ) : null;
      })}
      {!shown.length && <p className="ai-muted">No tool matches.</p>}
    </div>
  );
}

export function StatsCard({ stats }: { stats: Stats }) {
  return (
    <div className="ai-stats">
      <b>Statistics · {stats.title}</b>
      <dl>
        {stats.rows.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {stats.bars.map((group) => {
        const most = Math.max(...group.data.map(([, n]) => n));
        return (
          <section key={group.title}>
            <small>{group.title}</small>
            {group.data.map(([name, n]) => (
              <div key={name} className="ai-bar">
                <span>{name}</span>
                <i style={{ width: `${(n / most) * 100}%` }} />
                <em>{n}</em>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
