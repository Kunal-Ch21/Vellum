import { useEffect, useState, type RefObject } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";

type Registry = { set: (name: string, value: unknown) => void; delete: (name: string) => void };
type Painter = new (...ranges: Range[]) => unknown;

/** Every place the words appear in the visible messages. */
function ranges(root: HTMLElement, query: string): Range[] {
  const out: Range[] = [];
  const word = query.toLowerCase();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest("[hidden],style,.ai-steps,.ai-copy")) continue;
    const text = (node.nodeValue ?? "").toLowerCase();
    for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) {
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + word.length);
      out.push(range);
    }
  }
  return out;
}

/** Find in the open chat. Matches are painted over the text without changing it. */
export function FindBar({
  root,
  onClose,
  version,
}: {
  root: RefObject<HTMLElement | null>;
  onClose: () => void;
  version: unknown;
}) {
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<Range[]>([]);

  useEffect(() => {
    const next = query.trim() && root.current ? ranges(root.current, query.trim()) : [];
    setFound(next);
    // Start at the newest match, which is nearest to where the reader is.
    setAt(Math.max(0, next.length - 1));
  }, [query, version, root]);

  useEffect(() => {
    const registry = (globalThis.CSS as unknown as { highlights?: Registry } | undefined)
      ?.highlights;
    const Highlight = (globalThis as unknown as { Highlight?: Painter }).Highlight;
    const current = found[at];
    if (registry && Highlight) {
      registry.set("ai-find", new Highlight(...found));
      registry.set("ai-find-now", new Highlight(...(current ? [current] : [])));
    }
    current?.startContainer.parentElement?.scrollIntoView?.({ block: "center" });
    return () => {
      registry?.delete("ai-find");
      registry?.delete("ai-find-now");
    };
  }, [found, at]);

  const go = (step: number) =>
    found.length && setAt((n) => (n + step + found.length) % found.length);
  return (
    <div className="ai-findbar" role="search">
      <Search size={15} />
      <input
        autoFocus
        aria-label="Find in chat"
        placeholder="Find in this chat…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") go(e.shiftKey ? -1 : 1);
          if (e.key === "Escape") onClose();
        }}
      />
      <small role="status">
        {query.trim() ? (found.length ? `${at + 1} of ${found.length}` : "No match") : ""}
      </small>
      <button
        type="button"
        aria-label="Previous match"
        disabled={!found.length}
        onClick={() => go(-1)}
      >
        <ChevronUp size={15} />
      </button>
      <button type="button" aria-label="Next match" disabled={!found.length} onClick={() => go(1)}>
        <ChevronDown size={15} />
      </button>
      <button type="button" aria-label="Close find" onClick={onClose}>
        <X size={15} />
      </button>
    </div>
  );
}
