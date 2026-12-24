/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef, type RefObject } from "react";
import { hasNativeUI } from "@/lib/native-ui";

/** Two-finger TAP, not pinch/scroll. Open only once both fingers are lifted. */
export function useTwoFingerMenu(
  root: RefObject<HTMLElement | null>,
  open: (target: Element, x: number, y: number) => void,
  enabled = true,
) {
  const callback = useRef(open);
  callback.current = open;
  useEffect(() => {
    const el = root.current;
    if (!el || !enabled || !hasNativeUI()) return;
    let firstAt = 0,
      lastTouch = 0,
      suppressUntil = 0;
    let firstTarget: Element | null = null;
    let activeTarget: Element | null = null;
    let activeTouches: Touch[] = [];
    let gesture: {
      points: Map<number, { x: number; y: number }>;
      target: Element;
      x: number;
      y: number;
      at: number;
    } | null = null;
    let internalCancel = false;
    const cancel = () => {
      gesture = null;
      firstTarget = null;
    };
    const stopDrag = () => window.dispatchEvent(new Event("vellum:cancel-drag"));
    const start = (event: TouchEvent) => {
      lastTouch = Date.now();
      activeTouches = Array.from(event.touches);
      if (event.touches.length === 1) {
        firstAt = lastTouch;
        firstTarget = event.target instanceof Element ? event.target : null;
        activeTarget = firstTarget;
        gesture = null;
      }
      if (event.touches.length !== 2 || !firstTarget || lastTouch - firstAt > 250) {
        if (event.touches.length > 2) cancel();
        return;
      }
      stopDrag();
      const touches = Array.from(event.touches),
        a = touches[0]!,
        b = touches[1]!;
      gesture = {
        points: new Map(touches.map((t) => [t.identifier, { x: t.clientX, y: t.clientY }])),
        target: firstTarget,
        x: (a.clientX + b.clientX) / 2,
        y: (a.clientY + b.clientY) / 2,
        at: firstAt,
      };
    };
    const move = (event: TouchEvent) => {
      activeTouches = Array.from(event.touches);
      if (!gesture) return;
      for (const touch of Array.from(event.touches)) {
        const point = gesture.points.get(touch.identifier);
        if (!point || Math.hypot(point.x - touch.clientX, point.y - touch.clientY) > 12) {
          cancel();
          break;
        }
      }
    };
    const end = (event: TouchEvent) => {
      activeTouches = Array.from(event.touches);
      if (!activeTouches.length) activeTarget = null;
      lastTouch = Date.now();
      const pending = gesture;
      if (!pending) return;
      if (lastTouch - pending.at > 500) {
        cancel();
        return;
      }
      for (const touch of Array.from(event.changedTouches)) {
        const point = pending.points.get(touch.identifier);
        if (!point || Math.hypot(point.x - touch.clientX, point.y - touch.clientY) > 12) {
          cancel();
          return;
        }
      }
      // A stationary two-finger gesture must not turn into a single-finger click or drag end.
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      if (event.touches.length) return;
      cancel();
      suppressUntil = lastTouch + 500;
      stopDrag();
      // Release d3/ReactFlow touch-drag state before adding an overlay over its target.
      internalCancel = true;
      pending.target.dispatchEvent(
        new TouchEvent("touchcancel", {
          bubbles: true,
          touches: [],
          changedTouches: Array.from(event.changedTouches),
        }),
      );
      internalCancel = false;
      callback.current(pending.target, pending.x, pending.y);
    };
    const cancelled = () => {
      if (!internalCancel) {
        activeTarget = null;
        activeTouches = [];
        cancel();
        stopDrag();
      }
    };
    const context = (event: MouseEvent) => {
      if (activeTouches.length || Date.now() - lastTouch < 1600) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const click = (event: MouseEvent) => {
      if (Date.now() < suppressUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const blur = () => {
      if (activeTarget && activeTouches.length) {
        internalCancel = true;
        activeTarget.dispatchEvent(
          new TouchEvent("touchcancel", {
            bubbles: true,
            touches: [],
            changedTouches: activeTouches,
          }),
        );
        internalCancel = false;
      }
      activeTarget = null;
      activeTouches = [];
      cancel();
      stopDrag();
    };
    const hidden = () => {
      if (document.hidden) blur();
    };
    el.addEventListener("touchstart", start, { capture: true, passive: true });
    el.addEventListener("touchmove", move, { capture: true, passive: true });
    el.addEventListener("touchend", end, { capture: true, passive: false });
    el.addEventListener("touchcancel", cancelled, true);
    el.addEventListener("contextmenu", context, true);
    el.addEventListener("click", click, true);
    el.addEventListener("dblclick", click, true);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      el.removeEventListener("touchstart", start, true);
      el.removeEventListener("touchmove", move, true);
      el.removeEventListener("touchend", end, true);
      el.removeEventListener("touchcancel", cancelled, true);
      el.removeEventListener("contextmenu", context, true);
      el.removeEventListener("click", click, true);
      el.removeEventListener("dblclick", click, true);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", hidden);
      cancel();
    };
  }, [root, enabled]);
}
