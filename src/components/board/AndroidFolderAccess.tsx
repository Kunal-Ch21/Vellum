/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useState } from "react";
import { storage } from "@/lib/storage";
import { checkAndroidFolder, getFolderStatus, type FolderStatus } from "@/lib/workspace-folder";

function useAccess() {
  const [status, setStatus] = useState<FolderStatus>(() => ({ ...getFolderStatus() }));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const changed = () => setStatus({ ...getFolderStatus() });
    const failed = (event: Event) => setError((event as CustomEvent<string>).detail);
    changed();
    window.addEventListener("vellum:folder-status", changed);
    window.addEventListener("vellum:folder-connect-error", failed);
    return () => {
      window.removeEventListener("vellum:folder-status", changed);
      window.removeEventListener("vellum:folder-connect-error", failed);
    };
  }, []);
  async function run(test = false) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (test) {
        await storage.retryAndroidFolder();
        setMessage("Folder access verified and pending changes saved.");
      } else {
        const connected = await storage.connectFolder();
        if (!connected)
          setMessage(
            "Selection cancelled. Your previous folder and device recovery are unchanged.",
          );
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setStatus({ ...getFolderStatus() });
      setBusy(false);
    }
  }
  return { status, error, busy, message, run };
}
const grant = (value: boolean | undefined) =>
  value === undefined ? "Not checked" : value ? "Granted" : "Missing";

export function AndroidFolderSettings() {
  const { status, error, busy, message, run } = useAccess();
  useEffect(() => {
    void checkAndroidFolder().catch(() => {});
  }, []);
  return (
    <section className="workspace-location android-folder-access">
      <h3>Android notes folder</h3>
      <p>
        Grant access here in Vellum—not in Android’s app-permissions screen. Your on-device recovery
        copy does not need a shared-folder permission.
      </p>
      <ol>
        <li>
          Tap <strong>Grant folder access</strong>.
        </li>
        <li>
          In Android’s file picker, open or create <strong>Documents/Vellum</strong>.
        </li>
        <li>
          Tap <strong>Use this folder</strong>, then <strong>Allow</strong>. If the button is
          disabled, choose a subfolder—not the storage root, Download root, Android/data or
          Android/obb.
        </li>
      </ol>
      <p>
        <strong>Selected folder:</strong> {status.displayName ?? status.folder ?? "None"}
      </p>
      <dl className="android-access-status">
        <dt>Read access</dt>
        <dd>{grant(status.readGranted)}</dd>
        <dt>Write access</dt>
        <dd>{grant(status.writeGranted)}</dd>
        <dt>Saved across restarts</dt>
        <dd>{status.persisted === undefined ? "Not checked" : status.persisted ? "Yes" : "No"}</dd>
        <dt>Folder save</dt>
        <dd>{status.available ? "Ready" : "Not verified / needs attention"}</dd>
        <dt>File access test</dt>
        <dd>
          {status.probePassed
            ? "Passed (create, overwrite, read-back, delete)"
            : "Not tested this session"}
        </dd>
      </dl>
      <div className="android-access-actions">
        <button className="btn-primary" disabled={busy} onClick={() => void run()}>
          {busy ? "Connecting…" : "Grant folder access"}
        </button>
        {status.folder && (
          <button className="btn-ghost" disabled={busy} onClick={() => void run(true)}>
            Test access & retry save
          </button>
        )}
      </div>
      {(error ?? status.error) && (
        <p role="alert" className="android-access-error">
          {error ?? status.error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      <details>
        <summary>Folder details and troubleshooting</summary>
        <p>Provider: {status.provider ?? "Not selected"}</p>
        <p className="break-all">Folder URI: {status.folder ?? "None"}</p>
        <p>Last check: {status.stage ?? "Not checked"}</p>
        <p>
          The access test uses a uniquely named temporary directory, including .json, .nlm and .bak
          files. It does not overwrite existing notes. A provider that cannot complete and clean up
          the test is not marked ready.
        </p>
        <p>
          Your selected directory keeps normal folders and individual .nlm notes. The .vellum
          directory keeps metadata and recovery copies. Export a separate backup before changing
          folders. Opening a different existing workspace preserves your current notes in a dated
          recovery file there.
        </p>
        <p>
          No permission prompt at all? Android’s system Files / DocumentsUI picker must be available
          and enabled. A missing picker or rejected grant is shown above; enabling broad “All files
          access” is not required.
        </p>
      </details>
    </section>
  );
}
export function AndroidFolderPrompt({ loaded }: { loaded: boolean }) {
  const { status, error, busy, message, run } = useAccess();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem("vellum:android-folder-dismissed") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const failed = () => setDismissed(false);
    window.addEventListener("vellum:folder-unavailable", failed);
    return () => window.removeEventListener("vellum:folder-unavailable", failed);
  }, []);
  if (!loaded || status.available || dismissed) return null;
  return (
    <div className="android-folder-prompt" role="status">
      <div>
        <strong>
          {status.folder ? "Notes folder needs attention" : "Folder access is optional"}
        </strong>
        <p>
          {status.folder
            ? "The selected folder could not be synced. Grant access here or test it in Settings; Android app permissions has no folder-access toggle."
            : "Device saves are separate. To keep individual note files in Documents/Vellum, grant access using Android’s folder picker."}
        </p>
        {(error ?? status.error) && <p className="android-access-error">{error ?? status.error}</p>}
        {message && <p>{message}</p>}
      </div>
      <button className="btn-ghost" disabled={busy} onClick={() => void run()}>
        {busy ? "Connecting…" : "Grant folder access"}
      </button>
      <button
        className="icon-button"
        aria-label="Dismiss folder reminder"
        onClick={() => {
          setDismissed(true);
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
