import { StructureIcon } from "./StructureIcon";
import { STRUCTURES, type StructureKind } from "@/types/structured";
import { STRUCTURE_NAMES } from "@/lib/structured";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useState, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { isAndroidApp } from "@/lib/android-storage";
import {
  BarChart3,
  Code2,
  Heading1,
  LineChart,
  Image as ImageIcon,
  Table as TableIcon,
  Type,
} from "lucide-react";
import { ASK_AI, BLOCK_LABELS } from "@/lib/blocks";
import type { BlockType } from "@/types/board";

const ICONS: Record<BlockType | "ask-ai", React.ReactNode> = {
  "ask-ai": <span>✦</span>,
  text: <Type size={15} />,
  heading: <Heading1 size={15} />,
  code: <Code2 size={15} />,
  image: <ImageIcon size={15} />,
  table: <TableIcon size={15} />,
  chart: <BarChart3 size={15} />,
  graph: <LineChart size={15} />,
  checklist: <span>☑</span>,
  structure: <span>▦</span>,
  algorithm: <span>◇</span>,
};

interface Props {
  anchor?: DOMRect | null;
  onPick: (type: BlockType | "ask-ai", kind?: StructureKind) => void;
  onClose: () => void;
}

/** The Ctrl+Enter command menu: pick what kind of block to insert. */
export const BlockPalette = ({ onPick, onClose, anchor }: Props) => {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [structures, setStructures] = useState(false);
  const choose = (item: { type: BlockType | "ask-ai"; kind?: StructureKind }) => {
    if (item.type === "structure" && !item.kind) {
      setStructures(true);
      setQuery("");
      setActive(0);
    } else if (item.kind) onPick(item.type, item.kind);
    else onPick(item.type);
  };
  const basic = BLOCK_LABELS.filter((b) => b.type !== "structure" && b.type !== "algorithm");
  const structureItems = STRUCTURES.map((kind) => ({
    type: "structure" as const,
    kind,
    label: STRUCTURE_NAMES[kind],
    hint: "Create and edit visually",
  }));
  const algorithm = BLOCK_LABELS.find((b) => b.type === "algorithm")!;
  const items: { type: BlockType | "ask-ai"; label: string; hint: string; kind?: StructureKind }[] =
    (
      structures
        ? [...structureItems, algorithm]
        : query.trim()
          ? [ASK_AI, ...basic, ...structureItems, algorithm]
          : [
              ...basic,
              ASK_AI,
              {
                type: "structure" as const,
                label: "Data structures",
                hint: "Arrays, matrices, trees, graphs & Algorithm",
              },
            ]
    ).filter((b) => (b.label + b.hint).toLowerCase().includes(query.trim().toLowerCase()));

  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
  const [position, setPosition] = useState({ left: 12, top: 80, width: 360, maxHeight: 400 });
  useLayoutEffect(() => {
    const place = () => {
      const v = window.visualViewport,
        x = v?.offsetLeft ?? 0,
        y = v?.offsetTop ?? 0,
        w = v?.width ?? innerWidth,
        h = v?.height ?? innerHeight;
      const width = Math.min(380, w - 24),
        height = Math.min(430, h - 24),
        a = anchor;
      const below = (a?.bottom ?? y + 40) + 8;
      const top =
        below + height <= y + h - 12
          ? below
          : Math.max(y + 12, Math.min((a?.top ?? y + h) - height - 8, y + h - height - 12));
      setPosition({
        left: Math.max(x + 12, Math.min(a?.left ?? x + 12, x + w - width - 12)),
        top: Math.max(y + 12, Math.min(top, y + h - height - 12)),
        width,
        maxHeight: height,
      });
    };
    place();
    window.visualViewport?.addEventListener("resize", place);
    window.addEventListener("resize", place);
    return () => {
      window.visualViewport?.removeEventListener("resize", place);
      window.removeEventListener("resize", place);
    };
  }, [anchor]);
  useEffect(() => {
    setActive(0);
  }, [query]);
  useEffect(() => {
    panel.current
      ?.querySelectorAll<HTMLElement>("[data-block-option]")
      [active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return createPortal(
    <div
      role="dialog"
      aria-label="Slash commands"
      aria-modal="true"
      className="block-palette-overlay fixed inset-0 z-[210] bg-black/15"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      onClick={onClose}
    >
      <div
        ref={panel}
        style={position}
        className="block-palette-panel fixed flex flex-col overflow-hidden rounded-2xl border border-border bg-popover shadow-float animate-slide-down"
        onClick={(e) => e.stopPropagation()}
      >
        {structures && (
          <div className="ds-picker-heading">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setStructures(false);
                setQuery("");
                setActive(0);
              }}
            >
              ← Blocks
            </button>
            <span>Data structures</span>
          </div>
        )}
        <input
          autoFocus={!isAndroidApp()}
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
              if (pick) choose(pick);
            } else if (e.key === "Escape") {
              e.stopPropagation();
              onClose();
            }
          }}
          placeholder={
            structures
              ? "Search structures…"
              : "Add a block — text, heading, images, table, chart, graph"
          }
          className="w-full border-b border-border bg-transparent px-4 py-3 text-sm outline-none"
        />
        <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {items.length ? (
            <div className="palette-options">
              {items.map((item, i) => (
                <button
                  key={item.kind ?? item.type}
                  data-structure-option={!!item.kind || undefined}
                  data-algorithm-option={item.type === "algorithm" || undefined}
                  data-block-option
                  title={item.kind ? item.label : undefined}
                  aria-label={item.label}
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(item)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${
                    i === active ? "bg-primary-soft text-primary" : "hover:bg-accent"
                  }`}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-elevated">
                    {item.kind ? (
                      <StructureIcon kind={item.kind} />
                    ) : item.type === "algorithm" ? (
                      <StructureIcon kind="algorithm" />
                    ) : (
                      ICONS[item.type]
                    )}
                  </span>
                  <span className={item.kind ? "ds-tooltip" : "min-w-0"}>
                    <span className="block truncate text-sm font-bold">{item.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {item.hint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="px-3 py-4 text-sm text-muted-foreground">Nothing matches that.</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
