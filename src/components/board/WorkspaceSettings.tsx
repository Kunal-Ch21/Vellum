/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { VERSION } from "@/lib/version";
import { requestUpdate, UPDATE_BUSY } from "./UpdateCenter";
import { AndroidFolderSettings, AndroidFolderPrompt } from "./AndroidFolderAccess";
import { isAndroidApp } from "@/lib/android-storage";
import { useEffect, useState } from "react";
import { storage } from "@/lib/storage";
import { updateBridge, getFolderStatus } from "@/lib/workspace-folder";
import { toast } from "sonner";
export function WorkspaceSettings() {
  return isAndroidApp() ? <AndroidFolderSettings /> : <BrowserWorkspaceSettings />;
}
function BrowserWorkspaceSettings() {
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
  return isAndroidApp() ? (
    <AndroidFolderPrompt loaded={loaded} />
  ) : (
    <BrowserWorkspacePrompt loaded={loaded} />
  );
}
function BrowserWorkspacePrompt({ loaded }: { loaded: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (loaded) {
      let dismissed = false;
      try {
        dismissed =
          isAndroidApp() && sessionStorage.getItem("vellum:android-folder-dismissed") === "true";
      } catch {
        /* Optional browser capability or preference storage is unavailable; retain the current state. */
      }
      setShow(getFolderStatus().folder ? !getFolderStatus().available : !dismissed);
    }
    const unavailable = () => setShow(true);
    window.addEventListener("vellum:folder-unavailable", unavailable);
    return () => window.removeEventListener("vellum:folder-unavailable", unavailable);
  }, [loaded]);
  if (!show) return null;
  return (
    <div className="workspace-prompt" role="status">
      <span>
        {isAndroidApp()
          ? "Choose a notes folder for files you control. Device recovery is kept separately."
          : "Choose a notes folder to keep your workspace in files you control. Until connected, changes stay in the local recovery cache."}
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
        onClick={() => {
          setShow(false);
          if (isAndroidApp())
            try {
              sessionStorage.setItem("vellum:android-folder-dismissed", "true");
            } catch {
              /* Optional browser capability or preference storage is unavailable; retain the current state. */
            }
        }}
      >
        ×
      </button>
    </div>
  );
}
export function UpdateSettings() {
  const [state, setState] = useState<import("@/lib/workspace-folder").UpdateState>({
      phase: "idle",
      message: isAndroidApp()
        ? "Checking installed Android build…"
        : "Checking installed Windows build…",
      automatic: false,
    }),
    [busy, setBusy] = useState(false);
  const [api] = useState(updateBridge);
  const run = async (action: string) => {
    requestUpdate(action);
  };
  useEffect(() => {
    const accept = (event: Event) => {
      const s = (event as CustomEvent).detail;
      setState(s);
      setBusy(UPDATE_BUSY.includes(s.phase) || s.phase === "checking");
    };
    window.addEventListener("vellum:update-state", accept);
    if (api)
      void api
        .invoke("status")
        .then(setState)
        .catch(() => {});
    return () => window.removeEventListener("vellum:update-state", accept);
  }, [api]);
  return (
    <section className={"update-panel update-" + state.phase}>
      <div className="update-orbit" aria-hidden="true">
        V
      </div>
      <h3>Info & Update</h3>
      <p>
        {isAndroidApp()
          ? `Vellum ${state.version ?? VERSION} · Android build ${state.build ?? "checking…"}`
          : `Vellum ${state.version ?? VERSION} · Windows build ${state.build ?? "checking…"}`}
      </p>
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
            When enabled, checks on each launch and shows a popup only if an update is available.
            Update now saves your notes before installation.
          </p>
          <button className="btn-ghost" disabled={busy} onClick={() => void run("check")}>
            Check for updates
          </button>
          {state.phase === "available" && (
            <button className="btn-primary" onClick={() => void run("install")}>
              Download, verify & install
            </button>
          )}
          <p role="status">{state.message}</p>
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
