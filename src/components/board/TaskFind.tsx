/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import {createPortal} from "react-dom";
import { useLayoutEffect, useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";

type TextTarget = { kind: "text"; node: Text; start: number; end: number };
type InputTarget = {
  kind: "input";
  element: HTMLInputElement | HTMLTextAreaElement;
  start: number;
  end: number;
};
type FindTarget = TextTarget | InputTarget;

const collectMatches = (root: HTMLElement | null, query: string): FindTarget[] => {
  if (!root || !query) return [];
  const matches: FindTarget[] = [];
  const needle = query.toLocaleLowerCase();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let current: Node | null = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const element = current as HTMLElement;
      if (element.closest("[data-task-find-ui]")) {
        current = walker.nextNode();
        continue;
      }
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        const value = element.value.toLocaleLowerCase();
        let index = value.indexOf(needle);
        while (index >= 0) {
          matches.push({ kind: "input", element, start: index, end: index + query.length });
          index = value.indexOf(needle, index + Math.max(query.length, 1));
        }
      }
    } else if (current.nodeType === Node.TEXT_NODE) {
      const node = current as Text;
      if (node.parentElement?.closest("textarea, input, select, [data-task-find-ui]")) {
        current = walker.nextNode();
        continue;
      }
      const value = (node.textContent ?? "").toLocaleLowerCase();
      let index = value.indexOf(needle);
      while (index >= 0) {
        matches.push({ kind: "text", node, start: index, end: index + query.length });
        index = value.indexOf(needle, index + Math.max(query.length, 1));
      }
    }
    current = walker.nextNode();
  }
  return matches;
};

interface TaskFindProps {
  rootRef: RefObject<HTMLElement | null>;
}

/** Literal Find restricted to the open editor, with visible match and active-match highlights. */
export const TaskFind = ({ rootRef }: TaskFindProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<FindTarget[]>([]);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const allHighlightRef = useRef<Highlight | null>(null);
  const activeHighlightRef = useRef<Highlight | null>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(true);
      } else if (open && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", onShortcut, true);
    return () => window.removeEventListener("keydown", onShortcut, true);
  }, [open]);

  useEffect(() => {
    const found = collectMatches(rootRef.current, query);
    setMatches(found);
    setActive(-1);
    const css = (window as Window & { CSS?: typeof CSS }).CSS;
    const HighlightCtor = (window as Window & { Highlight?: new (...ranges: Range[]) => Highlight })
      .Highlight;
    if (css?.highlights && HighlightCtor) {
      allHighlightRef.current = new HighlightCtor(
        ...found.flatMap((item) => {
          if (item.kind !== "text") return [];
          const range = document.createRange();
          range.setStart(item.node, item.start);
          range.setEnd(item.node, item.end);
          return [range];
        }),
      );
      activeHighlightRef.current = new HighlightCtor();
      css.highlights.set("task-find-match", allHighlightRef.current);
      css.highlights.set("task-find-active", activeHighlightRef.current);
    }
    return () => {
      css?.highlights?.delete("task-find-match");
      css?.highlights?.delete("task-find-active");
    };
  }, [query, open, rootRef]);

  const visit = (direction: -1 | 1) => {
    const found = collectMatches(rootRef.current, query);
    setMatches(found);
    if (!found.length) {
      setActive(-1);
      return;
    }
    const next =
      active < 0
        ? direction > 0
          ? 0
          : found.length - 1
        : (active + direction + found.length) % found.length;
    setActive(next);
    const target = found[next];
    if (!target) return;
    if (target.kind === "input") {
      target.element.scrollIntoView({ block: "center", behavior: "smooth" });
      inputRef.current?.focus();
    } else {
      const range = document.createRange();
      range.setStart(target.node, target.start);
      range.setEnd(target.node, target.end);
      const css = (window as Window & { CSS?: typeof CSS }).CSS;
      const activeHighlight = activeHighlightRef.current;
      if (activeHighlight && css?.highlights) {
        activeHighlight.clear();
        activeHighlight.add(range);
      } else {
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      target.node.parentElement?.scrollIntoView({ block: "center", behavior: "smooth" });
      inputRef.current?.focus();
    }
  };

  function close() {
    setOpen(false);
    setQuery("");
    setMatches([]);
    setActive(-1);
    const css = (window as Window & { CSS?: typeof CSS }).CSS;
    css?.highlights?.delete("task-find-match");
    css?.highlights?.delete("task-find-active");
    window.getSelection()?.removeAllRanges();
  }

  const uiRef=useRef<HTMLDivElement>(null);
  const [position,setPosition]=useState({left:8,top:8,width:320});
  useLayoutEffect(()=>{if(!open)return;const place=()=>{const r=uiRef.current?.getBoundingClientRect();if(!r)return;const width=Math.min(384,innerWidth-24);setPosition({left:Math.max(12,Math.min(r.right-width,innerWidth-width-12)),top:Math.max(12,Math.min(r.bottom+8,innerHeight-70)),width});};place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);return()=>{window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);};},[open]);
  return (
    <div ref={uiRef} className="relative flex shrink-0 justify-end" data-task-find-ui>
      {open ? createPortal(
        <div data-task-find-ui style={position}
          data-task-find-panel
          className="fixed z-[180] overflow-hidden rounded-lg border border-border bg-popover p-2.5 text-popover-foreground shadow-float"
        >
          <div className="flex min-w-0 items-center gap-1">
            <Search size={15} className="shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  visit(event.shiftKey ? -1 : 1);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  close();
                }
              }}
              placeholder="Find in this note"
              aria-label="Find in this note"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-muted-foreground">
              {matches.length
                ? active < 0
                  ? `${matches.length} found`
                  : `${active + 1} / ${matches.length}`
                : "0 matches"}
            </span>
            <button
              className="icon-button size-7 shrink-0"
              aria-label="Previous match"
              onClick={() => visit(-1)}
            >
              <ArrowUp size={14} />
            </button>
            <button
              className="icon-button size-7 shrink-0"
              aria-label="Next match"
              onClick={() => visit(1)}
            >
              <ArrowDown size={14} />
            </button>
            <button className="icon-button size-7 shrink-0" aria-label="Close find" onClick={close}>
              <X size={14} />
            </button>
          </div>
        </div>,document.body
      ) : (
        <button
          className="icon-button size-8"
          aria-label="Find in note"
          title="Find in note (Ctrl+F)"
          onClick={() => setOpen(true)}
        >
          <Search size={15} />
        </button>
      )}
    </div>
  );
};
