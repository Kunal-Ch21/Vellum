/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef, useState, type DragEvent, type PointerEvent } from "react";
type Kind = "note" | "folder";
export interface ListDrag {
  kind: Kind;
  id: string;
  ids: string[];
  label: string;
}
export interface ListDrop {
  kind: Kind;
  id: string;
  after: boolean;
}
export function useNotebookDrag(onDrop: (drag: ListDrag, target: ListDrop) => void) {
  const drag = useRef<ListDrag | null>(null),
    destination = useRef<ListDrop | null>(null),
    point = useRef({ x: 0, y: 0 }),
    callback = useRef(onDrop);
  callback.current = onDrop;
  const [dragging, setDragging] = useState<ListDrag | null>(null),
    [target, setTarget] = useState<ListDrop | null>(null),
    [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const pointerCleanup = useRef<(() => void) | null>(null);
  const end = () => {
    pointerCleanup.current?.();
    pointerCleanup.current = null;
    drag.current = null;
    destination.current = null;
    setDragging(null);
    setTarget(null);
    setGhost(null);
    document.documentElement.classList.remove("notebook-dragging");
  };
  const mark = (node: HTMLElement, x: number, y: number) => {
    const kind = node.dataset["dragKind"] as Kind,
      id = node.dataset["dragId"];
    if (!id || !kind) return;
    const r = node.getBoundingClientRect();
    const next = { kind, id, after: y > r.top + r.height / 2 };
    destination.current = next;
    setTarget((old) =>
      old?.id === id && old.kind === kind && old.after === next.after ? old : next,
    );
    point.current = { x, y };
  };
  const start = (e: DragEvent, kind: Kind, id: string, ids: string[], label: string) => {
    const d = { kind, id, ids, label };
    drag.current = d;
    setDragging(d);
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
    document.documentElement.classList.add("notebook-dragging");
  };
  const over = (e: DragEvent) => {
    if (!drag.current) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "move";
    mark(e.currentTarget as HTMLElement, e.clientX, e.clientY);
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const d = drag.current;
    mark(e.currentTarget as HTMLElement, e.clientX, e.clientY);
    if (d && destination.current) callback.current(d, destination.current);
    end();
  };
  const beginPointer = (e: PointerEvent, kind: Kind, id: string, ids: string[], label: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget as HTMLElement,
      start = { x: e.clientX, y: e.clientY };
    el.setPointerCapture(e.pointerId);
    let started = false;
    pointerCleanup.current?.();
    const move = (event: globalThis.PointerEvent) => {
      if (!started && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) return;
      if (!started) {
        started = true;
        const d = { kind, id, ids, label };
        drag.current = d;
        setDragging(d);
        document.documentElement.classList.add("notebook-dragging");
      }
      point.current = { x: event.clientX, y: event.clientY };
      setGhost({ x: event.clientX + 14, y: event.clientY + 14 });
      const node = document
        .elementsFromPoint(event.clientX, event.clientY)
        .map((n) => n.closest<HTMLElement>("[data-drag-kind]"))
        .find((n) => n);
      if (node) mark(node, event.clientX, event.clientY);
      else {
        destination.current = null;
        setTarget(null);
      }
    };
    const finish = (event: globalThis.PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", finish);
      el.removeEventListener("pointercancel", cancel);
      if (event.type !== "pointercancel" && drag.current && destination.current)
        callback.current(drag.current, destination.current);
      end();
    };
    const cancel = (event: globalThis.PointerEvent) => finish(event);
    pointerCleanup.current = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", finish);
      el.removeEventListener("pointercancel", cancel);
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", finish);
    el.addEventListener("pointercancel", cancel);
  };
  useEffect(() => {
    if (!dragging) return;
    let frame: number;
    const tick = () => {
      const { x, y } = point.current;
      const scroller = document
        .elementsFromPoint(x, y)
        .map((el) => el.closest<HTMLElement>(".nb-note-list,.nb-folder-list"))
        .find((el) => el);
      if (scroller) {
        const r = scroller.getBoundingClientRect();
        if (y < r.top + 45) scroller.scrollTop -= Math.max(3, (r.top + 45 - y) / 4);
        else if (y > r.bottom - 45) scroller.scrollTop += Math.max(3, (y - r.bottom + 45) / 4);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [!!dragging]);
  useEffect(() => {
    const cancel = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
    };
    document.addEventListener("keydown", cancel);
    return () => {
      document.removeEventListener("keydown", cancel);
      pointerCleanup.current?.();
      document.documentElement.classList.remove("notebook-dragging");
    };
  }, []);
  return { drag, dragging, target, ghost, start, over, drop, end, beginPointer };
}
