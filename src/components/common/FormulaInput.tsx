/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { revealMenuItem } from "@/lib/menu-navigation";
import { useMemo, useRef, useState, useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { FUNCTION_DOCS } from "@/lib/mathexpr";

const tokenAt = (value: string, caret: number) => {
  const m = /([A-Za-z_]+)$/.exec(value.slice(0, caret));
  return m ? { word: m[1]!, start: caret - m[1]!.length } : null;
};

export interface FormulaInputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "value"
> {
  value: string;
  onValue: (v: string) => void;
  /** Suggest functions even without a leading "=" (Function columns). */
  alwaysFormula?: boolean;
  /** Graph mode: only functions that work with x, inserted in lowercase. */
  graphMode?: boolean;
}

export const FormulaInput = ({
  value,
  onValue,
  alwaysFormula,
  graphMode,
  onKeyDown,
  onBlur,
  ...rest
}: FormulaInputProps) => {
  const ref = useRef<HTMLInputElement>(null),
    menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [hi, setHi] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [requested, setRequested] = useState(false);

  const isFormula = alwaysFormula || graphMode || value.startsWith("=");
  const tok =
    focused && (isFormula || requested)
      ? (tokenAt(value, caret) ?? (requested ? { word: "", start: caret } : null))
      : null;
  const matches = useMemo(() => {
    if (!tok) return [];
    const w = tok.word.toLowerCase();
    const seen = new Set<string>();
    const candidates = FUNCTION_DOCS.filter((f) => !graphMode || f.graph);
    const prefixMatches = candidates.filter((f) => f.name.toLowerCase().startsWith(w));
    return (requested && !prefixMatches.length ? candidates : prefixMatches)
      .filter((f) => {
        if (graphMode && !f.graph) return false;
        if (seen.has(f.name + f.sig)) return false;
        seen.add(f.name + f.sig);
        return true;
      })
      .map((f) => (graphMode ? { ...f, name: f.name.toLowerCase(), sig: f.sig.toLowerCase() } : f))
      .slice(0, 8);
  }, [tok?.word, graphMode, requested]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = !dismissed && matches.length > 0;

  const accept = (name: string) => {
    if (!tok) return;
    const prefix = !graphMode && !alwaysFormula && !value.startsWith("=") ? "=" : "";
    const next = prefix + value.slice(0, tok.start) + name + "(" + value.slice(caret);
    onValue(next);
    const pos = prefix.length + tok.start + name.length + 1;
    setRequested(false);
    requestAnimationFrame(() => {
      ref.current?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  };

  const { style, ready } = useAnchoredMenu(open, ref, menu, () => setDismissed(true), 288, 256);
  useEffect(() => {
    if (open && ready)
      revealMenuItem(
        menu.current,
        menu.current?.querySelectorAll<HTMLElement>('[role="option"]')[hi],
      );
  }, [open, ready, hi]);

  return (
    <>
      <input
        {...rest}
        ref={ref}
        data-formula-input={graphMode ? "graph" : "table"}
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${hi}` : undefined}
        value={value}
        onChange={(e) => {
          onValue(e.target.value);
          setCaret(e.target.selectionStart ?? e.target.value.length);
          setHi(0);
          setDismissed(false);
        }}
        onSelect={(e) => setCaret((e.target as HTMLInputElement).selectionStart ?? 0)}
        onFocus={(e) => {
          setFocused(true);
          setCaret(e.currentTarget.selectionStart ?? value.length);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          setRequested(false);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && (e.code === "Space" || e.key === " ")) {
            e.preventDefault();
            e.stopPropagation();
            setCaret(e.currentTarget.selectionStart ?? value.length);
            setHi(0);
            setDismissed(false);
            setRequested(true);
            return;
          }
          if (open) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              e.stopPropagation();
              const d = e.key === "ArrowDown" ? 1 : -1;
              setHi((h) => (h + d + matches.length) % matches.length);
              return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
              e.preventDefault();
              e.stopPropagation();
              accept(matches[hi]?.name ?? matches[0]!.name);
              return;
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setDismissed(true);
              return;
            }
          }
          onKeyDown?.(e);
        }}
      />
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menu}
              id={id}
              role="listbox"
              aria-label="Function suggestions"
              className="z-[130] overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float"
              style={style}
              onMouseDown={(e) => e.preventDefault()}
            >
              {matches.map((f, i) => (
                <button
                  key={f.name + f.sig}
                  role="option"
                  id={`${id}-${i}`}
                  aria-selected={hi === i}
                  tabIndex={-1}
                  onPointerMove={() => setHi(i)}
                  onClick={() => accept(f.name)}
                  className={`flex w-full flex-col items-start rounded-lg px-2 py-1.5 text-left ${
                    i === hi ? "bg-primary-soft text-primary" : ""
                  }`}
                >
                  <span className="font-mono text-xs font-bold">{f.sig}</span>
                  <span className="text-[0.7rem] text-muted-foreground">{f.desc}</span>
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
