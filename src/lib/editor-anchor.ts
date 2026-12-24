/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/** Locate the insertion caret, not the top of an auto-growing text block. */
export function editorAnchor(target: HTMLElement): DOMRect {
  if (!(target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement))
    return target.getBoundingClientRect();
  const bounds = target.getBoundingClientRect();
  const style = getComputedStyle(target);
  const mirror = document.createElement("div");
  for (const property of [
    "box-sizing",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "word-spacing",
    "text-transform",
    "text-indent",
    "text-align",
    "tab-size",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "border-top-width",
    "border-right-width",
    "border-bottom-width",
    "border-left-width",
  ])
    mirror.style.setProperty(property, style.getPropertyValue(property));
  Object.assign(mirror.style, {
    position: "fixed",
    visibility: "hidden",
    pointerEvents: "none",
    margin: "0",
    left: `${bounds.left}px`,
    top: `${bounds.top}px`,
    width: `${bounds.width}px`,
    height: "auto",
    whiteSpace: target instanceof HTMLTextAreaElement ? "pre-wrap" : "pre",
    overflowWrap: "break-word",
    borderStyle: "solid",
  });
  mirror.textContent = target.value.slice(0, target.selectionStart ?? 0);
  const marker = document.createElement("span");
  marker.textContent =
    target.value.slice(target.selectionStart ?? 0, (target.selectionStart ?? 0) + 1) || "\u200b";
  mirror.append(marker);
  document.body.append(mirror);
  const caret = marker.getBoundingClientRect();
  mirror.remove();
  return new DOMRect(
    caret.left - target.scrollLeft,
    caret.top - target.scrollTop,
    1,
    caret.height || parseFloat(style.lineHeight) || 20,
  );
}
