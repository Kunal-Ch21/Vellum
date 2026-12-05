'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
export interface MenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  action?: () => void;
  children?: MenuItem[];
}
export default function ContextMenu({
  x,
  y,
  title,
  groups,
  onClose,
}: {
  x: number;
  y: number;
  title: string;
  groups: MenuItem[][];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });
  const [sub, setSub] = useState<string | null>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    // Layout dimensions stay stable while the entrance animation scales the surface.
    const box = {width: ref.current.offsetWidth, height: ref.current.offsetHeight};
    setPosition({
      left: Math.max(8, Math.min(x, innerWidth - box.width - 8)),
      top: Math.max(8, Math.min(y, innerHeight - Math.min(box.height, innerHeight - 24) - 8)),
    });
  }, [x, y, sub]);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        const buttons = Array.from(
          ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [],
        );
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? buttons.length - 1
              : (index + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }
      if (e.key === 'Tab') onClose();
    };
    const scroll = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key, true);
    // Dismiss for user scrolling, not a delayed programmatic scroll from opening a menu.
    document.addEventListener('wheel', scroll, {capture:true,passive:true});
    document.addEventListener('touchmove', scroll, {capture:true,passive:true});
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('wheel', scroll, true);
      document.removeEventListener('touchmove', scroll, true);
    };
  }, [onClose]);
  const row = (item: MenuItem) => (
    <div className="context-item-wrap" key={item.id}>
      <button
        role="menuitem"
        disabled={item.disabled}
        aria-haspopup={item.children ? 'menu' : undefined}
        aria-expanded={item.children ? sub === item.id : undefined}
        className={`context-item ${item.danger ? 'danger' : ''} ${sub === item.id ? 'expanded' : ''}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (item.children) {
            setSub(sub === item.id ? null : item.id);
            return;
          }
          onClose();
          item.action?.();
        }}
      >
        {item.icon ? <item.icon size={15} /> : <span className="context-icon-placeholder" />}
        <span>{item.label}</span>
        {item.shortcut && <kbd>{item.shortcut}</kbd>}
        {item.children && <ChevronRight size={13} />}
      </button>
      {item.children && sub === item.id && (
        <div className="context-submenu" role="menu" aria-label={item.label}>
          {item.children.map((child) => row(child))}
        </div>
      )}
    </div>
  );
  return (
    <div
      ref={ref}
      className="context-menu"
      style={position}
      role="menu"
      aria-label={title}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="context-title">
        <span>{title}</span>
        <span>VELLUM</span>
      </div>
      {groups
        .filter((g) => g.length)
        .map((group, i) => (
          <div className="context-group" key={i}>
            {group.map((item) => row(item))}
          </div>
        ))}
      <div className="context-footer">Right here. Right at your fingertips.</div>
    </div>
  );
}
