/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useCallback, useState } from "react";
import { isDemo } from "./demo-board";
/** UI choices persist across notes/restarts; demo choices never alter private choices. */
export function useEditorChoice(
  key: string,
  fallback = false,
): [boolean, (value: boolean | ((previous: boolean) => boolean)) => void] {
  const storageKey = (isDemo() ? "vellum-demo:" : "vellum:") + key;
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === null ? fallback : saved === "true";
    } catch {
      return fallback;
    }
  });
  const update = useCallback(
    (next: boolean | ((previous: boolean) => boolean)) =>
      setValue((previous) => {
        const result = typeof next === "function" ? next(previous) : next;
        try {
          localStorage.setItem(storageKey, String(result));
        } catch {
          /* Keep this session's preference if persistent storage is unavailable. */
        }
        return result;
      }),
    [storageKey],
  );
  return [value, update];
}
/** Remember the selected note across Notes/Canvas unmounts, isolated from demo data. */
export function useSelectedNote(): [string | null, (id: string | null) => void] {
  const key = (isDemo() ? "vellum-demo:" : "vellum:") + "selected-note";
  const [id, setId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  });
  const update = useCallback(
    (next: string | null) => {
      setId(next);
      try {
        if (next) localStorage.setItem(key, next);
        else localStorage.removeItem(key);
        if (!isDemo())
          window.dispatchEvent(new CustomEvent("vellum:note-selected", { detail: next }));
      } catch {
        /* session state still works */
      }
    },
    [key],
  );
  return [id, update];
}
export const WELCOME_QUOTES = [
  [
    "YOUR SPACE TO THINK",
    "Good things",
    "start on a page.",
    "Select a note, or make room for a new idea.",
    "Your canvas is still here whenever you need it.",
  ],
  [
    "FOLLOW YOUR CURIOSITY",
    "Small thoughts,",
    "unexpected places.",
    "Keep a question, catch an idea, follow a thread.",
    "There is no wrong place to begin.",
  ],
  [
    "A LITTLE EVERY DAY",
    "Big ideas",
    "begin quietly.",
    "A line today can become a whole new direction.",
    "Give your next thought somewhere to grow.",
  ],
  [
    "ROOM TO EXPLORE",
    "Make a little space",
    "for possibility.",
    "Bring the unfinished thought and the open question.",
    "You can connect the dots later.",
  ],
  [
    "ONE THOUGHT AT A TIME",
    "A blank page",
    "is an invitation.",
    "Write something down before it slips away.",
    "Perfect can wait. Curiosity cannot.",
  ],
  [
    "KEEP WHAT MATTERS",
    "Your ideas,",
    "in good company.",
    "Return to an old note or start a fresh chapter.",
    "Something worth keeping is already on your mind.",
  ],
] as const;
const launches = new Map<string, number>();
/** Advances once per document launch, not on note switches, re-renders or StrictMode mounts. */
export function launchQuote() {
  const key = isDemo() ? "vellum-demo:welcome-cycle" : "vellum:welcome-cycle";
  let index = launches.get(key);
  if (index === undefined) {
    let previous = -1;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null && Number.isSafeInteger(Number(raw))) previous = Number(raw);
    } catch {
      /* Optional browser capability or preference storage is unavailable; retain the current state. */
    }
    index =
      (((previous + 1) % WELCOME_QUOTES.length) + WELCOME_QUOTES.length) % WELCOME_QUOTES.length;
    launches.set(key, index);
    try {
      localStorage.setItem(key, String(index));
    } catch {
      /* Optional browser capability or preference storage is unavailable; retain the current state. */
    }
  }
  return WELCOME_QUOTES[index]!;
}
