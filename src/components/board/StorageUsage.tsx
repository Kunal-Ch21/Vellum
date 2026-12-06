import { useEffect, useState } from "react";
import { storage, type StorageStats } from "@/lib/storage";
const bytes = (n: number) =>
  n < 1024
    ? `${n} B`
    : n < 1048576
      ? `${(n / 1024).toFixed(1)} KB`
      : n < 1073741824
        ? `${(n / 1048576).toFixed(2)} MB`
        : `${(n / 1073741824).toFixed(2)} GB`;
export function StorageUsage() {
  const [stats, setStats] = useState<StorageStats | null>(null),
    [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void storage.stats().then((s) => {
        if (alive) setStats(s);
      });
    };
    refresh();
    window.addEventListener("vellum:storage-saved", refresh);
    return () => {
      alive = false;
      window.removeEventListener("vellum:storage-saved", refresh);
    };
  }, []);
  if (!stats) return <p>Checking device storage…</p>;
  const percent =
    stats.quota && stats.usage !== null ? Math.min(100, (stats.usage / stats.quota) * 100) : null;
  return (
    <section className="storage-report rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">Storage used</h3>
        <span className="text-sm font-semibold">
          {bytes(stats.content + stats.settings)} notebook data
        </span>
      </div>
      <ul className="my-3 flex flex-col gap-2 text-sm">
        <li className="flex justify-between">
          <span>Notes, folders & content</span>
          <strong>{bytes(stats.content)}</strong>
        </li>
        <li className="flex justify-between">
          <span>Workspace settings</span>
          <strong>{bytes(stats.settings)}</strong>
        </li>
        <li className="flex justify-between">
          <span>Site storage incl. offline cache (estimate)</span>
          <strong>{stats.usage === null ? "Not reported" : bytes(stats.usage)}</strong>
        </li>
        <li className="flex justify-between">
          <span>Available origin quota (estimate)</span>
          <strong>{stats.quota ? bytes(stats.quota) : "Managed by your device"}</strong>
        </li>
      </ul>
      {percent !== null && (
        <div className="h-2 overflow-hidden rounded bg-muted">
          <div className="h-full bg-primary" style={{ width: `${Math.max(0.4, percent)}%` }} />
        </div>
      )}
      <p className="my-3 text-xs text-muted-foreground">
        {stats.backend}. No artificial 5 MB notebook limit when IndexedDB is available. Your
        browser/OS sets the actual quota based on free space. Notebook data is serialized UTF-8
        size; site estimates also include cached assets and database overhead, not total device disk
        usage.
      </p>
      <button
        className="btn-ghost"
        onClick={async () => {
          const granted = await storage.requestPersistence();
          setMessage(
            granted
              ? "Persistent storage granted. Keep backups too."
              : "Your notes are still saving locally. This browser did not enable extra protection against automatic cleanup. This is not a save error. Keep exported backups.",
          );
          setStats(await storage.stats());
        }}
      >
        {stats.persistent
          ? "Storage protected from automatic eviction"
          : "Request persistent storage"}
      </button>
      {message && (
        <p role="status" className="mt-2 text-xs">
          {message}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Clearing app/site data or uninstalling may erase local notes. Export regular backups.
      </p>
    </section>
  );
}
