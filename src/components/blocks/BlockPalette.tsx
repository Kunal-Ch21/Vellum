/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useState } from "react";
import {
  BarChart3,
  Code2,
  Heading1,
  LineChart,
  Image as ImageIcon,
  Table as TableIcon,
  Type,
} from "lucide-react";
import { BLOCK_LABELS } from "@/lib/blocks";
import type { BlockType } from "@/types/board";

const ICONS: Record<BlockType, React.ReactNode> = {
  text: <Type size={15} />,
  heading: <Heading1 size={15} />,
  code: <Code2 size={15} />,
  image: <ImageIcon size={15} />,
  table: <TableIcon size={15} />,
  chart: <BarChart3 size={15} />,
  graph: <LineChart size={15} />,
};

interface Props {
  onPick: (type: BlockType) => void;
  onClose: () => void;
}

/** The Ctrl+Enter command menu: pick what kind of block to insert. */
export const BlockPalette = ({ onPick, onClose }: Props) => {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const items = BLOCK_LABELS.filter((b) =>
    (b.label + b.hint).toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => setActive(0), [query]);

  return (
    <div
      role="dialog"
      aria-label="Slash commands"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/40 px-4 pt-[18vh]"
      onClick={onClose}
    >
      <div
        className="surface-panel w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-popover shadow-float animate-slide-down"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(items.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              const pick = items[active];
              if (pick) onPick(pick.type);
            } else if (e.key === "Escape") {
              e.stopPropagation();
              onClose();
            }
          }}
          placeholder="Add a block — text, heading, images, table, chart, graph"
          className="w-full border-b border-border bg-transparent px-4 py-3 text-sm outline-none"
        />
        <div className="max-h-72 overflow-y-auto p-1.5">
          {items.length ? (
            items.map((item, i) => (
              <button
                key={item.type}
                onMouseEnter={() => setActive(i)}
                onClick={() => onPick(item.type)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${
                  i === active ? "bg-primary-soft text-primary" : "hover:bg-accent"
                }`}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated">
                  {ICONS[item.type]}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{item.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{item.hint}</span>
                </span>
              </button>
            ))
          ) : (
            <p className="px-3 py-4 text-sm text-muted-foreground">Nothing matches that.</p>
          )}
        </div>
      </div>
    </div>
  );
};
