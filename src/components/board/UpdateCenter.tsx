/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { type UpdateState, updateBridge } from "@/lib/workspace-folder";
import { isAndroidApp } from "@/lib/android-storage";
import { storage } from "@/lib/storage";
import { Modal } from "./Modal";

export const UPDATE_BUSY = ["downloading", "verifying", "saving", "launching"];
export function requestUpdate(action: string) {
  window.dispatchEvent(new CustomEvent("vellum:update-action", { detail: action }));
}
export function UpdateCenter() {
  const [state, setState] = useState<UpdateState>({ phase: "idle" });
  const [open, setOpen] = useState(false);
  const active = useRef(false),
    started = useRef(false);
  useEffect(() => {
    const api = updateBridge();
    if (!api) return;
    let live = true,
      polling = false;
    const accept = (s: UpdateState) => {
      if (live) {
        setState(s);
        window.dispatchEvent(new CustomEvent("vellum:update-state", { detail: s }));
      }
    };
    const run = async (action: string) => {
      if (active.current) return;
      active.current = true;
      if (action === "install") setOpen(true);
      try {
        if (action === "install") await storage.settled();
        const s = await api.invoke(action);
        accept(s);
        if (action === "check" && s.phase === "available") setOpen(true);
      } catch (e) {
        accept({ phase: "error", message: String(e) });
        setOpen(true);
      } finally {
        active.current = false;
      }
    };
    const event = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (["check", "install", "toggle"].includes(action)) void run(action);
    };
    window.addEventListener("vellum:update-action", event);
    const foreground = () => {
      if (!document.hidden && started.current && !active.current)
        void api
          .invoke("status")
          .then((s: UpdateState) => {
            if (
              live &&
              s.automatic &&
              !UPDATE_BUSY.includes(s.phase) &&
              s.phase !== "awaiting-system"
            )
              void run("check");
          })
          .catch(() => {});
    };
    document.addEventListener("visibilitychange", foreground);
    // One check per app launch, not every Settings opening or polling tick.
    void api
      .invoke("status")
      .then(async (s: UpdateState) => {
        if (!live) return;
        accept(s);
        if (!started.current) {
          started.current = true;
          if (s.automatic) await run("check");
        }
      })
      .catch(() => {});
    const timer = window.setInterval(async () => {
      if (polling || document.hidden) return;
      polling = true;
      try {
        accept(await api.invoke("status"));
      } catch {
        /* Optional browser capability or preference storage is unavailable; retain the current state. */
      } finally {
        polling = false;
      }
    }, 500);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("vellum:update-action", event);
      document.removeEventListener("visibilitychange", foreground);
    };
  }, []);
  if (!open) return null;
  const busy = UPDATE_BUSY.includes(state.phase) || active.current;
  const steps = [
    "Download",
    "Verify",
    "Save notes",
    isAndroidApp() ? "Android installer" : "Extract & update",
    "Restart",
  ];
  const index =
    state.phase === "downloading"
      ? 0
      : state.phase === "verifying"
        ? 1
        : state.phase === "saving"
          ? 2
          : ["launching", "awaiting-system"].includes(state.phase)
            ? 3
            : -1;
  const total = Number(state.totalBytes) || 0,
    received = Number(state.downloadedBytes) || 0;
  const percent = total ? Math.min(100, Math.round((received / total) * 100)) : 0;
  return createPortal(
    <div className="vellum-update-layer">
      <Modal
        title={state.phase === "available" ? "A Vellum update is available" : "Updating Vellum"}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        resizable={false}
        closeOnEscape={!busy}
        baseWidth={560}
        footer={
          <>
            {!busy && (
              <button className="btn-ghost" onClick={() => setOpen(false)}>
                {state.phase === "available" ? "Later" : "Close"}
              </button>
            )}
            {state.phase === "available" && (
              <button className="btn-primary" onClick={() => requestUpdate("install")}>
                Update now
              </button>
            )}
            {state.phase === "error" && (
              <button className="btn-ghost" onClick={() => requestUpdate("check")}>
                Check again
              </button>
            )}
          </>
        }
      >
        <div className="vellum-update-journey" aria-busy={busy}>
          <p>
            {state.releaseVersion
              ? `Vellum ${state.releaseVersion} · build ${state.releaseBuild}`
              : "Your notes stay in place."}
          </p>
          {index >= 0 && (
            <ol aria-label="Update stages">
              {steps.map((s, i) => (
                <li
                  key={s}
                  className={i < index ? "complete" : i === index ? "active" : ""}
                  aria-current={i === index ? "step" : undefined}
                >
                  <span>{i < index ? "✓" : i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          )}
          {index >= 0 && (
            <div
              className="vellum-update-track"
              role="progressbar"
              aria-label={steps[index]}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={state.phase === "downloading" ? percent : undefined}
            >
              <i
                className={state.phase === "downloading" ? "" : "indeterminate"}
                style={state.phase === "downloading" ? { width: percent + "%" } : undefined}
              />
            </div>
          )}
          <p role="status">{state.message || "Preparing update…"}</p>
          {state.phase === "downloading" && total > 0 && (
            <p>
              {percent}% · {(received / 1048576).toFixed(1)} / {(total / 1048576).toFixed(1)} MB
            </p>
          )}
          {index >= 0 && (
            <p className="text-xs text-muted-foreground">
              {isAndroidApp()
                ? "Android handles extraction and installation in its system confirmation screen. It may ask you to reopen Vellum afterward; in-app installation percentages are not available."
                : "After verification and saving, Vellum closes. The branded installer shows real extraction/update progress, then reopens Vellum without another setup or Finish page. Windows security prompts may still appear."}
            </p>
          )}
        </div>
      </Modal>
    </div>,
    document.body,
  );
}
