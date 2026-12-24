/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type SetStateAction,
  type CSSProperties,
} from "react";
import { useEditorChoice } from "@/lib/editor-preferences";
import { cancelScrollMotion } from "@/lib/scroll-motion";
export const clampNoteZoom = (value: number) => Math.min(2, Math.max(0.5, value));
type Anchor = { x: number; y: number; localX: number; localY: number };
/** Freeze the document's layout width, then magnify and scroll around a document
 * point. Text does not reflow as fingers move. The surrounding UI never scales. */
export function useNoteZoom(root: RefObject<HTMLElement | null>, scopeKey?: string) {
  const [enabled, setEnabled] = useEditorChoice("note-zoom-enabled");
  const [scale, updateScale] = useState(1);
  const [revision, bump] = useState(0);
  const [width, setWidth] = useState<number>();
  const contentRef = useRef<HTMLElement | null>(null);
  const live = useRef(1),
    pending = useRef<Anchor | null>(null),
    frame = useRef(0);
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  useEffect(() => {
    const sync = (event: Event) => setEnabled((event as CustomEvent<boolean>).detail);
    window.addEventListener("vellum:note-zoom", sync);
    return () => window.removeEventListener("vellum:note-zoom", sync);
  }, [setEnabled]);
  const toggle = (value: boolean) => {
    setEnabled(value);
    window.dispatchEvent(new CustomEvent("vellum:note-zoom", { detail: value }));
  };
  useLayoutEffect(() => {
    const viewport = root.current,
      content = contentRef.current;
    if (!viewport || !content) return;
    const measure = () => {
      const previous = {
        width: content.style.width,
        maxWidth: content.style.maxWidth,
        zoom: content.style.zoom,
      };
      content.style.width = "";
      content.style.maxWidth = "";
      content.style.zoom = "1";
      const natural = content.offsetWidth;
      Object.assign(content.style, previous);
      if (natural > 0) setWidth(natural);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(viewport);
    return () => observer?.disconnect();
  }, [root, enabled, scopeKey]);
  const anchorAt = useCallback(
    (x?: number, y?: number): Anchor | null => {
      const viewport = root.current,
        content = contentRef.current;
      if (!viewport || !content) return null;
      const v = viewport.getBoundingClientRect(),
        r = content.getBoundingClientRect();
      const px = x ?? v.left + viewport.clientWidth / 2,
        py = y ?? v.top + viewport.clientHeight / 2;
      return {
        x: px,
        y: py,
        localX: (px - r.left) / scaleRef.current,
        localY: (py - r.top) / scaleRef.current,
      };
    },
    [root],
  );
  const apply = useCallback((value: number, anchor: Anchor | null) => {
    pending.current = anchor;
    live.current = clampNoteZoom(value);
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      updateScale(live.current);
      bump((value) => value + 1);
    });
  }, []);
  const setScale = useCallback(
    (value: SetStateAction<number>) => {
      apply(typeof value === "function" ? value(live.current) : value, anchorAt());
    },
    [apply, anchorAt],
  );
  useLayoutEffect(() => {
    const viewport = root.current,
      content = contentRef.current;
    if (viewport && content && pending.current && enabled) {
      const anchor = pending.current;
      const r = content.getBoundingClientRect();
      viewport.scrollLeft += r.left + anchor.localX * scale - anchor.x;
      viewport.scrollTop += r.top + anchor.localY * scale - anchor.y;
    }
    pending.current = null;
    live.current = enabled ? scale : 1;
  }, [scale, enabled, width, root, revision]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    const element = root.current;
    if (!element || !enabled) return;
    const owns = () => {
      if (typeof element.checkVisibility === "function" && !element.checkVisibility()) return false;
      const top = [...document.querySelectorAll('[role="dialog"]')].at(-1);
      return top ? top.contains(element) : true;
    };
    const key = (event: KeyboardEvent) => {
      if (!owns() || event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey)
        return;
      const direction = ["+", "="].includes(event.key)
        ? 1
        : ["-", "_"].includes(event.key)
          ? -1
          : 0;
      if (!direction && event.key !== "0") return;
      event.preventDefault();
      event.stopPropagation();
      cancelScrollMotion(element);
      setScale(direction ? live.current + direction * 0.1 : 1);
    };
    const wheel = (event: WheelEvent) => {
      if (!owns() || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      cancelScrollMotion(element);
      apply(live.current * Math.exp(-event.deltaY * 0.005), anchorAt(event.clientX, event.clientY));
    };
    const geometry = (event: TouchEvent) => {
      const a = event.touches[0]!,
        b = event.touches[1]!;
      return {
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      };
    };
    let pinch: {
      distance: number;
      scale: number;
      anchor: Anchor | null;
      x: number;
      y: number;
      moved: boolean;
    } | null = null;
    const start = (event: TouchEvent) => {
      if (event.touches.length !== 2 || !owns()) {
        pinch = null;
        return;
      }
      const g = geometry(event);
      pinch = { ...g, scale: live.current, anchor: anchorAt(g.x, g.y), moved: false };
      cancelScrollMotion(element);
      if (event.cancelable) event.preventDefault();
    };
    const move = (event: TouchEvent) => {
      if (!pinch || event.touches.length !== 2 || !owns()) return;
      const g = geometry(event);
      if (
        !pinch.moved &&
        Math.max(Math.abs(g.distance - pinch.distance), Math.hypot(g.x - pinch.x, g.y - pinch.y)) <
          5
      )
        return;
      pinch.moved = true;
      event.preventDefault();
      apply(
        (pinch.scale * g.distance) / Math.max(1, pinch.distance),
        pinch.anchor ? { ...pinch.anchor, x: g.x, y: g.y } : null,
      );
    };
    const end = () => {
      pinch = null;
    };
    window.addEventListener("keydown", key);
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("touchstart", start, { passive: false });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", end);
    return () => {
      window.removeEventListener("keydown", key);
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", end);
    };
  }, [root, enabled, scopeKey, setScale, apply, anchorAt]);
  const surfaceRef = useCallback((element: HTMLElement | null) => {
    contentRef.current = element;
  }, []);
  const style: CSSProperties = {
    zoom: enabled ? scale : 1,
    ...(enabled && width ? { width, maxWidth: "none", flexShrink: 0 } : {}),
  };
  return {
    enabled,
    setEnabled: toggle,
    scale: enabled ? scale : 1,
    setScale,
    style,
    surfaceRef,
    gestureProps: { "data-note-zoom": enabled ? "enabled" : "disabled" },
  };
}
