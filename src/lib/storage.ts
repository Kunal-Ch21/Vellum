/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp, androidRecovery, androidSaveIssue } from "./android-storage";
import {
  preserveBeforeSwitch,
  finishAndroidFolder,
  checkAndroidFolder,
  initializeFolder,
  markFolderUnavailable,
  readFolder,
  writeFolder,
  chooseFolder,
  getFolderStatus,
} from "./workspace-folder";
import { DEFAULT_CONFIG } from "./board-helpers";
import { DEMO_BOARD, isDemo } from "./demo-board";
import type { Board, Config } from "@/types/board";
import { normalizeBoard, normalizeConfig } from "./board-helpers";
const BOARD_KEY = "kanban:v6",
  CONFIG_KEY = "kanban:cfg:v2";
const pending = new Map<string, unknown>();
const memory = new Map<string, unknown>();
const failures = new Map<string, unknown>();
let inFlight = 0;
let androidWrites: Promise<void> = Promise.resolve();
let androidRecoveryBlocked: unknown = null;
let androidSavedAt = 0;
let androidFolderPending = false;
const ANDROID_FALLBACK = "vellum:android-fallback:v1";
function androidSnapshot(board: unknown, config: unknown) {
  androidSavedAt = Math.max(Date.now(), androidSavedAt + 1);
  return {
    version: "v6",
    savedAt: androidSavedAt,
    board,
    config,
    folderPending: androidFolderPending,
    folderName: getFolderStatus().folder,
  };
}
async function writeAndroid(key: string, value: unknown) {
  memory.set(key, value);
  androidFolderPending = !!getFolderStatus().folder;
  const snapshot = androidSnapshot(
    memory.get(BOARD_KEY) ?? normalizeBoard({}),
    memory.get(CONFIG_KEY) ?? DEFAULT_CONFIG,
  );
  inFlight++;
  const current = androidWrites
    .catch(() => {})
    .then(async () => {
      let cached = false,
        folderSaved = false;
      let cacheError: unknown, folderError: unknown;
      try {
        if (androidRecoveryBlocked) throw androidRecoveryBlocked;
        await androidRecovery.write(snapshot);
        cached = true;
      } catch (error) {
        cacheError = error;
        // A second durable path, not a claim that free disk means WebView quota is available.
        try {
          localStorage.setItem(ANDROID_FALLBACK, JSON.stringify(snapshot));
          cached = true;
        } catch (fallback) {
          cacheError = fallback;
        }
      }
      const wantsFolder = !!getFolderStatus().folder;
      if (wantsFolder) {
        try {
          await writeFolder(snapshot);
          folderSaved = true;
          androidFolderPending = false;
          snapshot.folderPending = false;
          // A successful folder commit clears the retry marker, without changing the content.
          try {
            await androidRecovery.write(snapshot);
          } catch {
            try {
              localStorage.setItem(ANDROID_FALLBACK, JSON.stringify(snapshot));
            } catch {
              /* Keep the existing recovery copy; optional persistence is unavailable. */
            }
          }
        } catch (error) {
          folderError = error;
        }
      }
      if (!cached && !folderSaved) {
        const error = cacheError ?? folderError ?? Error("No writable save location is available.");
        failures.set(key, error);
        androidSaveIssue("memory", error);
      } else if (wantsFolder && !folderSaved) {
        failures.set(key, folderError);
        androidSaveIssue("recovery", folderError);
      } else {
        failures.clear(); // Every Android commit contains both board and config.
        window.dispatchEvent(new Event("vellum:storage-saved"));
      }
    })
    .finally(() => {
      inFlight--;
    });
  androidWrites = current;
  writes = Promise.all([writes, current]).then(() => undefined);
}
async function initializeAndroid() {
  let recovery: Awaited<ReturnType<typeof androidRecovery.read>> = null;
  try {
    recovery = await androidRecovery.read();
  } catch (error) {
    // Never overwrite an unreadable native recovery file with an empty workspace.
    androidRecoveryBlocked = error;
    androidSaveIssue("memory", error);
  }
  try {
    const raw = localStorage.getItem(ANDROID_FALLBACK);
    const fallback = raw ? JSON.parse(raw) : null;
    if (
      fallback?.version === "v6" &&
      fallback.board &&
      fallback.config &&
      (!recovery || (fallback.savedAt ?? 0) > (recovery.savedAt ?? 0))
    )
      recovery = fallback;
  } catch (error) {
    console.warn("WebView fallback unavailable", error);
  }
  androidSavedAt = recovery?.savedAt ?? 0;
  androidFolderPending = !!recovery?.folderPending;
  if (recovery) {
    memory.set(BOARD_KEY, normalizeBoard(recovery.board));
    memory.set(CONFIG_KEY, normalizeConfig(recovery.config));
  } else {
    // One-way import from the previous WebView stores; keep the originals intact.
    try {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("vellum-workspace", 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains("workspace"))
            request.result.createObjectStore("workspace");
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(Error("WebView storage is busy in another window."));
      });
      try {
        for (const key of [BOARD_KEY, CONFIG_KEY]) {
          const value = await new Promise<unknown>((resolve, reject) => {
            const request = db.transaction("workspace").objectStore("workspace").get(key);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
          });
          if (value != null) memory.set(key, value);
        }
      } finally {
        db.close();
      }
    } catch (error) {
      console.warn("WebView recovery unavailable; using Android app files", error);
    }
    for (const key of [BOARD_KEY, CONFIG_KEY])
      if (!memory.has(key)) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) memory.set(key, JSON.parse(raw));
        } catch (error) {
          console.warn("Legacy local recovery unavailable", error);
        }
      }
  }
  try {
    const location = await initializeFolder();
    if (location.folder && location.available) {
      const payload = await readFolder();
      if (!payload) {
        // A valid but empty selected directory is not a permission failure.
        await writeFolder(
          androidSnapshot(
            memory.get(BOARD_KEY) ?? normalizeBoard({}),
            memory.get(CONFIG_KEY) ?? DEFAULT_CONFIG,
          ),
        );
        androidFolderPending = false;
      } else if (recovery?.folderPending && recovery.folderName === location.folder) {
        // Keep unsynced device edits on restart; preserve the external copy before retrying.
        if (
          JSON.stringify(normalizeBoard(payload.board)) !==
          JSON.stringify(normalizeBoard(recovery.board))
        )
          await preserveBeforeSwitch(payload);
        await writeFolder(recovery);
        androidFolderPending = false;
      } else {
        const previous = memory.get(BOARD_KEY);
        if (
          previous &&
          Object.keys(normalizeBoard(previous).tasks).length &&
          JSON.stringify(normalizeBoard(previous)) !== JSON.stringify(normalizeBoard(payload.board))
        )
          await preserveBeforeSwitch({
            version: "v6",
            board: previous,
            config: memory.get(CONFIG_KEY) ?? DEFAULT_CONFIG,
          });
        memory.set(BOARD_KEY, normalizeBoard(payload.board));
        memory.set(CONFIG_KEY, normalizeConfig(payload.config));
        androidFolderPending = false;
      }
    }
    if (location.folder && !location.available)
      setTimeout(() => window.dispatchEvent(new Event("vellum:folder-unavailable")), 500);
  } catch (error) {
    markFolderUnavailable(error);
    console.warn("Android notes folder needs reconnecting", error);
    setTimeout(() => window.dispatchEvent(new Event("vellum:folder-unavailable")), 500);
  }
  if (memory.has(BOARD_KEY) && !androidRecoveryBlocked) {
    try {
      await androidRecovery.write(
        androidSnapshot(memory.get(BOARD_KEY), memory.get(CONFIG_KEY) ?? DEFAULT_CONFIG),
      );
    } catch (error) {
      console.warn("Android recovery initialization failed; subsequent saves will retry", error);
    }
  }
}
let timer: ReturnType<typeof setTimeout> | null = null,
  database: IDBDatabase | null = null;
