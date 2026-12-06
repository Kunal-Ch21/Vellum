import { DEMO_BOARD, isDemo } from "./demo-board";
import type { Board, Config } from "@/types/board";
import { normalizeBoard, normalizeConfig } from "./board-helpers";

const BOARD_KEY = "kanban:v6";
const CONFIG_KEY = "kanban:cfg:v2";

/*
 * Saving is deferred: boards can carry images and large tables, so turning the
 * whole board into JSON on every keystroke made the app feel sluggish. Changes
 * are collected and written once the browser is idle instead.
 */
const pending = new Map<string, unknown>();
let timer: number | null = null;

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error("Failed to save", key, e);
    window.dispatchEvent(new Event("vellum:storage-error"));
  }
};

function flush() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  pending.forEach((value, key) => write(key, value));
  pending.clear();
}

const queue = (key: string, value: unknown) => {
  if (typeof window === "undefined") return;
  pending.set((isDemo() ? "vellum-demo:" : "") + key, value);
  if (timer !== null) clearTimeout(timer);
  timer = window.setTimeout(flush, 350);
};

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

export const storage = {
  loadBoard(): Board | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem((isDemo() ? "vellum-demo:" : "") + BOARD_KEY);
      return raw ? normalizeBoard(JSON.parse(raw)) : isDemo() ? structuredClone(DEMO_BOARD) : null;
    } catch {
      return null;
    }
  },
  loadConfig(): Config | null {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem((isDemo() ? "vellum-demo:" : "") + CONFIG_KEY);
      return raw ? normalizeConfig(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  },
  saveBoard(board: Board) {
    queue(BOARD_KEY, board);
  },
  saveConfig(config: Config) {
    queue(CONFIG_KEY, config);
  },
  /** Write anything still pending right now (used before the tab closes). */
  flush,
};
