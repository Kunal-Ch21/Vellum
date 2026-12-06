import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
}

interface DropdownProps {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
  /** Small variant used inside tables and toolbars. */
  compact?: boolean;
}

/**
 * A dropdown that renders its menu in a portal, so it is never clipped by a
 * modal, a scroll container or a table's overflow.
 */
export const Dropdown = ({
  value,
  options,
  onChange,
  placeholder = "Choose…",
  label,
  disabled,
  className = "",
  compact = false,
}: DropdownProps) => {
  const [open, setOpen] = useState(false);
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  const place = () => {
    const el = btn.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const height = Math.min(280, options.length * 40 + 12);
    const top = below < height + 12 && r.top > height ? r.top - height - 6 : r.bottom + 6;
    setRect({ top, left: r.left, width: r.width });
  };

  useLayoutEffect(() => {
    if (open) place();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (btn.current?.contains(e.target as Node) || menu.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const reposition = () => place();
    window.addEventListener("mousedown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-md border border-input bg-elevated text-left text-foreground transition-colors hover:border-ring disabled:opacity-50 ${
          compact ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"
        } ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {current ? (
            current.label
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </span>
        <ChevronDown size={compact ? 13 : 15} className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && rect && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menu}
              role="listbox"
              style={{ top: rect.top, left: rect.left, minWidth: rect.width }}
              className="fixed z-[120] max-h-72 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float animate-slide-down"
            >
              {options.length ? (
                options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="option"
                    aria-selected={o.value === value}
                    onClick={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm ${
                      o.value === value
                        ? "bg-primary-soft text-primary"
                        : "hover:bg-accent hover:text-accent-foreground"
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{o.label}</span>
                      {o.hint ? (
                        <span className="block truncate text-xs text-muted-foreground">{o.hint}</span>
                      ) : null}
                    </span>
                    {o.value === value ? <Check size={14} className="shrink-0" /> : null}
                  </button>
                ))
              ) : (
                <p className="px-3 py-3 text-xs text-muted-foreground">Nothing to choose yet.</p>
              )}
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