let initializing: Promise<void> | null = null,
  writes: Promise<void> = Promise.resolve();
const report = (error: unknown) => {
  console.error("Vellum storage error", error);
  window.dispatchEvent(new Event("vellum:storage-error"));
};
const keyFor = (key: string) => (isDemo() ? "vellum-demo:" : "") + key;
function transaction(key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!database) {
      reject(new Error("Database unavailable"));
      return;
    }
    const tx = database.transaction("workspace", "readwrite");
    tx.objectStore("workspace").put(value, key);
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Write failed"));
  });
}
function readDatabase(key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = database!.transaction("workspace", "readonly"),
      req = tx.objectStore("workspace").get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function write(key: string, value: unknown) {
  if (isAndroidApp() && !key.startsWith("vellum-demo:")) {
    void writeAndroid(key, value);
    return;
  }
  if (database && !key.startsWith("vellum-demo:")) {
    memory.set(key, value);
    // Keep writes ordered. A failed transaction is surfaced and never marked as saved.
    // Start the transaction synchronously (including pagehide). IndexedDB orders
    // read/write transactions itself; deferring their creation can lose a last write on reload.
    inFlight++;
    const snapshot = {
      version: "v6",
      board: memory.get(BOARD_KEY) ?? null,
      config: memory.get(CONFIG_KEY) ?? DEFAULT_CONFIG,
    };
    const current = Promise.all([
      transaction(key, value),
      snapshot.board ? writeFolder(snapshot) : Promise.resolve(),
    ])
      .then(() => {
        try {
          localStorage.removeItem(key);
        } catch {
          /* Keep the existing recovery copy; optional persistence is unavailable. */
        }
        failures.delete(key);
        if (!failures.size) window.dispatchEvent(new Event("vellum:storage-saved"));
      })
      .catch((error) => {
        failures.set(key, error);
        report(error);
      });
    const tracked = current.finally(() => {
      inFlight--;
    });
    writes = Promise.all([writes, tracked]).then(() => undefined);
  } else {
    if (key.startsWith("vellum-demo:") || !getFolderStatus().folder) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        failures.delete(key);
        if (!failures.size) window.dispatchEvent(new Event("vellum:storage-saved"));
      } catch (error) {
        failures.set(key, error);
        report(error);
      }
      return;
    }
    if (!key.startsWith("vellum-demo:")) memory.set(key, value);
    inFlight++;
    const current = (async () => {
      let cacheError: unknown;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        cacheError = e;
      }
      if (!key.startsWith("vellum-demo:") && getFolderStatus().folder) {
        await writeFolder({
          version: "v6",
          board: memory.get(BOARD_KEY) ?? storage.loadBoard(),
          config: memory.get(CONFIG_KEY) ?? storage.loadConfig() ?? DEFAULT_CONFIG,
        });
      } else if (cacheError) throw cacheError;
      failures.delete(key);
      if (!failures.size) window.dispatchEvent(new Event("vellum:storage-saved"));
    })()
      .catch((error) => {
        failures.set(key, error);
        report(error);
      })
      .finally(() => {
        inFlight--;
      });
    writes = Promise.all([writes, current]).then(() => undefined);
  }
}
function flush() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  pending.forEach((value, key) => write(key, value));
  pending.clear();
}
function queue(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  const k = keyFor(key);
  if (!isDemo()) memory.set(k, value);
  pending.set(k, value);
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
async function initialize() {
  if (isDemo() || database) return;
  if (initializing) return initializing;
  if (isAndroidApp()) {
    initializing = initializeAndroid();
    return initializing;
  }
  initializing = (async () => {
    try {
      database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("vellum-workspace", 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains("workspace"))
            request.result.createObjectStore("workspace");
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => {
          window.dispatchEvent(new Event("vellum:storage-error"));
        };
      });
      database.onversionchange = () => {
        database?.close();
        database = null;
        report(new Error("Storage changed in another window. Reload before editing."));
      };
      const migrated: string[] = [];
      for (const key of [BOARD_KEY, CONFIG_KEY]) {
        let value = await readDatabase(key);
        if (value === undefined) {
          const legacy = localStorage.getItem(key);
          if (legacy) {
            try {
              value = JSON.parse(legacy);
            } catch (error) {
              report(error);
              continue;
            }
            await transaction(key, value);
            migrated.push(key);
          }
        }
        if (value !== undefined) memory.set(key, value);
      }
      // Delete legacy entries only after the complete migration succeeded.
      for (const key of migrated) {
        try {
          localStorage.removeItem(key);
        } catch {
          /* Keep the existing recovery copy; optional persistence is unavailable. */
        }
      }
    } catch (error) {
      database?.close();
      database = null;
      report(error);
    }
    try {
      const location = await initializeFolder();
      if (location.folder && location.available) {
        const payload = await readFolder();
        if (!payload?.board || !payload.config)
          throw Error(
            "Workspace file was not found. Choose your notes folder again before saving.",
          );
        // Disk is authoritative, but never silently discard a different recovery cache
        // (for example an edit blocked by an external-write conflict before a restart).
        const cached = memory.get(BOARD_KEY);
        if (
          cached &&
          Object.keys(normalizeBoard(cached).tasks).length &&
          JSON.stringify(normalizeBoard(cached)) !== JSON.stringify(normalizeBoard(payload.board))
        ) {
          await preserveBeforeSwitch({
            version: "v6",
            board: cached,
            config: memory.get(CONFIG_KEY) ?? DEFAULT_CONFIG,
          });
        }
        memory.set(BOARD_KEY, normalizeBoard(payload.board));
        memory.set(CONFIG_KEY, normalizeConfig(payload.config));
        if (database) {
          try {
            await transaction(BOARD_KEY, memory.get(BOARD_KEY));
            await transaction(CONFIG_KEY, memory.get(CONFIG_KEY));
          } catch (e) {
            report(e);
          }
        }
      }
      if (location.folder && !location.available)
        setTimeout(() => window.dispatchEvent(new Event("vellum:folder-unavailable")), 500);
    } catch (error) {
      markFolderUnavailable();
      report(error);
      setTimeout(() => window.dispatchEvent(new Event("vellum:folder-unavailable")), 500);
    }
  })();
  return initializing;
}
function read(key: string): unknown {
  const k = keyFor(key);
  if (!isDemo() && (isAndroidApp() || database || getFolderStatus().folder) && memory.has(k))
    return memory.get(k) ?? null;
  const raw = localStorage.getItem(k);
  return raw ? JSON.parse(raw) : null;
}
export interface StorageStats {
  content: number;
  settings: number;
  usage: number | null;
  quota: number | null;
  persistent: boolean;
  backend: string;
}
async function stats(): Promise<StorageStats> {
  const size = (value: unknown) => (value ? new Blob([JSON.stringify(value)]).size : 0);
  let estimate: StorageEstimate = {},
    persistent = false;
  try {
    estimate = (await navigator.storage?.estimate()) ?? {};
    persistent = (await navigator.storage?.persisted()) ?? false;
  } catch {
    /* Keep the existing recovery copy; optional persistence is unavailable. */
  }
  return {
    content: size(storage.loadBoard()),
    settings: size(storage.loadConfig()),
    usage: estimate.usage ?? null,
    quota: estimate.quota ?? null,
    persistent,
    backend: isAndroidApp()
      ? "Android app files (device recovery)"
      : database && !isDemo()
        ? "IndexedDB"
        : "Local storage fallback",
  };
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  window.addEventListener("beforeunload", (event) => {
    if (pending.size || inFlight) {
      flush();
      event.preventDefault();
      event.returnValue = "";
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
  });
}
let androidConnecting = false;
async function connectAndroidFolder() {
  if (androidConnecting) throw Error("A folder connection is already in progress.");
  androidConnecting = true;
  const previousPending = androidFolderPending;
  const oldFolder = getFolderStatus().folder;
  try {
    await storage.settled().catch(() => {});
    const previous = {
      version: "v6",
      board: storage.loadBoard() ?? normalizeBoard({}),
      config: storage.loadConfig() ?? DEFAULT_CONFIG,
    };
    const chosen = await chooseFolder();
    if (!chosen) return false;
    let next = previous;
    let replacingRecovery = false;
    try {
      if (chosen.existing) {
        if (previousPending && chosen.folder === oldFolder) {
          // Same-folder reconnect must not discard edits that were saved only on-device.
          await preserveBeforeSwitch(chosen.existing);
          await writeFolder(previous);
        } else {
          if (Object.keys(previous.board.tasks).length) await preserveBeforeSwitch(previous);
          next = {
            version: "v6",
            board: normalizeBoard(chosen.existing.board),
            config: normalizeConfig(chosen.existing.config),
          };
          await writeFolder(next);
        }
      } else await writeFolder(previous);
      if (androidRecoveryBlocked) throw androidRecoveryBlocked;
      androidFolderPending = false;
      replacingRecovery = true;
      await androidRecovery.write(androidSnapshot(next.board, next.config));
      await finishAndroidFolder(true);
      memory.set(BOARD_KEY, next.board);
      memory.set(CONFIG_KEY, next.config);
      failures.clear();
      window.dispatchEvent(new Event("vellum:storage-saved"));
      location.reload();
      return true;
    } catch (error) {
      androidFolderPending = previousPending;
      await finishAndroidFolder(false).catch(() => {});
      if (replacingRecovery && !androidRecoveryBlocked) {
        const original = androidSnapshot(previous.board, previous.config);
        try {
          await androidRecovery.write(original);
        } catch {
          try {
            localStorage.setItem(ANDROID_FALLBACK, JSON.stringify(original));
          } catch (restoreError) {
            androidSaveIssue("memory", restoreError);
          }
        }
      }
      window.dispatchEvent(
        new CustomEvent("vellum:folder-connect-error", {
          detail: error instanceof Error ? error.message : String(error),
        }),
      );
      throw error;
    }
  } finally {
    androidConnecting = false;
  }
}
async function retryAndroidFolder() {
  if (!isAndroidApp()) return;
  // Check/probe the selected URI without silently rebasing expected file contents.
  await storage.settled().catch(() => {});
  const status = await checkAndroidFolder(true);
  if (!status.available) throw Error(status.error ?? "Android could not verify folder access.");
  // writeFolder still checks expected contents, so an external conflict is never force-overwritten.
  await writeAndroid(BOARD_KEY, storage.loadBoard() ?? normalizeBoard({}));
  await storage.settled();
}
export const storage = {
  initialize,
  async connectFolder() {
    if (isAndroidApp()) return connectAndroidFolder();
    await storage.settled().catch(() => {});
    const chosen = await chooseFolder();
    if (!chosen) return false;
    if (chosen.existing) {
      const previous = storage.loadBoard();
      if (previous && Object.keys(previous.tasks).length) {
        try {
          await preserveBeforeSwitch({
            version: "v6",
            board: previous,
            config: storage.loadConfig() ?? DEFAULT_CONFIG,
          });
        } catch (e) {
          markFolderUnavailable();
          window.dispatchEvent(new Event("vellum:folder-unavailable"));
          throw e;
        }
      }
      memory.set(BOARD_KEY, normalizeBoard(chosen.existing.board));
      memory.set(CONFIG_KEY, normalizeConfig(chosen.existing.config));
    } else
      await writeFolder({
        version: "v6",
        board: storage.loadBoard() ?? normalizeBoard({}),
        config: storage.loadConfig() ?? DEFAULT_CONFIG,
      });
    if (database) {
      await transaction(BOARD_KEY, memory.get(BOARD_KEY) ?? storage.loadBoard());
      await transaction(CONFIG_KEY, memory.get(CONFIG_KEY) ?? storage.loadConfig());
    }
    location.reload();
    return true;
  },
  retryAndroidFolder,
  folderStatus: getFolderStatus,
  loadBoard(): Board | null {
    try {
      const value = read(BOARD_KEY);
      return value ? normalizeBoard(value) : isDemo() ? structuredClone(DEMO_BOARD) : null;
    } catch {
      return null;
    }
  },
  loadConfig(): Config | null {
    try {
      const value = read(CONFIG_KEY);
      return value ? normalizeConfig(value) : null;
    } catch {
      return null;
    }
  },
  saveBoard: (board: Board) => queue(BOARD_KEY, board),
  saveConfig: (config: Config) => queue(CONFIG_KEY, config),
  flush,
  async settled() {
    flush();
    await writes;
    if (failures.size) throw failures.values().next().value;
  },
  stats,
  async requestPersistence() {
    try {
      return (await navigator.storage?.persist()) ?? false;
    } catch {
      return false;
    }
  },
};

if (typeof window !== "undefined") window.vellumFlush = () => storage.settled();
