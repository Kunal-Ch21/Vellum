import { Component, useState, type ReactNode, type ErrorInfo } from "react";
import { createPortal } from "react-dom";
import type { Block } from "@/types/board";
import { parseChecklist, parseDiagram } from "@/lib/structured";
import { Modal } from "@/components/board/Modal";
function stringify(value: unknown) {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "Unable to serialize this block.";
  }
}
function StructureRecovery({
  block,
  retry,
  onChange,
}: {
  block: Block;
  retry: () => void;
  onChange?: ((b: Block) => void) | undefined;
}) {
  const [open, setOpen] = useState(false),
    [raw, setRaw] = useState(() => stringify(block)),
    [error, setError] = useState("");
  return (
    <section className="structure-recovery" role="status">
      <strong>This structure needs attention</strong>
      <p>The rest of your notebook is still available. This block has not been deleted or reset.</p>
      <div className="visual-actions">
        <button type="button" className="btn-ghost" onClick={retry}>
          Retry display
        </button>
        {onChange && (
          <button type="button" className="btn-ghost" onClick={() => setOpen(true)}>
            Repair raw data
          </button>
        )}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([stringify(block)], { type: "application/json" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = "vellum-structure-backup.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
        >
          Download block backup
        </button>
      </div>
      {open &&
        createPortal(
          <Modal
            title="Repair structure data"
            onClose={() => setOpen(false)}
            baseWidth={760}
            resizable={false}
            footer={
              <>
                <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    try {
                      const input = JSON.parse(raw);
                      const result =
                        block.type === "checklist"
                          ? parseChecklist(input, block.id)
                          : parseDiagram(input, block.id);
                      if (result.type !== block.type) throw Error("Keep the same block type.");
                      onChange?.(result);
                      setOpen(false);
                    } catch (e) {
                      setError(e instanceof Error ? e.message : "Invalid block data.");
                    }
                  }}
                >
                  Validate and apply
                </button>
              </>
            }
          >
            <p>
              The original data remains saved until you apply a valid repair. Download a backup
              before making changes.
            </p>
            {error && (
              <p role="alert" className="visual-error">
                {error}
              </p>
            )}
            <textarea
              className="field visual-raw"
              aria-label="Structure recovery JSON"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              spellCheck={false}
            />
          </Modal>,
          document.body,
        )}
    </section>
  );
}
export class StructuredBoundary extends Component<
  { block: Block; onChange?: ((b: Block) => void) | undefined; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Vellum isolated structure error", error, info.componentStack);
  }
  override componentDidUpdate(previous: Readonly<typeof this.props>) {
    if (this.state.failed && previous.block !== this.props.block) this.setState({ failed: false });
  }
  override render() {
    return this.state.failed ? (
      <StructureRecovery
        block={this.props.block}
        onChange={this.props.onChange}
        retry={() => this.setState({ failed: false })}
      />
    ) : (
      this.props.children
    );
  }
}
