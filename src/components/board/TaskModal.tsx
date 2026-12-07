/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEditorChoice } from "@/lib/editor-preferences";
import { RawNote } from "./Notebook";
import { useMemo, useRef, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Modal } from "./Modal";
import { TagPicker } from "./TagPicker";
import { BlockStackEditor } from "@/components/blocks/BlockStack";
import { normalizeBlocks } from "@/lib/blocks";
import type { Block, ColumnKey, Priority, Tag, Task } from "@/types/board";
import { COLUMNS } from "@/types/board";
import { Dropdown } from "@/components/common/Dropdown";
import { isValidDueDate } from "@/lib/dates";
import { TaskFind } from "./TaskFind";

interface TaskModalProps {
  task: Task | null;
  defaultStatus: ColumnKey;
  allTags: Tag[];
  onAddTag: (tag: Tag) => { exists: boolean; tag: Tag };
  onSave: (data: Omit<Task, "id" | "deleted" | "deletedAt">) => void;
  onClose: () => void;
}

const PRIORITIES: Priority[] = ["low", "medium", "high"];

export const TaskModal = ({
  task,
  defaultStatus,
  allTags,
  onAddTag,
  onSave,
  onClose,
}: TaskModalProps) => {
  const [raw, setRaw] = useEditorChoice("dialog-source");
  const [title, setTitle] = useState(task?.title ?? "");
  const [blocks, setBlocks] = useState<Block[]>(() => normalizeBlocks(task?.blocks));
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [due, setDue] = useState(task?.due ?? "");
  const [status, setStatus] = useState<ColumnKey>(task?.status ?? defaultStatus);
  const [tags, setTags] = useState<Tag[]>(task?.tags ?? []);
  /* Tags made here only become real when the task is saved. */
  const [pending, setPending] = useState<Tag[]>([]);
  const [confirmClose, setConfirmClose] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [initial] = useState(() =>
    JSON.stringify({
      title: task?.title ?? "",
      blocks: normalizeBlocks(task?.blocks),
      priority: task?.priority ?? "medium",
      due: task?.due ?? "",
      status: task?.status ?? defaultStatus,
      tags: task?.tags ?? [],
    }),
  );
  const dirty = JSON.stringify({ title, blocks, priority, due, status, tags }) !== initial;
  const pickerTags = useMemo(() => [...allTags, ...pending], [allTags, pending]);

  const addLocalTag = (tag: Tag) => {
    const name = tag.name.trim();
    const existing = pickerTags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existing) return { exists: true, tag: existing };
    const clean = { ...tag, name };
    setPending((p) => [...p, clean]);
    return { exists: false, tag: clean };
  };

  const requestClose = () => (dirty ? setConfirmClose(true) : onClose());

  const submit = () => {
    if (!title.trim()) {
      toast.error("A note needs a title.");
      return;
    }
    if (due && !isValidDueDate(due)) {
      toast.error("Date is invalid");
      return;
    }
    pending.filter((p) => tags.some((t) => t.name === p.name)).forEach((p) => onAddTag(p));
    onSave({ title: title.trim(), blocks, priority, due, status, tags });
    onClose();
  };

  return (
    <Modal
      title={task ? "Edit note" : "New note"}
      onClose={requestClose}
      closeOnEscape={false}
      baseWidth={620}
      fullscreen
      contentRef={contentRef}
      headerActions={
        <>
          <button className="btn-ghost" aria-pressed={raw} onClick={() => setRaw((v) => !v)}>
            {raw ? "Formatted" : "Raw"}
          </button>
          <TaskFind rootRef={contentRef} />
        </>
      }
      footer={
        <>
          <button className="btn-ghost" onClick={requestClose}>
            Cancel
          </button>
          <button className="btn-primary" onClick={submit}>
            {task ? "Save changes" : "Create note"}
          </button>
        </>
      }
    >
      <div className="note-dialog-editor flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Title
          </span>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            placeholder="What needs doing?"
            className="field"
          />
        </label>

        <div className="note-editor-content flex flex-col gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Content{" "}
            <span className="font-medium normal-case">
              (Ctrl+Enter for text, images, tables, charts, graphs)
            </span>
          </span>
          {raw ? (
            <RawNote
              task={{
                id: task?.id ?? "draft",
                title,
                blocks,
                priority,
                due,
                status,
                tags,
                deleted: false,
                deletedAt: null,
              }}
              onChange={setBlocks}
            />
          ) : (
            <BlockStackEditor slashFirst blocks={blocks} onChange={setBlocks} />
          )}
        </div>

        <div className="note-editor-properties grid gap-4 sm:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Priority
            </span>
            <Dropdown
              label="Priority"
              value={priority}
              options={PRIORITIES.map((p) => ({
                value: p,
                label: p[0]!.toUpperCase() + p.slice(1),
              }))}
              onChange={(v) => setPriority(v as Priority)}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Status
            </span>
            <Dropdown
              label="Status"
              value={status}
              options={COLUMNS.map((c) => ({ value: c.key, label: c.label }))}
              onChange={(v) => setStatus(v as ColumnKey)}
            />
          </div>

          <label className="flex min-w-0 flex-col gap-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Due date
            </span>
            <input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              aria-label="Due date"
              aria-invalid={!!due && !isValidDueDate(due)}
              className="field"
            />
            {due && !isValidDueDate(due) ? (
              <span role="alert" className="text-xs font-semibold text-destructive">
                Date is invalid
              </span>
            ) : null}
          </label>
        </div>

        <div className="note-editor-tags flex flex-col gap-2">
          <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Tags
          </span>
          <TagPicker tags={tags} allTags={pickerTags} onChange={setTags} onAddTag={addLocalTag} />
        </div>
      </div>
      <AlertDialog open={confirmClose} onOpenChange={setConfirmClose}>
        <AlertDialogContent className="z-[80]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {task ? "Discard your changes?" : "Discard this new note?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {task ? "Your edits haven't been saved." : "This note hasn't been created yet."} Any
              new tags you made here will be dropped too.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={onClose}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Modal>
  );
};
