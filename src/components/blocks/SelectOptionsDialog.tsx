/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/board/Modal";
import type { TableColumn } from "@/types/board";

/** Parse only on Add/Save, never while typing: a trailing comma is valid draft text. */
const mergeOptions = (existing: string[], draft: string) => [
  ...new Set([
    ...existing,
    ...draft
      .split(/[,\n]/)
      .map((value) => value.trim())
      .filter(Boolean),
  ]),
];

export function SelectOptionsDialog({
  column,
  onSave,
  onClose,
}: {
  column: TableColumn;
  onSave: (options: string[]) => void;
  onClose: () => void;
}) {
  const [options, setOptions] = useState(column.options);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const add = () => {
    setOptions(mergeOptions(options, draft));
    setDraft("");
    input.current?.focus({ preventScroll: true });
  };
  return (
    <Modal
      title={`Options for ${column.name || "Select column"}`}
      baseWidth={520}
      resizable={false}
      onClose={onClose}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={() => onSave(mergeOptions(options, draft))}>
            Save options
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4" data-select-options-editor>
        <p className="text-sm text-muted-foreground">
          These choices are shared by every cell in this column. Removing a choice won’t erase
          existing cell values.
        </p>
        <label className="flex flex-col gap-2 text-sm font-semibold">
          New options
          <textarea
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            placeholder="To do, In progress, Done"
            className="w-full resize-none rounded-xl border border-input bg-elevated px-3 py-3 font-normal outline-none focus:border-ring"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                add();
              }
            }}
          />
          <span className="text-xs font-normal text-muted-foreground">
            Separate choices with commas or new lines. Enter adds them; Shift+Enter starts a new
            line.
          </span>
        </label>
        <button
          type="button"
          className="btn-ghost self-start"
          disabled={!draft.trim()}
          onClick={add}
        >
          <Plus size={15} />
          Add choices
        </button>
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>Column choices</span>
          <span aria-live="polite">
            {options.length} {options.length === 1 ? "option" : "options"}
          </span>
        </div>
        <ul
          className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-xl border border-border p-1"
          aria-label="Column choices"
        >
          {options.map((option, i) => (
            <li key={option} className="flex items-center gap-3 rounded-lg bg-elevated px-3 py-2">
              <span className="min-w-0 flex-1 break-words text-sm">{option}</span>
              <button
                type="button"
                className="icon-button size-8 shrink-0"
                aria-label={`Remove option ${option}`}
                onClick={() => setOptions(options.filter((_, index) => index !== i))}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
          {!options.length ? (
            <li className="px-3 py-5 text-center text-sm text-muted-foreground">
              No choices yet. Add your first options above.
            </li>
          ) : null}
        </ul>
      </div>
    </Modal>
  );
}
