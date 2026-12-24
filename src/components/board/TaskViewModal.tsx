/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { LockedFeature } from "./LockedFeature";
import { ExportNotes } from "./ExportNotes";

import { useRef, useState } from "react";
import { CalendarDays, Pencil, Search, Tag as TagIcon } from "lucide-react";
import { Modal } from "./Modal";
import type { Task, Block } from "@/types/board";
import { COLUMNS } from "@/types/board";
import { dueBadgeClass, priorityBadgeClass } from "@/lib/board-helpers";
import { BlockStackView } from "@/components/blocks/BlockStack";
import { NoteZoom } from "./NoteZoom";
import { useNoteZoom } from "@/hooks/useNoteZoom";
import { TaskFind } from "./TaskFind";

interface TaskViewModalProps {
  demo?: boolean;
  onBlocksChange?: ((blocks: Block[]) => void) | undefined;
  task: Task;
  onEdit: (task: Task) => void;
  onClose: () => void;
}

export const TaskViewModal = ({
  task,
  onEdit,
  onClose,
  demo = false,
  onBlocksChange,
}: TaskViewModalProps) => {
  const [raw, setRaw] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const zoom = useNoteZoom(contentRef);

  return (
    <Modal
      title={task.title}
      onClose={onClose}
      baseWidth={640}
      fullscreen
      documentStyle
      contentRef={contentRef}
      headerActions={
        <>
          <button className="btn-ghost" aria-pressed={raw} onClick={() => setRaw((v) => !v)}>
            {raw ? "Formatted" : "Raw"}
          </button>
          {demo ? (
            <LockedFeature label="Export note">Export</LockedFeature>
          ) : (
            <ExportNotes tasks={[task]} />
          )}
          <NoteZoom zoom={zoom} />
          <TaskFind rootRef={contentRef} />
        </>
      }
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Close
          </button>
          {(!demo || task.id === "welcome") && (
            <button
              className="btn-primary"
              onClick={() => {
                onClose();
                onEdit(task);
              }}
            >
              <Pencil size={15} /> {demo ? "Edit sample note" : "Edit note"}
            </button>
          )}
        </>
      }
    >
      <article
        ref={zoom.surfaceRef}
        style={zoom.style}
        {...zoom.gestureProps}
        className="task-print-sheet fullscreen-note-document mx-auto flex w-full reader-document flex-col gap-4"
      >
        <header className="task-print-heading fullscreen-note-heading">
          <h1>{task.title}</h1>
          <div className="fullscreen-note-meta">
            <span className="rounded-md border border-border px-2 py-0.5 text-xs text-muted-foreground">
              {COLUMNS.find((c) => c.key === task.status)?.label ?? task.status}
            </span>
            <span className={`rounded-md px-2 py-0.5 text-xs ${priorityBadgeClass(task.priority)}`}>
              {task.priority} priority
            </span>
            {task.due && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs ${dueBadgeClass(task.due)}`}
              >
                <CalendarDays size={11} />
                {task.due}
              </span>
            )}
            {task.tags.map((tag) => (
              <span
                key={tag.name}
                className="rounded-md px-2 py-0.5 text-xs"
                style={{ backgroundColor: tag.color, color: tag.textColor }}
              >
                {tag.name}
              </span>
            ))}
          </div>
        </header>

        {task.blocks?.length ? (
          <div className="fullscreen-note-content">
            {raw ? (
              <div className="nb-source-read">
                {task.blocks.map((b) => (
                  <pre key={b.id}>
                    {b.type === "text" || b.type === "heading"
                      ? b.text
                      : b.type === "code"
                        ? b.code
                        : JSON.stringify(b, null, 2)}
                  </pre>
                ))}
              </div>
            ) : (
              <BlockStackView blocks={task.blocks} onChange={onBlocksChange} />
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing in this note yet.</p>
        )}
      </article>
    </Modal>
  );
};
