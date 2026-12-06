import { DEMO_BOARD, isDemo } from "./demo-board";
import type { Board, Config } from "@/types/board";
import { normalizeBoard, normalizeConfig } from "./board-helpers";
const BOARD_KEY = "kanban:v6",
  CONFIG_KEY = "kanban:cfg:v2";
const pending = new Map<string, unknown>();
const memory = new Map<string, unknown>();
const failures = new Map<string, unknown>();
let inFlight = 0;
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
  if (database && !key.startsWith("vellum-demo:")) {
    memory.set(key, value);
    // Keep writes ordered. A failed transaction is surfaced and never marked as saved.
    // Start the transaction synchronously (including pagehide). IndexedDB orders
    // read/write transactions itself; deferring their creation can lose a last write on reload.
    inFlight++;
    const current = transaction(key, value)
      .then(() => {
        try {
          localStorage.removeItem(key);
        } catch {}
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
  } else
    try {
      localStorage.setItem(key, JSON.stringify(value));
      failures.delete(key);
      if (!failures.size) window.dispatchEvent(new Event("vellum:storage-saved"));
    } catch (error) {
      failures.set(key, error);
      report(error);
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
  if (database && !isDemo()) memory.set(k, value);
  pending.set(k, value);
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
async function initialize() {
  if (isDemo() || typeof indexedDB === "undefined" || database) return;
  if (initializing) return initializing;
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
        } catch {}
      }
    } catch (error) {
      database?.close();
      database = null;
      report(error);
    }
  })();
  return initializing;
}
function read(key: string): unknown {
  const k = keyFor(key);
  if (database && !isDemo()) return memory.get(k) ?? null;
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
  } catch {}
  return {
    content: size(storage.loadBoard()),
    settings: size(storage.loadConfig()),
    usage: estimate.usage ?? null,
    quota: estimate.quota ?? null,
    persistent,
    backend: database && !isDemo() ? "IndexedDB" : "Local storage fallback",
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
export const storage = {
  initialize,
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
