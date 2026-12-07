/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
/** Scroll only the menu, never the page or a surrounding dialog. */
export function revealMenuItem(
  container: HTMLElement | null,
  item: HTMLElement | null | undefined,
) {
  if (!container || !item) return;
  for (
    let parent = item.parentElement;
    parent && parent !== container;
    parent = parent.parentElement
  ) {
    if (
      parent.scrollHeight > parent.clientHeight &&
      /auto|scroll/.test(getComputedStyle(parent).overflowY)
    )
      revealMenuItem(parent, item);
  }
  const outer = container.getBoundingClientRect(),
    inner = item.getBoundingClientRect();
  const top = outer.top + container.clientTop,
    bottom = top + container.clientHeight;
  if (inner.top < top) container.scrollTop -= top - inner.top;
  else if (inner.bottom > bottom) container.scrollTop += inner.bottom - bottom;
}
/** Global note/canvas shortcuts yield to controls and transient menus. */
export function menuOwnsKeyboard(event: KeyboardEvent) {
  return (
    event.defaultPrevented ||
    !!document.querySelector('[role="listbox"], [role="menu"], [data-shortcut-recording]') ||
    !!(event.target as HTMLElement | null)?.closest?.(
      'button,a,input,textarea,select,[contenteditable="true"],[role="combobox"]',
    )
  );
}

/** Keyboard focus for action menus; text fields retain normal editing keys. */
export function handleMenuKeys(
  event: Pick<KeyboardEvent, "key" | "target" | "preventDefault" | "stopPropagation">,
  container: HTMLElement | null,
  anchor: HTMLElement | null,
  close: () => void,
) {
  event.stopPropagation();
  if (event.key === "Escape") {
    event.preventDefault();
    close();
    anchor?.focus({ preventScroll: true });
    return;
  }
  if ((event.target as HTMLElement)?.closest("input,textarea,select,[contenteditable=true]"))
    return;
  if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const buttons = [
    ...(container?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []),
  ].filter((el) => el.getClientRects().length);
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement),
    last = buttons.length - 1;
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? last
        : i < 0
          ? event.key === "ArrowUp"
            ? last
            : 0
          : (i + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
  buttons[next]?.focus({ preventScroll: true });
  revealMenuItem(container, buttons[next]);
}
