/** Logical containment for nested body-portaled popups. The owner is a real
 * trigger inside the parent, never a blanket exemption for unrelated menus. */
export function menuContains(root: HTMLElement | null, target: EventTarget | null): boolean {
  if (!root || !(target instanceof Node)) return false;
  let node: Node | null = target;
  const seen = new Set<Node>();
  while (node && !seen.has(node)) {
    if (root.contains(node)) return true;
    seen.add(node);
    const element: Element | null = node instanceof Element ? node : node.parentElement;
    const owner: string | null =
      element?.closest("[data-menu-anchor]")?.getAttribute("data-menu-anchor") ?? null;
    node = owner ? document.getElementById(owner) : null;
  }
  return false;
}
