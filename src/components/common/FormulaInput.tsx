import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FUNCTION_DOCS } from "@/lib/mathexpr";

const tokenAt = (value: string, caret: number) => {
  const m = /([A-Za-z_]+)$/.exec(value.slice(0, caret));
  return m ? { word: m[1]!, start: caret - m[1]!.length } : null;
};

export interface FormulaInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  value: string;
  onValue: (v: string) => void;
  /** Suggest functions even without a leading "=" (Function columns). */
  alwaysFormula?: boolean;
  /** Graph mode: only functions that work with x, inserted in lowercase. */
  graphMode?: boolean;
}

export const FormulaInput = ({ value, onValue, alwaysFormula, graphMode, onKeyDown, onBlur, ...rest }: FormulaInputProps) => {
  const ref = useRef<HTMLInputElement>(null);
  const [caret, setCaret] = useState(0);
  const [focused, setFocused] = useState(false);
  const [hi, setHi] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  const isFormula = alwaysFormula || graphMode || value.startsWith("=");
  const tok = focused && isFormula ? tokenAt(value, caret) : null;
  const matches = useMemo(() => {
    if (!tok) return [];
    const w = tok.word.toLowerCase();
    const seen = new Set<string>();
    return FUNCTION_DOCS.filter((f) => {
      if (graphMode && !f.graph) return false;
      if (!f.name.toLowerCase().startsWith(w) || seen.has(f.name + f.sig)) return false;
      seen.add(f.name + f.sig);
      return true;
    })
      .map((f) => (graphMode ? { ...f, name: f.name.toLowerCase(), sig: f.sig.toLowerCase() } : f))
      .slice(0, 8);
  }, [tok?.word, graphMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = !dismissed && matches.length > 0;

  const accept = (name: string) => {
    if (!tok) return;
    const next = value.slice(0, tok.start) + name + "(" + value.slice(caret);
    onValue(next);
    const pos = tok.start + name.length + 1;
    requestAnimationFrame(() => {
      ref.current?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  };

  const rect = open ? ref.current?.getBoundingClientRect() : undefined;

  return (
    <>
      <input
        {...rest}
        ref={ref}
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
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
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
      {open && rect && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed z-[70] max-h-64 w-72 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-float"
              style={{
                left: Math.min(rect.left, window.innerWidth - 296),
                top: rect.bottom + 260 > window.innerHeight ? rect.top - 264 : rect.bottom + 4,
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              {matches.map((f, i) => (
                <button
                  key={f.name + f.sig}
                  onMouseEnter={() => setHi(i)}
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
