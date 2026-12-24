/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useLayoutEffect, useRef, type RefObject } from "react";
/** FLIP animation changes only visual transforms, never saved item coordinates. */
export function useReorderMotion(root: RefObject<HTMLElement | null>, order: string) {
  const old = useRef(new Map<string, DOMRect>()),
    running = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    running.current.forEach((a) => a.cancel());
    running.current = [];
    const next = new Map<string, DOMRect>();
    root.current?.querySelectorAll<HTMLElement>(".nb-note,.nb-folder-row").forEach((el) => {
      const key = (el.dataset["dragKind"] ?? "") + el.dataset["dragId"],
        rect = el.getBoundingClientRect(),
        previous = old.current.get(key);
      next.set(key, rect);
      if (
        !previous ||
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        document.documentElement.dataset["reduceMotion"] === "true"
      )
        return;
      const x = previous.x - rect.x,
        y = previous.y - rect.y;
      if (Math.abs(x) + Math.abs(y) > 1 && Math.abs(y) < 1000)
        running.current.push(
          el.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: "translate(0,0)" }], {
            duration: 200,
            easing: "cubic-bezier(.2,.8,.2,1)",
          }),
        );
    });
    old.current = next;
  }, [order, root]);
  useLayoutEffect(() => () => running.current.forEach((a) => a.cancel()), []);
}
