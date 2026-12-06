import { createContext, useLayoutEffect, useEffect, useContext, useRef, useState } from "react";
import type { Task } from "@/types/board";
export const NoteLinksContext = createContext<Task[]>([]);
/** Stable id links survive a target note being renamed or moved. */
export function NoteTextField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const notes = useContext(NoteLinksContext),
    ref = useRef<HTMLTextAreaElement>(null);
  const [mention, setMention] = useState<{ start: number; end: number; q: string } | null>(null),
    [active, setActive] = useState(0);
  const options = mention
    ? notes
        .filter((t) => !t.deleted && t.title.toLowerCase().includes(mention.q.toLowerCase()))
        .slice(0, 8)
    : [];
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) {
      el.style.height = "0px";
      el.style.height = Math.min(900, Math.max(42, el.scrollHeight + 3)) + "px";
    }
  }, [value]);
  useEffect(() => {
    ref.current?.parentElement
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  const pick = (t: Task) => {
    if (!mention) return;
    const label = t.title.replace(/[\[\]\\]/g, "");
    const insert = `[${label}](#note=${encodeURIComponent(t.id)}) `;
    onChange(value.slice(0, mention.start) + insert + value.slice(mention.end));
    const cursor = mention.start + insert.length;
    setMention(null);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(cursor, cursor);
    });
  };
  return (
    <div className="note-text-field">
      <textarea
        ref={ref}
        value={value}
        rows={1}
        placeholder="Write something, / for commands, @ to mention a note…"
        className="field resize-y whitespace-pre-wrap text-sm leading-relaxed"
        onChange={(e) => {
          onChange(e.target.value);
          const end = e.target.selectionStart;
          const before = e.target.value.slice(0, end);
          const m = /(?:^|\s)@([^@\n]{0,70})$/.exec(before);
          setMention(m ? { start: end - m[1]!.length - 1, end, q: m[1]! } : null);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (!mention) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            setActive(
              (i) =>
                (i + (e.key === "ArrowDown" ? 1 : -1) + Math.max(1, options.length)) %
                Math.max(1, options.length),
            );
          } else if (e.key === "Enter" && options[active]) {
            e.preventDefault();
            e.stopPropagation();
            pick(options[active]!);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setMention(null);
          }
        }}
      />
      {mention && (
        <div className="note-mention-menu" role="listbox" aria-label="Mention a note">
          {options.length ? (
            options.map((t, i) => (
              <button
                type="button"
                role="option"
                aria-selected={active === i}
                key={t.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(t)}
              >
                ↗ {t.title}
              </button>
            ))
          ) : (
            <p>No matching notes. Continue typing to dismiss.</p>
          )}
        </div>
      )}
    </div>
  );
}
