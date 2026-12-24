/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { revealMenuItem } from "@/lib/menu-navigation";
import { useId, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Plus } from "lucide-react";

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
  badgeClassName?: string;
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
  /** Optional command above the list (for example, editing table choices). */
  action?: { label: string; onClick: () => void };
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
  action,
}: DropdownProps) => {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value);

  const { style } = useAnchoredMenu(open, btn, menu, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof Node &&
        !btn.current?.contains(e.target) &&
        !menu.current?.contains(e.target)
      )
        return;
      const first = action ? -1 : 0;
      if (["ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        setActive((i) =>
          e.key === "Home"
            ? first
            : e.key === "End"
              ? options.length - 1
              : Math.max(
                  first,
                  Math.min(
                    options.length - 1,
                    i +
                      (e.key === "PageDown"
                        ? 6
                        : e.key === "PageUp"
                          ? -6
                          : e.key === "ArrowDown"
                            ? 1
                            : -1),
                  ),
                ),
        );
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        btn.current?.focus({ preventScroll: true });
        if (active === -1 && action) action.onClick();
        else if (options[active]) onChange(options[active]!.value);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        btn.current?.focus();
      } else if (e.key === "Tab") setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, active, options, onChange, action]);

  useEffect(() => {
    if (open)
      revealMenuItem(
        menu.current,
        menu.current?.querySelectorAll<HTMLElement>("[data-dropdown-item]")[
          active + (action ? 1 : 0)
        ],
      );
  }, [open, active, style.opacity, action]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          setActive(
            Math.max(
              0,
              options.findIndex((o) => o.value === value),
            ),
          );
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            e.stopPropagation();
            setActive(
              Math.max(
                0,
                options.findIndex((o) => o.value === value),
              ),
            );
            setOpen(true);
          }
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-md border border-input bg-elevated text-left text-foreground transition-colors hover:border-ring disabled:opacity-50 ${
          compact ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"
        } ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {current ? (
            <span
              className={
                current.badgeClassName
                  ? `inline-flex rounded-md px-2 py-0.5 font-semibold ${current.badgeClassName}`
                  : undefined
              }
            >
              {current.label}
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </span>
        <ChevronDown
          size={compact ? 13 : 15}
          className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menu}
              style={style}
              className="z-[120] overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float"
            >
              {action ? (
                <button
                  type="button"
                  data-dropdown-item
                  tabIndex={-1}
                  onPointerMove={() => setActive(-1)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    btn.current?.focus({ preventScroll: true });
                    action.onClick();
                  }}
                  className={`mb-1 flex w-full items-center gap-2 rounded-lg border-b border-border px-2.5 py-2.5 text-left text-sm font-semibold ${active === -1 ? "bg-primary-soft text-primary" : "text-primary hover:bg-accent"}`}
                >
                  <Plus size={15} />
                  {action.label}
                </button>
              ) : null}
              <div id={id} aria-label={label} role="listbox">
                {options.length ? (
                  options.map((o, i) => (
                    <button
                      key={o.value}
                      type="button"
                      role="option"
                      data-dropdown-item
                      id={`${id}-${i}`}
                      tabIndex={-1}
                      onFocus={() => setActive(i)}
                      aria-selected={o.value === value}
                      data-active={i === active || undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onPointerMove={() => setActive(i)}
                      onClick={() => {
                        onChange(o.value);
                        setOpen(false);
                        btn.current?.focus({ preventScroll: true });
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm ${
                        o.value === value || i === active
                          ? "bg-primary-soft text-primary"
                          : "hover:bg-accent hover:text-accent-foreground"
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span
                          className={`${o.badgeClassName ? `inline-flex rounded-md px-2 py-0.5 ${o.badgeClassName}` : "block"} truncate font-semibold`}
                        >
                          {o.label}
                        </span>
                        {o.hint ? (
                          <span className="block truncate text-xs text-muted-foreground">
                            {o.hint}
                          </span>
                        ) : null}
                      </span>
                      {o.value === value ? <Check size={14} className="shrink-0" /> : null}
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-3 text-xs text-muted-foreground">Nothing to choose yet.</p>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
