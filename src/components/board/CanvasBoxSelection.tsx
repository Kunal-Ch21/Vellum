/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef, useState, type RefObject } from "react";

export function CanvasBoxSelection({
  host,
  onSelect,
  onCancel,
}: {
  host: RefObject<HTMLDivElement | null>;
  onSelect: (ids: string[]) => void;
  onCancel: () => void;
}) {
  const active = useRef<{ id: number; x: number; y: number; toX: number; toY: number } | null>(
    null,
  );
  const [rect, setRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const cancel = () => {
    const a = active.current;
    active.current = null;
    setRect(null);
    if (a && layer.current?.hasPointerCapture(a.id)) layer.current.releasePointerCapture(a.id);
  };
  useEffect(() => {
    const element = layer.current;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        clear();
      }
    };
    const clear = () => {
      cancel();
      onCancel();
    };
    const hidden = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("keydown", key, true);
    window.addEventListener("blur", clear);
    window.addEventListener("vellum:cancel-drag", clear);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", clear);
      window.removeEventListener("vellum:cancel-drag", clear);
      document.removeEventListener("visibilitychange", hidden);
      const a = active.current;
      if (a && element?.hasPointerCapture(a.id)) element.releasePointerCapture(a.id);
    };
  }, [onCancel]);
  return (
    <div
      ref={layer}
      className="canvas-box-selection"
      aria-label="Drag to select notes"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (active.current) {
          cancel();
          onCancel();
          return;
        }
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        active.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          toX: e.clientX,
          toY: e.clientY,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const a = active.current;
        if (!a || a.id !== e.pointerId) return;
        a.toX = e.clientX;
        a.toY = e.clientY;
        const box = host.current?.getBoundingClientRect();
        if (!box) return;
        setRect({
          left: Math.min(a.x, a.toX) - box.left,
          top: Math.min(a.y, a.toY) - box.top,
          width: Math.abs(a.x - a.toX),
          height: Math.abs(a.y - a.toY),
        });
      }}
      onPointerUp={(e) => {
        const a = active.current;
        if (!a || a.id !== e.pointerId) return;
        e.preventDefault();
        e.stopPropagation();
        const x1 = Math.min(a.x, e.clientX),
          y1 = Math.min(a.y, e.clientY),
          x2 = Math.max(a.x, e.clientX),
          y2 = Math.max(a.y, e.clientY);
        const ids = [
          ...(host.current?.querySelectorAll<HTMLElement>(".react-flow__node[data-id]") ?? []),
        ]
          .filter((node) => {
            const r = (
              node.querySelector<HTMLElement>(".canvas-node") ?? node
            ).getBoundingClientRect();
            return r.right > x1 && r.left < x2 && r.bottom > y1 && r.top < y2;
          })
          .map((node) => node.dataset["id"]!);
        const moved = Math.hypot(e.clientX - a.x, e.clientY - a.y) >= 8;
        cancel();
        if (moved) onSelect(ids);
      }}
      onPointerCancel={() => {
        cancel();
        onCancel();
      }}
      onLostPointerCapture={() => {
        if (active.current) {
          cancel();
          onCancel();
        }
      }}
    >
      <p>Drag around notes to select. Switch to Pan to move or zoom.</p>
      {rect && <div className="canvas-box-rect" style={rect} />}
    </div>
  );
}
