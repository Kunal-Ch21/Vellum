/** Chats are kept on this device only, separate from notes and backups. */
import type { Stats } from "./notes";
import type { Did, Operation } from "./protocol";

/** One note in a request: which of its blocks went, and whether in full. */
export interface Sent {
  note: string;
  items: { name: string; full: boolean }[];
}

export interface Step {
  label: string;
  sent?: string;
  blocks?: Sent[];
}

export interface Message {
  role: "you" | "ai";
  /** Who answered, shown above the message. */
  from?: string;
  text: string;
  info?: string;
  error?: boolean;
  operations?: Operation[];
  map?: Record<string, string>;
  editable?: string[];
  base?: Record<string, string>;
  status?: "pending" | "applied" | "kept" | "undone";
  /** Changes and blocks the user unticked before applying. */
  skipped?: string[];
  /** One label per operation, fixed when the reply arrived. */
  labels?: string[];
  /** Copy-paste mode: the prompt to hand to another AI. */
  prompt?: string;
  request?: string;
  /** What applying this message changed, so later requests can refer to it. */
  did?: Did[];
  /** Which notes the short ids in `map` came from. */
  shared?: { selected: string[]; others: string[]; only?: Record<string, string[]> };
  /** Numbers worked out on the device. */
  stats?: Stats;
  /** What happened while answering, with anything that was sent. */
  steps?: Step[];
  /** What the user attached to this message. */
  files?: { id?: string; title: string; detail: string }[];
}

export interface Chat {
  id: string;
  /** Main note, or "" for a canvas chat. */
  noteId: string;
  noteTitle: string;
  notes?: string[];
  title: string;
  /** The name was chosen (by the user or the model) and is not replaced again. */
  named?: boolean;
  updated: number;
  pinned?: boolean;
  messages: Message[];
}

const KEY = "vellum:ai-chats";

export function loadChats(): Chat[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Chat[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Keeps the newest 100; drops more if the device storage is full. */
export function saveChats(chats: Chat[]) {
  let list = [...chats]
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated - a.updated)
    .slice(0, 100)
    .map((c) => {
      // Prompts can be long; only the newest one in each chat is kept.
      const last = c.messages.reduce((n, m, i) => (m.prompt ? i : n), -1);
      return {
        ...c,
        messages: c.messages.map((m, i) => (m.prompt && i !== last ? { ...m, prompt: "" } : m)),
      };
    });
  while (list.length) {
    try {
      // Pictures already dealt with are dropped, so they do not push chats out of storage.
      localStorage.setItem(
        KEY,
        JSON.stringify(list, function (this: { status?: string }, key, value) {
          if (key === "operations" && this.status && this.status !== "pending")
            return JSON.parse(JSON.stringify(value, (k, v) => (k === "src" ? "" : v)));
          return value;
        }),
      );
      return;
    } catch {
      list = list.slice(0, Math.floor(list.length * 0.7));
    }
  }
  localStorage.removeItem(KEY);
}

/** Recent talk, so follow-ups like "make it shorter" make sense. */
export function history(messages: Message[]): string {
  return messages
    .filter((m) => !m.error && !m.prompt)
    .slice(-8)
    .map((m) => {
      if (m.role === "you") return `User: ${m.text.slice(0, 1000)}`;
      // Short descriptions, not old commands: old ids mislead the model.
      const changes = m.operations?.length
        ? ` [proposed ${m.status === "applied" ? "and applied" : "but NOT applied"}: ${(m.labels ?? []).join("; ").slice(0, 600)}]`
        : "";
      return `Assistant: ${m.text.slice(0, 1000)}${changes}`;
    })
    .join("\n");
}

/** Every change AI applied to these notes, from all saved chats, oldest first. */
export function memory(chats: Chat[], noteIds: string[]): Did[] {
  return [...chats]
    .sort((a, b) => a.updated - b.updated)
    .flatMap((c) => c.messages.filter((m) => m.status === "applied").flatMap((m) => m.did ?? []))
    .filter((d) => noteIds.includes(d.note));
}
