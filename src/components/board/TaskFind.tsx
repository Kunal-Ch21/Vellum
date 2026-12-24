/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp } from "@/lib/android-storage";
import { collectMatches, ownsNoteFind, type FindTarget } from "@/lib/find-in-note";
import { editorAnchor } from "@/lib/editor-anchor";
import { paintMarks, type Mark } from "@/lib/find-marks";
import { cancelScrollMotion, moveScroll } from "@/lib/scroll-motion";
import { createPortal } from "react-dom";
import { useCallback, useLayoutEffect, useEffect, useRef, useState, type RefObject } from "react";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";

interface TaskFindProps {
  rootRef: RefObject<HTMLElement | null>;
}
type HighlightRegistry = typeof CSS.highlights;
const registry = () => window.CSS?.highlights as HighlightRegistry | undefined;

/** Note-local Find: one shortcut owner, live results, and focus independent of scrolling. */
export const TaskFind = ({ rootRef }: TaskFindProps) => {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState("");
  const [matches, setMatches] = useState<FindTarget[]>([]),
    [active, setActive] = useState(-1);
  const [focusRequest, setFocusRequest] = useState(0);
  const [foreground, setForeground] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null),
    uiRef = useRef<HTMLDivElement>(null),
    panelRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const highlightedInput = useRef<{
    element: HTMLInputElement | HTMLTextAreaElement;
    start: number | null;
    end: number | null;
    direction: "forward" | "backward" | "none" | null;
  } | null>(null);
  const allHighlight = useRef<Highlight | null>(null),
    activeHighlight = useRef<Highlight | null>(null);
  const focusFrame = useRef(0);
  const fallbackRange = useRef<Range | null>(null);
  const focusFind = useCallback((select = false) => {
    cancelAnimationFrame(focusFrame.current);
    focusFrame.current = requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
      if (select) inputRef.current?.select();
    });
  }, []);
  const clearInput = useCallback(() => {
    const previous = highlightedInput.current;
    if (previous) {
      previous.element.removeAttribute("data-find-active");
      if (previous.start !== null && previous.end !== null && previous.element.isConnected) {
        try {
          previous.element.setSelectionRange(
            previous.start,
            previous.end,
            previous.direction ?? undefined,
          );
        } catch {
          /* Some input types have no selection API. */
        }
      }
    }
    highlightedInput.current = null;
  }, []);
  const clearHighlights = useCallback(() => {
    const css = registry();
    if (css?.get("task-find-match") === allHighlight.current) css?.delete("task-find-match");
    if (css?.get("task-find-active") === activeHighlight.current) css?.delete("task-find-active");
    const fallback = fallbackRange.current,
      selection = window.getSelection();
    if (fallback && selection?.rangeCount) {
      const selected = selection.getRangeAt(0);
      if (
        selected.startContainer === fallback.startContainer &&
        selected.startOffset === fallback.startOffset &&
        selected.endContainer === fallback.endContainer &&
        selected.endOffset === fallback.endOffset
      )
        selection.removeAllRanges();
    }
    fallbackRange.current = null;
    allHighlight.current = null;
    activeHighlight.current = null;
    clearInput();
  }, [clearInput]);
  const openFind = useCallback(() => {
    if (!open) restoreFocus.current = document.activeElement as HTMLElement | null;
    setOpen(true);
    setFocusRequest((request) => request + 1);
  }, [open]);
  useLayoutEffect(() => {
    if (open && foreground) focusFind(true);
  }, [open, foreground, focusRequest, focusFind]);
  useEffect(() => {
    if (!open) return;
    const sync = () => setForeground(ownsNoteFind(uiRef.current));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [open]);
  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setMatches([]);
    setActive(-1);
    clearHighlights();
    cancelAnimationFrame(focusFrame.current);
    const previous = restoreFocus.current;
    if (previous?.isConnected && !previous.closest("[data-task-find-ui]"))
      previous.focus({ preventScroll: true });
    else rootRef.current?.focus({ preventScroll: true });
  }, [clearHighlights, rootRef]);

  useEffect(() => {
    if (!open || !foreground) return;
    const root = rootRef.current;
    let frame = 0;
    const refresh = () => {
      clearHighlights();
      const found = collectMatches(root, query);
      setMatches(found);
      setActive(-1);
      const HighlightCtor = window.Highlight;
      if (registry() && HighlightCtor) {
        const highlight = new HighlightCtor();
        for (const item of found) if (item.kind === "text") highlight.add(item.range);
        allHighlight.current = highlight;
        activeHighlight.current = new HighlightCtor();
        registry()!.set("task-find-match", highlight);
        registry()!.set("task-find-active", activeHighlight.current);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(refresh);
    };
    refresh();
    const observer = new MutationObserver(schedule);
    if (root) observer.observe(root, { subtree: true, childList: true, characterData: true });
    root?.addEventListener("input", schedule);
    root?.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      root?.removeEventListener("input", schedule);
      root?.removeEventListener("change", schedule);
      clearHighlights();
    };
  }, [open, foreground, focusRequest, query, rootRef, clearHighlights]);
  useEffect(
    () => () => {
      cancelAnimationFrame(focusFrame.current);
      clearHighlights();
    },
    [clearHighlights],
  );

  const visit = useCallback(
    (direction: -1 | 1) => {
      const found = collectMatches(rootRef.current, query);
      setMatches(found);
      if (!found.length) {
        setActive(-1);
        clearInput();
        return;
      }
      const next =
        active < 0
          ? direction > 0
            ? 0
            : found.length - 1
          : (active + direction + found.length) % found.length;
      setActive(next);
      clearInput();
      const target = found[next]!;
      let rect: DOMRect | undefined;
      if (target.kind === "input") {
        highlightedInput.current = {
          element: target.element,
          start: target.element.selectionStart,
          end: target.element.selectionEnd,
          direction: target.element.selectionDirection,
        };
        try {
          target.element.setSelectionRange(target.start, target.end);
        } catch {
          /* Number/date inputs do not support setSelectionRange. */
        }
        target.element.setAttribute("data-find-active", "true");
        rect = editorAnchor(target.element);
      } else {
        const highlight = activeHighlight.current;
        if (highlight && registry()) {
          highlight.clear();
          highlight.add(target.range);
        } else {
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(target.range);
          fallbackRange.current = target.range;
        }
        rect = target.range.getBoundingClientRect?.();
      }
      const root = rootRef.current;
      if (root && rect) {
        const outer = root.getBoundingClientRect();
        // Move only the note's scroller, not the page, toolbar, or Find input.
        if (rect.top < outer.top + 40 || rect.bottom > outer.bottom - 40)
          moveScroll(root, root.scrollTop + rect.top - outer.top - root.clientHeight * 0.45);
      }
      inputRef.current?.focus({ preventScroll: true });
    },
    [rootRef, query, active, clearInput],
  );
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!ownsNoteFind(uiRef.current)) return;
      // Over the AI panel, Ctrl+F searches the chat instead.
      if (document.querySelector(".ai-panel:hover, .ai-panel:focus-within")) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        event.stopPropagation();
        openFind();
      } else if (open && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (
        open &&
        (event.key === "F3" ||
          ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "g"))
      ) {
        event.preventDefault();
        event.stopPropagation();
        visit(event.shiftKey ? -1 : 1);
      }
    };
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [open, openFind, close, visit]);

  const [position, setPosition] = useState({ left: 12, top: 12, width: 360 });
  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const place = () => {
      const anchor = uiRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const v = window.visualViewport,
        left = v?.offsetLeft ?? 0,
        top = v?.offsetTop ?? 0,
        w = v?.width ?? innerWidth,
        h = v?.height ?? innerHeight;
      const width = Math.max(0, Math.min(400, w - 24)),
        height = panelRef.current?.offsetHeight || 100;
      const bottom = top + h - 12;
      const below = anchor.bottom + 8;
      const y = below + height <= bottom ? below : anchor.top - height - 8;
      const next = {
        left: Math.max(left + 12, Math.min(anchor.right - width, left + w - width - 12)),
        top: Math.max(top + 12, Math.min(y, bottom - height)),
        width,
      };
      setPosition((old) =>
        Object.keys(next).every(
          (key) => Math.abs(old[key as keyof typeof old] - next[key as keyof typeof next]) < 0.5,
        )
          ? old
          : next,
      );
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };
    place();
    const observer = new ResizeObserver(schedule);
    if (panelRef.current) observer.observe(panelRef.current);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [open]);
  useEffect(() => {
    const root = rootRef.current;
    if (!open || !root) return;
    const cancel = () => cancelScrollMotion(root);
    root.addEventListener("wheel", cancel, { passive: true });
    root.addEventListener("pointerdown", cancel, { passive: true });
    return () => {
      root.removeEventListener("wheel", cancel);
      root.removeEventListener("pointerdown", cancel);
      cancel();
    };
  }, [open, rootRef]);

  // Draw every match that sits in a text box, the current one darker.
  useEffect(() => {
    const root = rootRef.current;
    if (!open || !foreground || !root) return;
    const marks: Mark[] = matches.flatMap((m, i) =>
      m.kind === "input"
        ? [{ element: m.element, start: m.start, end: m.end, active: i === active }]
        : [],
    );
    if (!marks.length) return;
    const layer = document.createElement("div");
    layer.className = "find-marks";
    layer.setAttribute("data-task-find-ui", "");
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => paintMarks(layer, marks, root));
    };
    paintMarks(layer, marks, root);
    window.addEventListener("scroll", paint, true);
    window.addEventListener("resize", paint);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(paint);
    observer?.observe(root);
    for (const mark of marks) observer?.observe(mark.element);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", paint, true);
      window.removeEventListener("resize", paint);
      observer?.disconnect();
      layer.remove();
    };
  }, [open, foreground, matches, active, rootRef]);

  return (
    <div
      ref={uiRef}
      className="relative flex shrink-0 justify-end"
      data-task-find-ui
      data-task-find-launcher
    >
      <button
        className={`icon-button size-8 ${open ? "bg-primary-soft text-primary" : ""}`}
        aria-label="Find in note"
        aria-expanded={open}
        title={isAndroidApp() ? "Find in note" : "Find in note (Ctrl+F)"}
        onClick={openFind}
      >
        <Search size={16} />
      </button>
      {open && foreground
        ? createPortal(
            <div
              ref={panelRef}
              role="search"
              aria-label="Find in current note"
              data-task-find-ui
              data-task-find-panel
              style={position}
              className="fixed z-[180] overflow-hidden rounded-xl border border-border bg-popover p-2.5 text-popover-foreground shadow-float"
              onKeyDown={(event) => {
                if (event.key === "Tab") {
                  const controls = [
                    ...panelRef.current!.querySelectorAll<HTMLElement>(
                      "input,button:not(:disabled)",
                    ),
                  ];
                  const index = controls.indexOf(document.activeElement as HTMLElement);
                  if (
                    (event.shiftKey && index === 0) ||
                    (!event.shiftKey && index === controls.length - 1)
                  ) {
                    event.preventDefault();
                    controls[event.shiftKey ? controls.length - 1 : 0]?.focus({
                      preventScroll: true,
                    });
                  }
                }
              }}
            >
              <div className="flex min-w-0 items-center gap-2">
                <Search size={16} className="shrink-0 text-muted-foreground" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find in this note"
                  aria-label="Find in this note"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      visit(event.shiftKey ? -1 : 1);
                    }
                  }}
                  className="min-w-0 flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
                />
                <button
                  className="icon-button size-8 shrink-0"
                  aria-label="Close find"
                  onClick={close}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 border-t border-border pt-1.5">
                <span
                  role="status"
                  aria-live="polite"
                  className="min-w-0 text-xs tabular-nums text-muted-foreground"
                >
                  {!query
                    ? "Type to search"
                    : matches.length
                      ? active < 0
                        ? `${matches.length} found`
                        : `${active + 1} / ${matches.length}`
                      : "0 matches"}
                </span>
                <div className="flex gap-1">
                  <button
                    className="icon-button size-8"
                    aria-label="Previous match"
                    disabled={!matches.length}
                    onClick={() => visit(-1)}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    className="icon-button size-8"
                    aria-label="Next match"
                    disabled={!matches.length}
                    onClick={() => visit(1)}
                  >
                    <ArrowDown size={15} />
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};
