/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { captureExportTheme, exportThemeStyle } from "@/lib/export-theme";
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
  const [keepTheme, setKeepTheme] = useState(false);
  const theme = keepTheme ? captureExportTheme() : undefined;
  const save = async (format: NoteFormat) => {
    setBusy(true);
    try {
      await exportNotes(tasks, format, theme);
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
              <label className="export-theme-option">
                <input
                  type="checkbox"
                  checked={keepTheme}
                  onChange={(e) => setKeepTheme(e.target.checked)}
                />
                Keep current theme colors & backgrounds
              </label>
              <p className="text-xs text-muted-foreground">
                Applies to PDF, HTML and Word. Unchecked uses clean white paper; content images and
                charts are retained. Page wallpaper is retained in PDF/HTML; Word uses the palette
                background. For PDF, enable background graphics in your print dialog when available.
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
            {pdf && (
              <div
                className={`export-print-sheet ${keepTheme ? "export-themed" : ""}`}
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
