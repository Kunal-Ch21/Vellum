/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { Modal } from "./Modal";
import type { Task } from "@/types/board";
/** Intentionally not the full block editor: playground cannot add/upload advanced content. */
export function DemoNoteEditor({
  task,
  onSave,
  onClose,
}: {
  task: Task;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(task.blocks.find((b) => b.type === "text")?.text ?? "");
  return (
    <Modal
      title="Edit sample note"
      onClose={onClose}
      baseWidth={560}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              onSave(text);
              onClose();
            }}
          >
            Save sample note
          </button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground mb-4">
        A small taste of Vellum. Try editing this sample text. Rich blocks, imports, settings and
        your own tasks are available in the full app.
      </p>
      <label htmlFor="demo-note-text" className="flex flex-col gap-2 text-sm font-semibold">
        Sample note
        <textarea
          id="demo-note-text"
          aria-label="Sample note"
          className="field min-h-64 font-normal"
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <p className="mt-2 text-xs text-muted-foreground">
        {text.length}/4000 · Stored only in the playground. Reset any time.
      </p>
    </Modal>
  );
}
