/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { revealMenuItem } from "@/lib/menu-navigation";
import { createContext, useContext, useLayoutEffect, useEffect, useRef, useState } from "react";
import type { Task, BlockType } from "@/types/board";
import { BLOCK_LABELS } from "@/lib/blocks";
export const NoteLinksContext = createContext<Task[]>([]);
export function NoteTextField({
  value,
  onChange,
  onCommand,
}: {
  value: string;
  onChange: (s: string) => void;
  onCommand?: (type: BlockType, remaining: string) => void;
}) {
  const notes = useContext(NoteLinksContext),
    ref = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [match, setMatch] = useState<{
      kind: "note" | "command";
      start: number;
      end: number;
      q: string;
    } | null>(null),
    [active, setActive] = useState(0);
  const options =
    match?.kind === "command"
      ? BLOCK_LABELS.filter((b) =>
          (b.label + " " + b.hint).toLowerCase().includes(match.q.toLowerCase()),
        ).map((b) => ({ id: b.type, label: b.label }))
      : notes
          .filter((t) => !t.deleted && t.title.toLowerCase().includes(match?.q.toLowerCase() ?? ""))
          .slice(0, 8)
          .map((t) => ({ id: t.id, label: t.title }));
  useEffect(() => {
    if (match)
      revealMenuItem(
        menuRef.current,
        menuRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[active],
      );
  }, [active, match?.kind]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) {
      el.style.height = "0px";
      el.style.height = Math.min(900, Math.max(42, el.scrollHeight + 3)) + "px";
    }
  }, [value]);
  useEffect(() => {
    if (value === "/" && onCommand) {
      setMatch({ kind: "command", start: 0, end: 1, q: "" });
      ref.current?.setSelectionRange(1, 1);
    }
  }, []);
  const pick = (id: string, label: string) => {
    if (!match) return;
    const rest = value.slice(0, match.start) + value.slice(match.end);
    if (match.kind === "command") {
      setMatch(null);
      onCommand?.(id as BlockType, rest);
      return;
    }
    const insert = `[${label.replace(/[\[\]\\]/g, "")}](#note=${encodeURIComponent(id)}) `;
    onChange(value.slice(0, match.start) + insert + value.slice(match.end));
    setMatch(null);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(match.start + insert.length, match.start + insert.length);
    });
  };
  return (
    <div className="note-text-field">
      <textarea
        ref={ref}
        value={value}
        rows={1}
        placeholder="Write something, / for commands, @ to mention…"
        className="field resize-y whitespace-pre-wrap text-sm leading-relaxed"
        onBlur={() => setTimeout(() => setMatch(null), 160)}
        onChange={(e) => {
          const text = e.target.value,
            end = e.target.selectionStart;
          onChange(text);
          const before = text.slice(0, end),
            slash = onCommand ? /(?:^|\n)\s*\/([^\/\n]{0,40})$/.exec(before) : null,
            mention = /(?:^|\s)@([^@\n]{0,70})$/.exec(before);
          if (slash)
            setMatch({ kind: "command", start: end - slash[1]!.length - 1, end, q: slash[1]! });
          else if (mention)
            setMatch({ kind: "note", start: end - mention[1]!.length - 1, end, q: mention[1]! });
          else setMatch(null);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (!match) return;
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setMatch(null);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            setActive(
              (i) =>
                (i + (e.key === "ArrowDown" ? 1 : -1) + Math.max(1, options.length)) %
                Math.max(1, options.length),
            );
          } else if ((e.key === "Enter" || e.key === "Tab") && options[active]) {
            e.preventDefault();
            e.stopPropagation();
            const o = options[active]!;
            pick(o.id, o.label);
          }
        }}
      />
      {match && (
        <div
          ref={menuRef}
          className="note-mention-menu inline-command-menu"
          role="listbox"
          aria-label={match.kind === "command" ? "Slash commands" : "Mention a note"}
        >
          {options.length ? (
            options.map((o, i) => (
              <button
                key={o.id}
                role="option"
                aria-selected={active === i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o.id, o.label)}
              >
                {o.label}
              </button>
            ))
          ) : (
            <p>No matches. Keep typing, or Esc to keep your text.</p>
          )}
          <small>↑ ↓ choose · Enter insert · Esc keeps literal text</small>
        </div>
      )}
    </div>
  );
}
