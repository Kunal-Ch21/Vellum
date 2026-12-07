/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useRef } from "react";
export function PaneResizeHandle({
  kind,
  value,
  other,
  onCommit,
}: {
  kind: "folders" | "notes";
  value: number;
  other: number;
  onCommit: (n: number) => void;
}) {
  const drag = useRef<{ x: number; start: number; next: number } | null>(null);
  const property = kind === "folders" ? "--folder-width" : "--notes-width";
  const limits = () => ({
    min: kind === "folders" ? 170 : 240,
    max: Math.max(
      kind === "folders" ? 170 : 240,
      Math.min(kind === "folders" ? 420 : 620, innerWidth - other - 360),
    ),
  });
  const clamp = (n: number) => Math.max(limits().min, Math.min(limits().max, n));
  useEffect(() => () => document.documentElement.classList.remove("pane-resizing"), []);
  return (
    <div
      role="separator"
      aria-label={`Resize ${kind} pane`}
      aria-orientation="vertical"
      aria-valuemin={limits().min}
      aria-valuemax={limits().max}
      aria-valuenow={value}
      tabIndex={0}
      className="pane-resize-handle"
      title="Drag to resize · double-click to reset · arrow keys to adjust"
      onDoubleClick={() => onCommit(kind === "folders" ? 220 : 310)}
      onKeyDown={(e) => {
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          onCommit(
            e.key === "Home"
              ? limits().min
              : e.key === "End"
                ? limits().max
                : clamp(value + (e.key === "ArrowRight" ? 10 : -10)),
          );
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        drag.current = { x: e.clientX, start: value, next: value };
        e.currentTarget.setPointerCapture(e.pointerId);
        document.documentElement.classList.add("pane-resizing");
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const next = clamp(drag.current.start + e.clientX - drag.current.x);
        drag.current.next = next;
        e.currentTarget.closest<HTMLElement>(".notebook")?.style.setProperty(property, next + "px");
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        const next = drag.current.next;
        drag.current = null;
        document.documentElement.classList.remove("pane-resizing");
        onCommit(next);
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={(e) => {
        drag.current = null;
        document.documentElement.classList.remove("pane-resizing");
        e.currentTarget
          .closest<HTMLElement>(".notebook")
          ?.style.setProperty(property, value + "px");
      }}
    />
  );
}
