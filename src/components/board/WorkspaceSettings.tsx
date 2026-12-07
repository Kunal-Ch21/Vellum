/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useState } from "react";
import { storage } from "@/lib/storage";
import { updateBridge, getFolderStatus } from "@/lib/workspace-folder";
import { toast } from "sonner";
export function WorkspaceSettings() {
  const [busy, setBusy] = useState(false),
    [status, setStatus] = useState(getFolderStatus());
  return (
    <section className="workspace-location">
      <h3>Notes folder</h3>
      <p>
        {status.folder ??
          "No folder selected yet. Notes remain in the recovery cache until you choose a destination."}
      </p>
      <p className="text-xs text-muted-foreground">
        Your chosen directory holds normal folders and individual, uncompressed .nlm rich notes.
        Unfiled notes live at its root; .vellum stores settings, order and recovery copies. .vlm
        files are compressed sharing packages. Selecting an existing workspace opens it instead of
        overwriting it. Before switching, current notes are preserved in a dated recovery file
        there. Linked originals are never duplicated. Keep a separate backup.
      </p>
      <button
        className="btn-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await storage.connectFolder();
            setStatus({ ...getFolderStatus() });
          } catch (e) {
            toast.error(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy
          ? "Connecting…"
          : status.available
            ? "Change notes folder"
            : "Choose / reconnect folder"}
      </button>
    </section>
  );
}
export function WorkspacePrompt({ loaded }: { loaded: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (loaded) setShow(!getFolderStatus().folder || !getFolderStatus().available);
    const unavailable = () => setShow(true);
    window.addEventListener("vellum:folder-unavailable", unavailable);
    return () => window.removeEventListener("vellum:folder-unavailable", unavailable);
  }, [loaded]);
  if (!show) return null;
  return (
    <div className="workspace-prompt" role="status">
      <span>
        Choose a notes folder to keep your workspace in files you control. Until connected, changes
        stay in the local recovery cache.
      </span>
      <button
        className="btn-ghost"
        onClick={() => storage.connectFolder().catch((e) => toast.error(String(e)))}
      >
        Choose folder
      </button>
      <button
        className="icon-button"
        aria-label="Dismiss folder reminder"
        onClick={() => setShow(false)}
      >
        ×
      </button>
    </div>
  );
}
export function UpdateSettings() {
  const [state, setState] = useState<any>({
      phase: "idle",
      message: "Version 1.0.0 · build 2026120507",
      automatic: false,
    }),
    [busy, setBusy] = useState(false);
  const api = updateBridge();
  const run = async (action: string) => {
    if (!api) return;
    setBusy(true);
    setState((s: any) => ({ ...s, phase: action === "install" ? "downloading" : "checking" }));
    try {
      if (action === "install") await storage.settled();
      setState(await api.invoke(action));
    } catch (e) {
      setState((s: any) => ({ ...s, phase: "error", message: String(e) }));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (api) void api.invoke("status").then(setState);
  }, []);
  return (
    <section className={"update-panel update-" + state.phase}>
      <div className="update-orbit" aria-hidden="true">
        V
      </div>
      <h3>Info & Update</h3>
      <p>Vellum 1.0.0 · build 2026120507</p>
      <p>
        Local-first notes, connected ideas. Keep backups of your workspace and original linked
        files.
      </p>
      {api ? (
        <>
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={state.automatic}
              disabled={busy}
              onChange={() => void run("toggle")}
            />
            Auto Update · check automatically
          </label>
          <p className="text-xs">
            Checks at startup. Installing an update always asks first and waits for your notes to
            save.
          </p>
          <button className="btn-ghost" disabled={busy} onClick={() => void run("check")}>
            Check for updates
          </button>
          {state.phase === "available" && (
            <button className="btn-primary" onClick={() => void run("install")}>
              Download, verify & install
            </button>
          )}
          <p role="status">{busy ? "Working safely…" : state.message}</p>
        </>
      ) : (
        <>
          <p>
            Use the published release for native updates. Android requires the system installer
            confirmation; browser updates load on reload. No silent installs.
          </p>
          <a
            className="btn-ghost"
            href="https://github.com/Kunal-Ch21/Vellum/releases"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open release downloads
          </a>
        </>
      )}
    </section>
  );
}
