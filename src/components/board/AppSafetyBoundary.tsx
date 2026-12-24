import { Component, type ReactNode, type ErrorInfo } from "react";
import { errorReport } from "@/lib/diagnostics";
/** Last-resort recovery only. Never clear note storage when recovering a UI error. */
export class AppSafetyBoundary extends Component<
  { children: ReactNode },
  { failed: boolean; details: string }
> {
  override state = { failed: false, details: "" };
  static getDerivedStateFromError(error: Error) {
    return { failed: true, details: String(error?.stack ?? error).slice(0, 5000) };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Vellum UI recovery", error, info.componentStack);
    try {
      sessionStorage.setItem("vellum:last-ui-error", this.state.details);
    } catch {
      /* Diagnostics are optional. */
    }
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-safety-recovery">
        <h1>Vellum needs to reopen this screen</h1>
        <p>Your saved notes have not been cleared. Reload the app to continue.</p>
        <button className="btn-primary" onClick={() => location.reload()}>
          Reload Vellum
        </button>
        <details>
          <summary>Technical details</summary>
          <pre>{this.state.details}</pre>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => void navigator.clipboard.writeText(errorReport(this.state.details))}
          >
            Copy details
          </button>
        </details>
      </main>
    );
  }
}
