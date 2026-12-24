/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { menuContains } from "@/lib/menu-scope";
import { useNativeMenuDismiss } from "./useNativeMenuDismiss";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
interface Position {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}
/** A body-portaled, viewport-bounded menu that follows its anchor until it scrolls out of view. */
export function useAnchoredMenu(
  open: boolean,
  anchor: RefObject<HTMLElement | null>,
  popup: RefObject<HTMLElement | null>,
  close: () => void,
  width?: number,
  height = 288,
  align: "left" | "right" = "left",
  nested = false,
) {
  useNativeMenuDismiss(open, [anchor, popup], close, !nested);
  const [position, setPosition] = useState<Position | null>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const place = () => {
      const el = anchor.current;
      if (!el || !el.isConnected) {
        closeRef.current();
        return;
      }
      const vv = window.visualViewport;
      const navigationInset = el.closest('[role="dialog"]')
        ? 0
        : (document.querySelector<HTMLElement>(".android-workspace-nav")?.getBoundingClientRect()
            .height ?? 0);
      const left = vv?.offsetLeft ?? 0,
        top = vv?.offsetTop ?? 0,
        right = left + (vv?.width ?? innerWidth),
        bottom = top + (vv?.height ?? innerHeight) - navigationInset;
      const r = el.getBoundingClientRect();
      let clipTop = top,
        clipBottom = bottom,
        clipLeft = left,
        clipRight = right;
      for (
        let parent = el.parentElement;
        parent && parent !== document.body;
        parent = parent.parentElement
      ) {
        const style = getComputedStyle(parent),
          box = parent.getBoundingClientRect();
        if (/auto|scroll|hidden|clip/.test(style.overflowY)) {
          clipTop = Math.max(clipTop, box.top);
          clipBottom = Math.min(clipBottom, box.bottom);
        }
        if (/auto|scroll|hidden|clip/.test(style.overflowX)) {
          clipLeft = Math.max(clipLeft, box.left);
          clipRight = Math.min(clipRight, box.right);
        }
      }
      if (
        r.bottom <= clipTop ||
        r.top >= clipBottom ||
        r.right <= clipLeft ||
        r.left >= clipRight
      ) {
        closeRef.current();
        return;
      }
      const w = Math.min(width ?? Math.max(r.width, 180), right - left - 16);
      const desired = Math.min(height, popup.current?.scrollHeight || height);
      const below = bottom - r.bottom - 14,
        above = r.top - top - 14;
      const down = below >= desired || below >= above;
      // A nested editor may overlap its trigger rather than clip useful controls
      // into the tiny space above/below it (especially with a phone keyboard).
      const maxHeight = Math.max(
        0,
        Math.min(height, nested ? bottom - top - 16 : down ? below : above),
      );
      if (maxHeight < 36) {
        closeRef.current();
        return;
      }
      const actual = Math.min(desired, maxHeight);
      const next = {
        top: nested
          ? Math.max(
              top + 8,
              Math.min(down ? r.bottom + 6 : r.top - actual - 6, bottom - actual - 8),
            )
          : down
            ? r.bottom + 6
            : Math.max(top + 8, r.top - actual - 6),
        left: Math.max(left + 8, Math.min(align === "right" ? r.right - w : r.left, right - w - 8)),
        width: w,
        maxHeight,
      };
      setPosition((old) =>
        old &&
        Object.keys(next).every(
          (k) => Math.abs(old[k as keyof Position] - next[k as keyof Position]) < 0.5,
        )
          ? old
          : next,
      );
    };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && popup.current?.contains(event.target)) return;
      place();
    };
    const down = (event: PointerEvent) => {
      const t = event.target as Node;
      if (!menuContains(anchor.current, t) && !menuContains(popup.current, t)) closeRef.current();
    };
    place();
    const observer = new ResizeObserver(place);
    if (anchor.current) observer.observe(anchor.current);
    if (popup.current) observer.observe(popup.current);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", down, true);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", down, true);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open, anchor, popup, width, height, align, nested]);
  return {
    position,
    ready: !!position,
    style: {
      position: "fixed" as const,
      top: position?.top ?? 0,
      left: position?.left ?? 0,
      width: position?.width,
      maxHeight: position?.maxHeight ?? height,
      opacity: position ? 1 : 0,
      pointerEvents: position ? ("auto" as const) : ("none" as const),
      overflowY: "auto" as const,
      overscrollBehavior: "contain" as const,
    },
  };
}
