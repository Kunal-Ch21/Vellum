import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { COLOR_PRESETS, clampColor, hexToHsv, hsvToHex, normalizeHex, type HSV } from "@/lib/color";
import { isDemo } from "@/lib/demo-board";

interface Props {
  value: string;
  onChange: (color: string) => void;
  label: string;
  className?: string;
  disabled?: boolean;
}
export function ColorPicker({ value, onChange, label, className = "", disabled }: Props) {
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    [hsv, setHsv] = useState<HSV>(() => hexToHsv(value));
  const [hex, setHex] = useState(value),
    [recent, setRecent] = useState<string[]>([]);
  const storageKey = (isDemo() ? "vellum-demo:" : "vellum:") + "recent-colors";
  const normalized = normalizeHex(value) ?? "#5b8def",
    draft = hsvToHex(hsv),
    valid = normalizeHex(hex);
  const close = () => {
    const hadFocus = popup.current?.contains(document.activeElement);
    setOpen(false);
    if (hadFocus) trigger.current?.focus({ preventScroll: true });
  };
  const { style, ready } = useAnchoredMenu(open, trigger, popup, close, 304, 600, "right", true);
  useEffect(() => {
    if (!open || !ready) return;
    popup.current?.querySelector<HTMLElement>("[data-color-plane]")?.focus({ preventScroll: true });
  }, [open, ready]);
  const pick = (color: string) => {
    const next = hexToHsv(color);
    setHsv((old) => ({ ...next, h: next.s === 0 ? old.h : next.h }));
    setHex(normalizeHex(color) ?? normalized);
  };
  const adjust = (next: HSV) => {
    setHsv(next);
    setHex(hsvToHex(next));
  };
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    adjust({
      ...hsv,
      s: clampColor(((e.clientX - r.left) / Math.max(1, r.width)) * 100),
      v: clampColor(100 - ((e.clientY - r.top) / Math.max(1, r.height)) * 100),
    });
  };
  const apply = () => {
    if (!valid) return;
    const colors = [valid, ...recent.filter((c) => c !== valid)].slice(0, 8);
    try {
      localStorage.setItem(storageKey, JSON.stringify(colors));
    } catch {
      /* Optional preference storage. */
    }
    onChange(valid);
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <button
        id={id}
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-label={label}
        title={`${label}: ${normalized}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id + "-menu" : undefined}
        className={`vellum-color-trigger ${className}`}
        onClick={() => {
          if (open) {
            close();
            return;
          }
          pick(normalized);
          try {
            const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
            setRecent(
              Array.isArray(saved)
                ? [
                    ...new Set(
                      saved
                        .filter((c): c is string => typeof c === "string")
                        .map(normalizeHex)
                        .filter((c): c is string => !!c),
                    ),
                  ].slice(0, 8)
                : [],
            );
          } catch {
            setRecent([]);
          }
          setOpen(true);
        }}
      >
        <span
          className="vellum-color-swatch"
          style={{ backgroundColor: normalized }}
          aria-hidden="true"
        />
      </button>
      {open &&
        createPortal(
          <div
            id={id + "-menu"}
            ref={popup}
            role="dialog"
            aria-label={`${label} picker`}
            data-menu-anchor={id}
            className="vellum-color-menu"
            style={{ ...style, overflowY: "hidden" }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                close();
              }
              if (e.key === "Tab") {
                const controls = [
                  ...popup.current!.querySelectorAll<HTMLElement>(
                    'button:not(:disabled),input:not(:disabled),[tabindex="0"]',
                  ),
                ];
                const first = controls[0],
                  last = controls.at(-1);
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last?.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <header>
              <strong>{label}</strong>
              <button type="button" aria-label="Close color picker" onClick={close}>
                <X size={17} />
              </button>
            </header>
            <div className="vellum-color-body">
              <div
                className="vellum-color-plane"
                data-color-plane
                role="slider"
                tabIndex={0}
                aria-label="Saturation and brightness"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(hsv.s)}
                aria-valuetext={`Saturation ${Math.round(hsv.s)} percent, brightness ${Math.round(hsv.v)} percent. Left and right change saturation; up and down change brightness.`}
                style={{ backgroundColor: hsvToHex({ h: hsv.h, s: 100, v: 100 }) }}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.preventDefault();
                  e.currentTarget.focus();
                  e.currentTarget.setPointerCapture?.(e.pointerId);
                  point(e);
                }}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture?.(e.pointerId)) point(e);
                }}
                onKeyDown={(e) => {
                  if (
                    !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(
                      e.key,
                    )
                  )
                    return;
                  e.preventDefault();
                  const d = e.shiftKey ? 10 : 1;
                  adjust({
                    ...hsv,
                    s: clampColor(
                      e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? 100
                          : hsv.s + (e.key === "ArrowRight" ? d : e.key === "ArrowLeft" ? -d : 0),
                    ),
                    v: clampColor(
                      hsv.v + (e.key === "ArrowUp" ? d : e.key === "ArrowDown" ? -d : 0),
                    ),
                  });
                }}
              >
                <span style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%` }} />
              </div>
              <label className="vellum-color-hue">
                <span>Hue</span>
                <input
                  type="range"
                  min={0}
                  max={359}
                  step={1}
                  aria-label="Hue"
                  value={Math.round(hsv.h)}
                  onChange={(e) => adjust({ ...hsv, h: Number(e.target.value) })}
                />
              </label>
              <div className="vellum-color-hex">
                <div className="vellum-color-comparison" aria-label="Original and selected colors">
                  <span title="Original color" style={{ backgroundColor: normalized }} />
                  <span title="Selected color" style={{ backgroundColor: draft }} />
                </div>
                <label>
                  <span>Hex color</span>
                  <input
                    aria-label="Hex color"
                    value={hex}
                    spellCheck={false}
                    maxLength={7}
                    aria-invalid={!valid}
                    onChange={(e) => {
                      setHex(e.target.value);
                      const color = normalizeHex(e.target.value);
                      if (color) {
                        const next = hexToHsv(color);
                        setHsv((old) => ({ ...next, h: next.s ? next.h : old.h }));
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        apply();
                      }
                    }}
                  />
                </label>
              </div>
              {!valid && (
                <p role="status" className="vellum-color-error">
                  Use a hex color such as #3b82f6 or #fff.
                </p>
              )}
              <div className="vellum-color-presets" aria-label="Color presets">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Choose ${color}`}
                    aria-pressed={draft === color}
                    style={{ backgroundColor: color }}
                    onClick={() => pick(color)}
                  >
                    {draft === color && <Check size={15} />}
                  </button>
                ))}
              </div>
              {recent.length > 0 && (
                <>
                  <span className="vellum-color-caption">Recently used</span>
                  <div className="vellum-color-presets" aria-label="Recent colors">
                    {recent.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Recent ${color}`}
                        style={{ backgroundColor: color }}
                        onClick={() => pick(color)}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
            <footer>
              <button type="button" className="btn-ghost" onClick={close}>
                Cancel
              </button>
              <button type="button" className="btn-primary" disabled={!valid} onClick={apply}>
                Apply color
              </button>
            </footer>
          </div>,
          document.body,
        )}
    </>
  );
}
