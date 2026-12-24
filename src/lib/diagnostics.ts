/** A short record of recent actions, so a crash report can say what led up to it.
 *  It never records what is typed: only which control was used and named keys. */
const KEY = "vellum:trail";
const MOST = 40;

export function note(entry: string) {
  try {
    const list: string[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    list.push(`${new Date().toISOString().slice(11, 23)}  ${entry.slice(0, 160)}`);
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MOST)));
  } catch {
    /* A full or blocked store must not disturb the app. */
  }
}

export const trail = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
};

/** The control only by its kind and fixed name: note titles and contents stay out. */
function describe(target: EventTarget | null) {
  if (!(target instanceof Element)) return "the window";
  const el = target.closest("button,a,input,textarea,select,[role],[data-block-type]") ?? target;
  const name = (el.getAttribute("aria-label") ?? "").replace(/(chat|note|folder|tag) .+$/i, "$1");
  const block = el.closest("[data-block-type]")?.getAttribute("data-block-type");
  // Action buttons have fixed wording; other text may be a note's title, so it is left out.
  const label =
    name || (el.matches('[class*="btn-"]') ? (el.textContent ?? "").trim().slice(0, 30) : "");
  return [
    el.getAttribute("role") ?? el.tagName.toLowerCase(),
    label && `"${label}"`,
    block && `in ${block} block`,
  ]
    .filter(Boolean)
    .join(" ");
}

export function startTrail() {
  note(`opened ${location.pathname}`);
  addEventListener("pointerdown", (e) => note(`pressed ${describe(e.target)}`), true);
  addEventListener(
    "keydown",
    (e) => {
      const shortcut = e.ctrlKey || e.metaKey;
      if (e.key.length > 1 || shortcut)
        note(
          `key ${shortcut ? "Ctrl+" : ""}${e.shiftKey ? "Shift+" : ""}${e.key === " " ? "Space" : e.key} on ${describe(e.target)}`,
        );
    },
    true,
  );
  addEventListener("change", (e) => note(`changed ${describe(e.target)}`), true);
  addEventListener("error", (e) => note(`error: ${e.message}`));
  addEventListener("unhandledrejection", (e) => note(`unhandled: ${String(e.reason)}`));
}

export function errorReport(what: string) {
  return [
    "Vellum error report",
    `Time: ${new Date().toISOString()}`,
    `System: ${navigator.userAgent}`,
    "",
    "What happened",
    what,
    "",
    "Recent actions (oldest first)",
    ...trail(),
  ].join("\n");
}
