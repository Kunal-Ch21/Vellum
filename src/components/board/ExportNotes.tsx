import { createPortal } from "react-dom";
import { useState } from "react";
import type { Task } from "@/types/board";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { exportNotes, type NoteFormat } from "@/lib/note-export";
import { printDocument } from "@/lib/platform";
import { Modal } from "./Modal";
import { BlockStackView } from "@/components/blocks/BlockStack";
export function ExportNotes({ tasks }: { tasks: Task[] }) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [pdf, setPdf] = useState(false);
  const save = async (format: NoteFormat) => {
    setBusy(true);
    try {
      await exportNotes(tasks, format);
      toast.success("Export ready");
    } catch {
      toast.error("Export could not be completed. Try another format.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button
        className="btn-ghost"
        aria-label="Export notes"
        disabled={!tasks.length}
        onClick={() => setOpen(true)}
      >
        <Download size={15} />
        <span>Export</span>
      </button>
      {open &&
        createPortal(
          <Modal
            title="Export notes"
            onClose={() => {
              setOpen(false);
              setPdf(false);
            }}
            baseWidth={720}
            footer={
              <>
                <button className="btn-ghost" onClick={() => setOpen(false)}>
                  Close
                </button>
                {pdf && (
                  <button
                    className="btn-primary"
                    onClick={async () => {
                      await document.fonts.ready;
                      await Promise.all(
                        [
                          ...document.querySelectorAll<HTMLImageElement>(".export-print-sheet img"),
                        ].map((i) => i.decode?.().catch(() => {})),
                      );
                      await new Promise((r) => setTimeout(r, 200));
                      await printDocument();
                    }}
                  >
                    Print / Save as PDF
                  </button>
                )}
              </>
            }
          >
            <div className="export-controls">
              <p>
                {tasks.length} note{tasks.length === 1 ? "" : "s"} selected. PDF uses your system
                print dialog—choose Save as PDF.
              </p>
              <div className="flex flex-wrap gap-2 my-3">
                <button className="btn-primary" onClick={() => setPdf(true)}>
                  PDF · preview
                </button>
                {(["docx", "md", "txt", "html", "json"] as const).map((f) => (
                  <button
                    disabled={busy}
                    key={f}
                    className="btn-ghost"
                    onClick={() => void save(f)}
                  >
                    {
                      {
                        docx: "Word (.docx)",
                        md: "Markdown",
                        txt: "Plain text",
                        html: "HTML",
                        json: "JSON (original data)",
                      }[f]
                    }
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Word includes headings, text, images and tables; Markdown source is retained as
                text. Chart data and graph formulas are included, not editable visual charts. PDF
                preserves rendered charts/graphs. JSON preserves original block data. Selected-note
                JSON is not a full workspace backup.
              </p>
            </div>
            {pdf && (
              <div className="export-print-sheet">
                {tasks.map((t) => (
                  <article key={t.id} className="export-note">
                    <h1>{t.title}</h1>
                    <BlockStackView blocks={t.blocks} />
                  </article>
                ))}
              </div>
            )}
          </Modal>,
          document.body,
        )}
    </>
  );
}
