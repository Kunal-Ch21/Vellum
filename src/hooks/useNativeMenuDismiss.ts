/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useLayoutEffect, useRef, type RefObject } from "react";
import { menuContains } from "@/lib/menu-scope";
import { hasNativeUI } from "@/lib/native-ui";

/** Capture-phase dismissal also survives stopPropagation and an interrupted pointer capture. */
export function useNativeMenuDismiss(
  open: boolean,
  roots: RefObject<HTMLElement | null>[],
  close: () => void,
  announce = true,
) {
  const current = useRef({ roots, close });
  current.current = { roots, close };
  const token = useRef(Symbol("native-menu"));
  useLayoutEffect(() => {
    if (!open || !hasNativeUI()) return;
    const contains = (target: EventTarget | null) =>
      target instanceof Node && current.current.roots.some((r) => menuContains(r.current, target));
    const outside = (event: Event) => {
      if (!contains(event.target)) current.current.close();
    };
    const release = (event: PointerEvent) => {
      // Windows opens context menus before the secondary button is released.
      if (event.button !== 0) return;
      const hit = document.elementFromPoint?.(event.clientX, event.clientY);
      if (hit && !contains(hit)) current.current.close();
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // A nested popup owns Escape before its ancestor menu.
        if (
          contains(event.target) &&
          !current.current.roots.some(
            (r) => event.target instanceof Node && r.current?.contains(event.target),
          )
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        current.current.close();
      }
    };
    const blur = () => current.current.close();
    const hidden = () => {
      if (document.hidden) blur();
    };
    const other = (event: Event) => {
      if ((event as CustomEvent).detail !== token.current) blur();
    };
    if (announce)
      window.dispatchEvent(new CustomEvent("vellum:menu-open", { detail: token.current }));
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("touchstart", outside, { capture: true, passive: true });
    document.addEventListener("click", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("pointerup", release, true);
    document.addEventListener("keydown", key, true);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("blur", blur);
    window.addEventListener("vellum:menu-open", other);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("touchstart", outside, true);
      document.removeEventListener("click", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("pointerup", release, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("blur", blur);
      window.removeEventListener("vellum:menu-open", other);
    };
  }, [open, announce]);
}
