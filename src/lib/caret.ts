/** Where the typing cursor is on screen. Text fields do not say, so a hidden copy is measured. */
export function caretPoint(el: HTMLInputElement | HTMLTextAreaElement, at: number) {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const copy = document.createElement("div");
  for (const key of [
    "box-sizing",
    "width",
    "padding",
    "border-width",
    "border-style",
    "font",
    "letter-spacing",
    "line-height",
    "text-transform",
    "text-indent",
    "word-spacing",
    "tab-size",
  ])
    copy.style.setProperty(key, style.getPropertyValue(key));
  const single = el instanceof HTMLInputElement;
  Object.assign(copy.style, {
    position: "absolute",
    left: "-9999px",
    top: "0",
    visibility: "hidden",
    whiteSpace: single ? "pre" : "pre-wrap",
    overflowWrap: "break-word",
  });
  copy.textContent = el.value.slice(0, at);
  const mark = document.createElement("span");
  mark.textContent = "\u200b";
  copy.append(mark);
  document.body.append(copy);
  // Note zoom scales the field on screen.
  const scale = el.offsetWidth ? box.width / el.offsetWidth : 1;
  const top = box.top + (mark.offsetTop - el.scrollTop) * scale;
  const left = box.left + (mark.offsetLeft - el.scrollLeft) * scale;
  const line = (mark.offsetHeight || 20) * scale;
  copy.remove();
  return { left, top, bottom: top + line };
}
