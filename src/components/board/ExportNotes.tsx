/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { captureExportTheme, exportThemeStyle } from "@/lib/export-theme";
import { createPortal } from "react-dom";
import { useMemo, useState } from "react";
import type { Task } from "@/types/board";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { exportNotes, type NoteFormat } from "@/lib/note-export";
import { savePdf } from "@/lib/pdf-export";
import { Modal } from "./Modal";
import { BlockStackView } from "@/components/blocks/BlockStack";
export function ExportNotes({ tasks }: { tasks: Task[] }) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [pdf, setPdf] = useState(false);
  const [pdfStage, setPdfStage] = useState("Preparing PDF…");
  const [keepTheme, setKeepTheme] = useState(true);
  const [outlines, setOutlines] = useState(true);
  const theme = useMemo(
    () => (keepTheme && open ? captureExportTheme() : undefined),
    [keepTheme, open],
  );
  const save = async (format: NoteFormat) => {
    setBusy(true);
    try {
      await exportNotes(tasks, format, theme, outlines);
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
              if (busy) return;
              setOpen(false);
              setPdf(false);
            }}
            baseWidth={720}
            footer={
              <>
                <button className="btn-ghost" disabled={busy} onClick={() => setOpen(false)}>
                  Close
                </button>
                {pdf && (
                  <button
                    className="btn-primary"
                    disabled={busy}
                    aria-busy={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const result = await savePdf(tasks, theme, setPdfStage, outlines);
                        if (!result.cancelled)
                          toast.success("PDF saved to your selected destination");
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "PDF could not be saved. Please try again.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy ? pdfStage : "Save PDF…"}
                  </button>
                )}
              </>
            }
          >
            <div className="export-controls">
              <p>
                {tasks.length} note{tasks.length === 1 ? "" : "s"} selected. Convert directly to
                PDF, then choose a filename and destination. No print dialog is needed.
              </p>
              <label className="export-theme-option">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={keepTheme}
                  onChange={(e) => setKeepTheme(e.target.checked)}
                />
                Keep current theme colors & backgrounds
              </label>
              <label className="export-theme-option">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={outlines}
                  onChange={(e) => setOutlines(e.target.checked)}
                />
                Keep outlines around blocks (PDF, HTML and Word)
              </label>
              <p className="text-xs text-muted-foreground">
                Applies to PDF, HTML and Word. Unchecked uses clean white paper; content images and
                charts are retained. Page wallpaper is retained in PDF/HTML; Word uses the palette
                background. PDF colors are included automatically.
              </p>
              <div className="flex flex-wrap gap-2 my-3">
                <button className="btn-primary" disabled={busy} onClick={() => setPdf(true)}>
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
                        json: tasks.length === 1 ? "Vellum note (.nlm)" : "Vellum package (.vlm)",
                      }[f]
                    }
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Word and HTML include rendered chart/graph images alongside text, tables and
                original images. PDF preserves rendered charts/graphs. Markdown and plain text
                retain chart data references and graph formulas rather than editable charts. .nlm
                and .vlm preserve original block data. A selection export contains only the selected
                notes.
              </p>
            </div>
            {pdf && !busy && (
              <div
                className={`export-print-sheet ${keepTheme ? "export-themed" : ""} ${outlines ? "export-outlined" : "export-plain"}`}
                style={exportThemeStyle(theme)}
              >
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
