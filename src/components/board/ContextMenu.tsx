/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useNativeMenuDismiss } from "@/hooks/useNativeMenuDismiss";
import { revealMenuItem } from "@/lib/menu-navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
export interface MenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  children?: MenuItem[];
}
interface Props {
  x: number;
  y: number;
  heading?: string;
  items: MenuItem[];
  onClose: () => void;
}
export function ContextMenu({ x, y, heading, items, onClose }: Props) {
  const root = useRef<HTMLDivElement>(null),
    main = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement | null>(null);
  useNativeMenuDismiss(true, [root], onClose);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepSubmenu = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );
  const [pos, setPos] = useState({ left: x, top: y }),
    [child, setChild] = useState<{ items: MenuItem[]; left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const r = main.current?.getBoundingClientRect();
    const navigationInset =
      document.querySelector<HTMLElement>(".android-workspace-nav")?.getBoundingClientRect()
        .height ?? 0;
    if (r)
      setPos({
        left: Math.max(8, Math.min(x, innerWidth - r.width - 8)),
        top: Math.max(
          document.documentElement.dataset["desktop"] ? 44 : 8,
          Math.min(y, innerHeight - navigationInset - r.height - 8),
        ),
      });
  }, [x, y, items.length]);
  const expand = useCallback(
    (item: MenuItem, button: HTMLButtonElement) => {
      if (!item.children) return;
      keepSubmenu();
      trigger.current = button;
      const navigationInset =
        document.querySelector<HTMLElement>(".android-workspace-nav")?.getBoundingClientRect()
          .height ?? 0;
      const r = button.getBoundingClientRect(),
        width = Math.min(220, innerWidth - 16),
        right = r.right + 8 + width <= innerWidth;
      setChild({
        items: item.children,
        left: right ? r.right + 8 : Math.max(8, r.left - width - 8),
        top: Math.max(
          8,
          Math.min(
            r.top,
            innerHeight - navigationInset - item.children.length * (navigationInset ? 48 : 42) - 20,
          ),
        ),
      });
    },
    [keepSubmenu],
  );
  useEffect(() => {
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (child) {
          setChild(null);
          trigger.current?.focus();
        } else onClose();
        return;
      }
      if (e.key === "Tab") {
        onClose();
        return;
      }
      const active = document.activeElement as HTMLButtonElement | null;
      const panel =
        (root.current?.contains(active)
          ? active?.closest<HTMLElement>("[role=menu]")
          : main.current) ?? main.current;
      const buttons = [
        ...(panel?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []),
      ];
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        const index = buttons.indexOf(active!);
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? buttons.length - 1
              : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus({ preventScroll: true });
        revealMenuItem(panel, buttons[next]);
      }
      if (e.key === "ArrowRight" && active?.dataset["submenu"]) {
        e.preventDefault();
        const item = items.find((i) => i.key === active.dataset["submenu"]);
        if (item) {
          expand(item, active);
          requestAnimationFrame(() =>
            root.current?.querySelector<HTMLButtonElement>("[data-subpanel] button")?.focus(),
          );
        }
      }
      if (e.key === "ArrowLeft" && child) {
        e.preventDefault();
        setChild(null);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", outside, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", outside, true);
      document.removeEventListener("keydown", key);
    };
  }, [onClose, child, items, expand]);
  const render = (list: MenuItem[], sub = false) =>
    list.map((item) => (
      <button
        key={item.key}
        type="button"
        role="menuitem"
        aria-haspopup={item.children ? "menu" : undefined}
        aria-expanded={item.children ? !!child : undefined}
        data-submenu={item.children ? item.key : undefined}
        disabled={item.disabled}
        onMouseEnter={(e) => {
          if (item.children) expand(item, e.currentTarget);
          else if (!sub) {
            keepSubmenu();
            closeTimer.current = setTimeout(() => setChild(null), 240);
          }
        }}
        onClick={(e) => {
          if (item.children) {
            expand(item, e.currentTarget);
            return;
          }
          item.onSelect?.();
          onClose();
        }}
        className={`vellum-context-item ${item.danger ? "is-danger" : ""}`}
      >
        {item.icon}
        <span>{item.label}</span>
        {item.children && <span aria-hidden="true">{pos.left + 420 > innerWidth ? "‹" : "›"}</span>}
      </button>
    ));
  return createPortal(
    <div ref={root} className="vellum-context-root">
      <div
        ref={main}
        role="menu"
        aria-label={heading ?? "Actions"}
        style={{ left: pos.left, top: pos.top }}
        className="vellum-context-panel"
      >
        {heading && <p className="vellum-context-heading">{heading}</p>}
        {render(items)}
      </div>
      {child && (
        <div
          onMouseEnter={keepSubmenu}
          data-subpanel
          role="menu"
          aria-label="Layout"
          style={{ left: child.left, top: child.top }}
          className="vellum-context-panel"
        >
          {render(child.items, true)}
        </div>
      )}
    </div>,
    document.body,
  );
}
