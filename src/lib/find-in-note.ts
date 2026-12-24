/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
export type FindTarget =
  | { kind: "text"; range: Range }
  | { kind: "input"; element: HTMLInputElement | HTMLTextAreaElement; start: number; end: number };
const excluded = '[hidden],[aria-hidden="true"],[data-task-find-ui],script,style,button,select,svg';
const blockSelector = "p,h1,h2,h3,h4,h5,h6,li,td,th,pre,blockquote,figcaption,[data-block-row]";
/** Literal Unicode-aware search. RegExp offsets refer to the original string,
 * unlike lowercasing (which changes string lengths for some Unicode letters). */
export function collectMatches(root: HTMLElement | null, query: string): FindTarget[] {
  if (!root || !query) return [];
  const expression = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  const out: FindTarget[] = [];
  let group: Element | null = null,
    segments: { node: Text; offset: number }[] = [],
    text = "";
  const flush = () => {
    if (text) {
      for (const match of text.matchAll(expression)) {
        const start = match.index!,
          end = start + match[0].length;
        const first = segments.find((s) => s.offset + s.node.length > start);
        const last = segments.find((s) => s.offset + s.node.length >= end);
        if (!first || !last) continue;
        const range = document.createRange();
        range.setStart(first.node, start - first.offset);
        range.setEnd(last.node, end - last.offset);
        out.push({ kind: "text", range });
      }
    }
    segments = [];
    text = "";
    group = null;
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  const invisible = new WeakMap<Element, boolean>();
  const hidden = (element: Element): boolean => {
    if (element === root) return false;
    const cached = invisible.get(element);
    if (cached !== undefined) return cached;
    const style = getComputedStyle(element);
    const result =
      element.matches(excluded) ||
      style.display === "none" ||
      style.visibility === "hidden" ||
      !!(element.parentElement && hidden(element.parentElement));
    invisible.set(element, result);
    return result;
  };
  while (node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
    if (!element || hidden(element)) {
      flush();
      node = walker.nextNode();
      continue;
    }
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      flush();
      if (
        node instanceof HTMLTextAreaElement ||
        ![
          "checkbox",
          "radio",
          "file",
          "hidden",
          "button",
          "submit",
          "reset",
          "range",
          "color",
          "password",
        ].includes(node.type)
      ) {
        for (const match of node.value.matchAll(expression))
          out.push({
            kind: "input",
            element: node,
            start: match.index!,
            end: match.index! + match[0].length,
          });
      }
    } else if (node.nodeType === Node.TEXT_NODE && !element.closest("textarea,input")) {
      const nextGroup = element.closest(blockSelector) ?? root;
      if (group !== nextGroup) flush();
      group = nextGroup;
      segments.push({ node: node as Text, offset: text.length });
      text += node.textContent ?? "";
    } else if (element.tagName === "BR") {
      // A line break is searchable whitespace but never joins separate words.
      text += "\n";
    }
    node = walker.nextNode();
  }
  flush();
  return out;
}

/** The topmost note owns Find; a background notebook must not steal Ctrl+F. */
export function ownsNoteFind(launcher: HTMLElement | null): boolean {
  if (!launcher?.isConnected) return false;
  const dialogs = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')];
  const top = dialogs.at(-1);
  if (top) return top.contains(launcher);
  return !launcher.closest('[hidden],[aria-hidden="true"]');
}
