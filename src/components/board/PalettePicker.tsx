/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createPortal } from "react-dom";
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { revealMenuItem } from "@/lib/menu-navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PALETTES, paletteFor } from "@/lib/palettes";
import { ChevronDown, Check } from "lucide-react";
export function PalettePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const { style, ready } = useAnchoredMenu(open, trigger, popup, () => setOpen(false), 360, 380);
  useLayoutEffect(() => {
    if (open && ready) {
      const item =
        popup.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')[
          Math.max(
            0,
            PALETTES.findIndex((p) => p.id === value),
          )
        ];
      item?.focus({ preventScroll: true });
      revealMenuItem(popup.current, item);
    }
  }, [open, ready, value]);
  return (
    <div ref={ref} className="palette-picker">
      <label className="text-sm font-bold">Color theme</label>
      <button
        ref={trigger}
        className="field flex w-full items-center justify-between"
        aria-label="Color theme"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        {paletteFor(value).name}
        <ChevronDown size={16} />
      </button>
      {open &&
        createPortal(
          <div
            ref={popup}
            style={{ ...style, zIndex: 125 }}
            role="listbox"
            aria-label="Color themes"
            className="palette-grid"
            onKeyDown={(e) => {
              e.stopPropagation();
              const buttons = [
                ...popup.current!.querySelectorAll<HTMLButtonElement>('[role="option"]'),
              ];
              let i = buttons.indexOf(document.activeElement as HTMLButtonElement);
              const delta: Record<string, number> = {
                ArrowRight: 1,
                ArrowLeft: -1,
                ArrowDown: 4,
                ArrowUp: -4,
              };
              if (e.key in delta) {
                e.preventDefault();
                i = Math.max(0, Math.min(15, i + delta[e.key]!));
                buttons[i]?.focus({ preventScroll: true });
                revealMenuItem(popup.current, buttons[i]);
              }
              if (e.key === "Home" || e.key === "End") {
                e.preventDefault();
                const item = buttons[e.key === "Home" ? 0 : 15];
                item?.focus({ preventScroll: true });
                revealMenuItem(popup.current, item);
              }
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setOpen(false);
                trigger.current?.focus();
              }
              if (e.key === "Tab") setOpen(false);
            }}
          >
            {PALETTES.map((p) => (
              <button
                type="button"
                role="option"
                aria-label={p.name}
                aria-selected={value === p.id}
                key={p.id}
                onClick={() => {
                  onChange(p.id);
                  setOpen(false);
                  trigger.current?.focus();
                }}
              >
                <span>{p.name}</span>
                <i
                  style={{
                    background: `conic-gradient(hsl(${p.hue} ${50 * (p.chroma ?? 1)}% 70%) 0 90deg,hsl(${p.hue} ${50 * (p.chroma ?? 1)}% 36%) 90deg 180deg,hsl(${p.hue} ${20 * (p.chroma ?? 1)}% 12%) 180deg 270deg,hsl(${p.hue} ${25 * (p.chroma ?? 1)}% 94%) 270deg)`,
                  }}
                >
                  {value === p.id && <Check size={17} />}
                </i>
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
