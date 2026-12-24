/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp } from "@/lib/android-storage";
import { useNativeMenuDismiss } from "@/hooks/useNativeMenuDismiss";
import { revealMenuItem } from "@/lib/menu-navigation";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import type { Task, BlockType } from "@/types/board";
import { ASK_AI, BLOCK_LABELS } from "@/lib/blocks";
import { listKey } from "@/lib/list-keys";
export const NoteLinksContext = createContext<Task[]>([]);
export function NoteTextField({
  value,
  onChange,
  onCommand,
}: {
  value: string;
  onChange: (s: string) => void;
  onCommand?: (type: BlockType | "ask-ai", remaining: string) => void;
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
  const options = useMemo(() => {
    if (!match) return [];
    return match.kind === "command"
      ? [...BLOCK_LABELS, ASK_AI]
          .filter((b) => (b.label + " " + b.hint).toLowerCase().includes(match.q.toLowerCase()))
          .map((b) => ({ id: b.type, label: b.label }))
      : notes
          .filter((t) => !t.deleted && t.title.toLowerCase().includes(match.q.toLowerCase()))
          .slice(0, 8)
          .map((t) => ({ id: t.id, label: t.title }));
  }, [match, notes]);
  useEffect(() => {
    if (match)
      revealMenuItem(
        menuRef.current,
        menuRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[active],
      );
  }, [active, match]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el) {
      // Very large blocks scroll internally: don't relayout tens of thousands of
      // characters to measure their full height on every keystroke.
      if (value.length > 24000) {
        if (el.style.height !== "clamp(240px, 60dvh, 640px)")
          el.style.height = "clamp(240px, 60dvh, 640px)";
        el.style.overflowY = "auto";
        return;
      }
      el.style.overflowY = "";
      el.style.height = "0px";
      el.style.height = Math.min(900, Math.max(42, el.scrollHeight + 3)) + "px";
    }
  }, [value]);
  const initial = useRef({ value, onCommand });
  useEffect(() => {
    if (initial.current.value === "/" && initial.current.onCommand) {
      setMatch({ kind: "command", start: 0, end: 1, q: "" });
      ref.current?.setSelectionRange(1, 1);
    }
  }, []);
  const pick = (id: string, label: string) => {
    if (!match) return;
    const rest = value.slice(0, match.start) + value.slice(match.end);
    if (match.kind === "command") {
      setMatch(null);
      onCommand?.(id as BlockType | "ask-ai", rest);
      return;
    }
    const insert = `[${label.replace(/[[\]\\]/g, "")}](#note=${encodeURIComponent(id)}) `;
    onChange(value.slice(0, match.start) + insert + value.slice(match.end));
    setMatch(null);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(match.start + insert.length, match.start + insert.length);
    });
  };
  const field = useRef<HTMLDivElement>(null);
  useNativeMenuDismiss(!!match, [field], () => setMatch(null));
  return (
    <div ref={field} className="note-text-field">
      <textarea
        ref={ref}
        value={value}
        rows={1}
        spellCheck={value.length <= 24000}
        data-large-text={value.length > 24000 || undefined}
        placeholder={
          isAndroidApp() ? "Write something…" : "Write something, / for commands, @ to mention…"
        }
        className="field resize-y whitespace-pre-wrap text-sm leading-relaxed"
        onBlur={() => setTimeout(() => setMatch(null), 160)}
        onChange={(e) => {
          const text = e.target.value,
            end = e.target.selectionStart;
          onChange(text);
          const before = text.slice(0, end),
            slash = onCommand ? /(?:^|\n)\s*\/([^/\n]{0,40})$/.exec(before) : null,
            mention = /(?:^|\s)@([^@\n]{0,70})$/.exec(before);
          if (slash)
            setMatch({ kind: "command", start: end - slash[1]!.length - 1, end, q: slash[1]! });
          else if (mention)
            setMatch({ kind: "note", start: end - mention[1]!.length - 1, end, q: mention[1]! });
          else setMatch(null);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (!match) {
            const el = e.currentTarget;
            const next = listKey(el.value, el.selectionStart, el.selectionEnd, e);
            if (!next) return;
            e.preventDefault();
            // Placed at once, so fast typing lands after the new marker.
            el.value = next.text;
            el.setSelectionRange(next.at, next.at);
            onChange(next.text);
            return;
          }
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
            <p>
              {isAndroidApp()
                ? "No matches. Keep typing."
                : "No matches. Keep typing, or Esc to keep your text."}
            </p>
          )}
          <small>
            {isAndroidApp()
              ? "Tap an option to insert"
              : "↑ ↓ choose · Enter insert · Esc keeps literal text"}
          </small>
        </div>
      )}
    </div>
  );
}
