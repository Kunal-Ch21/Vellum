/** Positions for find matches inside text boxes, which CSS highlights cannot reach. */
export type Mark = {
  element: HTMLInputElement | HTMLTextAreaElement;
  start: number;
  end: number;
  active: boolean;
};

const COPIED = [
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "font-variant",
  "letter-spacing",
  "word-spacing",
  "line-height",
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
  "overflow-wrap",
  "word-break",
  "white-space",
  "direction",
];

export function paintMarks(layer: HTMLElement, marks: Mark[], root: HTMLElement) {
  layer.textContent = "";
  const view = root.getBoundingClientRect();
  const byElement = new Map<Mark["element"], Mark[]>();
  for (const mark of marks) {
    const list = byElement.get(mark.element);
    if (list) list.push(mark);
    else byElement.set(mark.element, [mark]);
  }
  for (const [element, list] of byElement) {
    const box = element.getBoundingClientRect();
    if (!box.width || box.bottom < view.top || box.top > view.bottom) continue;
    const style = getComputedStyle(element);
    const scale = element.offsetWidth ? box.width / element.offsetWidth : 1;
    // An invisible twin of the box gives the on-screen rectangle of any character.
    const twin = document.createElement("div");
    for (const name of COPIED) twin.style.setProperty(name, style.getPropertyValue(name));
    twin.style.cssText += `;position:absolute;visibility:hidden;box-sizing:border-box;border-style:solid;overflow:hidden;left:${box.left}px;top:${box.top}px;width:${element.offsetWidth}px;height:${element.offsetHeight}px;transform-origin:0 0;transform:scale(${scale})`;
    if (element instanceof HTMLInputElement) {
      // Single-line boxes centre their text vertically.
      twin.style.whiteSpace = "pre";
      const inner =
        element.clientHeight -
        parseFloat(style.paddingTop || "0") -
        parseFloat(style.paddingBottom || "0");
      twin.style.lineHeight = `${inner}px`;
    } else {
      // Leave room for a scrollbar, or lines would wrap in different places.
      const bar =
        element.offsetWidth -
        element.clientWidth -
        parseFloat(style.borderLeftWidth || "0") -
        parseFloat(style.borderRightWidth || "0");
      if (bar > 0) twin.style.width = `${element.offsetWidth - bar}px`;
    }
    const text = document.createTextNode(element.value + "\u200b");
    twin.append(text);
    layer.append(twin);
    twin.scrollTop = element.scrollTop;
    twin.scrollLeft = element.scrollLeft;
    const top = Math.max(box.top, view.top),
      bottom = Math.min(box.bottom, view.bottom);
    for (const mark of list) {
      const range = document.createRange();
      range.setStart(text, Math.min(mark.start, text.length));
      range.setEnd(text, Math.min(mark.end, text.length));
      for (const rect of range.getClientRects?.() ?? []) {
        if (rect.bottom <= top || rect.top >= bottom) continue;
        const left = Math.max(rect.left, box.left),
          right = Math.min(rect.right, box.right);
        if (right <= left) continue;
        const item = document.createElement("i");
        item.dataset["active"] = String(mark.active);
        item.style.cssText = `left:${left}px;top:${Math.max(rect.top, top)}px;width:${right - left}px;height:${Math.min(rect.bottom, bottom) - Math.max(rect.top, top)}px`;
        layer.append(item);
      }
    }
    twin.remove();
  }
}
