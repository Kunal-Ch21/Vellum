/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import type { Folder, Task } from "@/types/board";
import { COLUMNS } from "@/types/board";
import { priorityBadgeClass } from "@/lib/board-helpers";

interface TrashModalProps {
  tasks: Task[];
  allNotes?: Task[];
  folders?: Folder[];
  onPurgeFolder?: (id: string) => void;
  onRestoreFolder?: (id: string) => void;
  onRestore: (ids: string[]) => void;
  onPurge: (ids: string[]) => void;
  onClose: () => void;
}

const label = (status: string) => COLUMNS.find((c) => c.key === status)?.label ?? status;

export const TrashModal = ({
  tasks,
  allNotes = [],
  folders = [],
  onRestoreFolder,
  onPurgeFolder,
  onRestore,
  onPurge,
  onClose,
}: TrashModalProps) => {
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [purgeFolder, setPurgeFolder] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const allSelected = tasks.length > 0 && selected.length === tasks.length;
  const act = (fn: (ids: string[]) => void) => {
    const ids = selected.length ? selected : [];
    if (!ids.length) return;
    fn(ids);
    setSelected([]);
  };

  return (
    <Modal
      title={`Trash (${tasks.length})`}
      onClose={onClose}
      baseWidth={600}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Close
          </button>
          <button
            className="btn-ghost"
            disabled={!selected.length}
            onClick={() => act(onRestore)}
            style={{ opacity: selected.length ? 1 : 0.5 }}
          >
            <RotateCcw size={15} /> Restore ({selected.length})
          </button>
          <button
            className="btn-danger"
            disabled={!selected.length}
            onClick={() => setConfirmIds(selected)}
            style={{ opacity: selected.length ? 1 : 0.5 }}
          >
            <Trash2 size={15} /> Delete forever
          </button>
        </>
      }
    >
      {confirmIds && (
        <div className="trash-confirm" role="alertdialog" aria-label="Confirm permanent deletion">
          <h3>Delete {confirmIds.length} notes forever?</h3>
          <p>This cannot be undone. Export a backup first if you need these notes.</p>
          <button className="btn-ghost" onClick={() => setConfirmIds(null)}>
            Cancel
          </button>
          <button
            className="btn-danger"
            onClick={() => {
              onPurge(confirmIds);
              setSelected([]);
              setConfirmIds(null);
            }}
          >
            Yes, delete forever
          </button>
        </div>
      )}
      {folders.length > 0 && (
        <section className="mb-4 flex flex-col gap-2">
          <h3 className="font-semibold">Deleted folders</h3>
          {folders.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-border p-3"
            >
              <details>
                <summary>{f.name}</summary>
                <div className="folder-tree">
                  {allNotes
                    .filter((t) => t.previousFolderId === f.id && !t.folderId)
                    .map((t) => (
                      <span key={t.id}>
                        ↳ {t.title}
                        {t.deleted ? " · in Trash" : " · kept in Unfiled"}
                      </span>
                    ))}
                  {!allNotes.some((t) => t.previousFolderId === f.id && !t.folderId) && (
                    <span>No remaining linked notes</span>
                  )}
                </div>
              </details>
              <div className="folder-trash-actions">
                {purgeFolder === f.id ? (
                  <>
                    <span className="text-xs">
                      Remove folder permanently? Notes stay in Unfiled/Trash.
                    </span>
                    <button
                      className="btn-danger"
                      onClick={() => {
                        onPurgeFolder?.(f.id);
                        setPurgeFolder(null);
                      }}
                    >
                      Confirm delete folder
                    </button>
                    <button className="btn-ghost" onClick={() => setPurgeFolder(null)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    className="btn-ghost text-destructive"
                    onClick={() => setPurgeFolder(f.id)}
                  >
                    Delete folder forever
                  </button>
                )}
                <button className="btn-ghost" onClick={() => onRestoreFolder?.(f.id)}>
                  <RotateCcw size={15} />
                  Restore folder
                </button>
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Folder notes were kept in Unfiled. Notes moved elsewhere stay where you put them.
          </p>
        </section>
      )}
      {tasks.length ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? [] : tasks.map((t) => t.id))}
                className="size-4 accent-[var(--color-primary)]"
              />
              Select all
            </label>
            <button
              className="text-xs font-semibold text-primary"
              onClick={() => setConfirmIds(tasks.map((t) => t.id))}
            >
              Empty trash
            </button>
          </div>

          {tasks.map((task) => (
            <label
              key={task.id}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                selected.includes(task.id)
                  ? "border-primary bg-primary-soft/60"
                  : "border-border bg-elevated"
              }`}
            >
              <input
                type="checkbox"
                checked={selected.includes(task.id)}
                onChange={() => toggle(task.id)}
                className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold break-words">{task.title}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[0.65rem] font-bold uppercase ${priorityBadgeClass(task.priority)}`}
                  >
                    {task.priority}
                  </span>
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {label(task.status)}
                  {task.deletedAt
                    ? ` · deleted ${new Date(task.deletedAt).toLocaleDateString()}`
                    : ""}
                </span>
              </span>
            </label>
          ))}
        </div>
      ) : (
        <div className="grid place-items-center gap-2 py-12 text-center">
          <Trash2 size={28} className="text-muted-foreground" />
          <p className="text-sm font-semibold">Trash is empty</p>
          <p className="text-xs text-muted-foreground">
            Deleted tasks land here so you can restore them.
          </p>
        </div>
      )}
    </Modal>
  );
};
