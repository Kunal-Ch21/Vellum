import { useEffect, useRef, type RefObject } from "react";
/** One-finger hold on empty canvas/edge. Motion, another finger or cancellation yields to pan/zoom. */
export function useCanvasHoldMenu(
  root: RefObject<HTMLElement | null>,
  open: (target: Element, x: number, y: number) => void,
  enabled = true,
) {
  const callback = useRef(open);
  callback.current = open;
  useEffect(() => {
    const el = root.current;
    if (!el || !enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined,
      point: { id: number; x: number; y: number; target: Element } | null = null,
      suppressUntil = 0;
    const cancel = () => {
      clearTimeout(timer);
      point = null;
    };
    const start = (e: TouchEvent) => {
      cancel();
      if (e.touches.length !== 1 || !(e.target instanceof Element)) return;
      if (
        e.target.closest(
          ".react-flow__node,button,input,textarea,[role=menu],.react-flow__handle,.react-flow__controls",
        )
      )
        return;
      const t = e.touches[0]!;
      point = { id: t.identifier, x: t.clientX, y: t.clientY, target: e.target };
      timer = setTimeout(() => {
        if (!point) return;
        const p = point;
        suppressUntil = Date.now() + 850;
        cancel();
        window.dispatchEvent(new Event("vellum:cancel-drag"));
        callback.current(p.target, p.x, p.y);
      }, 550);
    };
    const move = (e: TouchEvent) => {
      if (!point) return;
      const t = Array.from(e.touches).find((t) => t.identifier === point!.id);
      if (e.touches.length !== 1 || !t || Math.hypot(t.clientX - point.x, t.clientY - point.y) > 10)
        cancel();
    };
    const stop = (e: Event) => {
      if (Date.now() < suppressUntil) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const end = (e: TouchEvent) => {
      cancel();
      stop(e);
    };
    el.addEventListener("touchstart", start, { capture: true, passive: true });
    el.addEventListener("touchmove", move, { capture: true, passive: true });
    el.addEventListener("touchend", end, { capture: true, passive: false });
    el.addEventListener("touchcancel", cancel, true);
    el.addEventListener("click", stop, true);
    el.addEventListener("contextmenu", stop, true);
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      el.removeEventListener("touchstart", start, true);
      el.removeEventListener("touchmove", move, true);
      el.removeEventListener("touchend", end, true);
      el.removeEventListener("touchcancel", cancel, true);
      el.removeEventListener("click", stop, true);
      el.removeEventListener("contextmenu", stop, true);
      window.removeEventListener("blur", cancel);
    };
  }, [root, enabled]);
}
