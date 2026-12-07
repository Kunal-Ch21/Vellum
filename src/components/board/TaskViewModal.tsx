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
import type { Task } from "@/types/board";
import { COLUMNS } from "@/types/board";
import { dueBadgeClass, priorityBadgeClass } from "@/lib/board-helpers";
import { BlockStackView } from "@/components/blocks/BlockStack";
import { TaskFind } from "./TaskFind";

interface TaskViewModalProps {
  demo?: boolean;
  task: Task;
  onEdit: (task: Task) => void;
  onClose: () => void;
}

export const TaskViewModal = ({ task, onEdit, onClose, demo = false }: TaskViewModalProps) => {
  const [raw, setRaw] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <Modal
      title={task.title}
      onClose={onClose}
      baseWidth={640}
      fullscreen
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
      <article className="task-print-sheet mx-auto flex w-full reader-document flex-col gap-4">
        <header className="task-print-heading border-b border-border pb-4">
          <h1 className="text-2xl font-bold leading-tight break-words">{task.title}</h1>
        </header>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-md px-2 py-0.5 text-[0.7rem] font-bold uppercase ${priorityBadgeClass(task.priority)}`}
          >
            {task.priority} priority
          </span>
          <span className="rounded-md bg-muted px-2 py-0.5 text-[0.7rem] font-bold uppercase text-muted-foreground">
            {COLUMNS.find((c) => c.key === task.status)?.label ?? task.status}
          </span>
          {task.due ? (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.7rem] font-bold ${dueBadgeClass(task.due)}`}
            >
              <CalendarDays size={11} /> {task.due}
            </span>
          ) : null}
        </div>

        {task.tags.length ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <TagIcon size={13} className="text-muted-foreground" />
            {task.tags.map((tag) => (
              <span
                key={tag.name}
                style={{ backgroundColor: tag.color, color: tag.textColor }}
                className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
              >
                {tag.name}
              </span>
            ))}
          </div>
        ) : null}

        {task.blocks?.length ? (
          <div className="rounded-xl border border-border bg-elevated p-4">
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
              <BlockStackView blocks={task.blocks} />
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing in this note yet.</p>
        )}
      </article>
    </Modal>
  );
};
