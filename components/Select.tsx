'use client';
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
  onChange?: (event: {target: {value: string}; currentTarget: {value: string}}) => void;
};

// A single themed, keyboard-accessible picker for all application dropdowns.
export default function Select({ children, value, onChange, className = '', disabled, ...props }: SelectProps) {
  const options = Children.toArray(children).flatMap(child => {
    if (!isValidElement<{ value?: string; children?: React.ReactNode; disabled?: boolean }>(child)) return [];
    return [{ value: String(child.props.value ?? child.props.children ?? ''), label: child.props.children, disabled: child.props.disabled }];
  });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 210, maxHeight: 320 });
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const id = useId();
  const search = useRef({ text: '', time: 0 });
  const selected = options.find(option => option.value === String(value));
  const close = (restore = false) => { setOpen(false); if (restore) trigger.current?.focus({ preventScroll: true }); };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    close(true);
    // Formatting handlers may intentionally return focus to the editor.
    onChange?.({ target: { value: option.value }, currentTarget: { value: option.value } });
  };
  const place = () => {
    if (!trigger.current) return;
    const box = trigger.current.getBoundingClientRect();
    const width = Math.min(Math.max(box.width, 210), innerWidth - 24);
    const desired = Math.min(options.length * 43 + 48, 340, innerHeight - 32);
    const below = innerHeight - box.bottom - 16;
    const above = box.top - 16;
    const up = below < desired && above > below;
    const height = Math.max(80, Math.min(desired, up ? above : below));
    setPosition({ left: Math.max(12, Math.min(box.left, innerWidth - width - 12)), top: up ? Math.max(12, box.top - height - 7) : box.bottom + 7, width, maxHeight: height });
  };
  useLayoutEffect(() => {
    if (!open) return;
    place();
    setActive(Math.max(0, options.findIndex(option => option.value === String(value))));
    popup.current?.focus({ preventScroll: true });
    // Position before paint; keep the portaled surface attached to its trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!popup.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) close(); };
    const reposition = (event: Event) => { if (!popup.current?.contains(event.target as Node)) { const box=trigger.current?.getBoundingClientRect(); if(!box||box.bottom<0||box.top>innerHeight)close(); else place(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', reposition, true); window.removeEventListener('resize', reposition); };
  }, [open]);
  useEffect(() => {
    const list=popup.current;
    const option=list?.querySelector(`#${CSS.escape(id)}-option-${active}`);
    if(!open||!list||!option)return;
    const element=option as HTMLElement;
    const top=element.offsetTop,bottom=top+element.offsetHeight;
    if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
    else if(top<list.scrollTop)list.scrollTop=top;
  }, [active, open, id]);
  return <>
    <button ref={trigger} id={props.id} style={props.style} tabIndex={props.tabIndex} aria-describedby={props['aria-describedby']} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={props['aria-label'] ?? props.title ?? 'Choose option'} title={props.title} disabled={disabled} className={`vellum-select ${className}`} data-open={open} data-value={String(value)} onMouseDown={event => event.preventDefault()} onClick={() => setOpen(!open)} onKeyDown={event => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) { event.preventDefault(); setOpen(true); }
    }}><span>{selected?.label ?? 'Choose…'}</span><ChevronDown size={13}/></button>
    {open && createPortal(<div className="select-popover" style={position} data-placement={position.top < (trigger.current?.getBoundingClientRect().top ?? 0) ? 'above' : 'below'}>
      <div className="select-caption">{props['aria-label'] ?? props.title ?? 'Choose option'}</div>
      <div ref={popup} id={id} role="listbox" aria-label={props['aria-label'] ?? props.title ?? 'Choose option'} tabIndex={-1} aria-activedescendant={`${id}-option-${active}`} className="select-options" onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); close(true); return; }
        if (event.key === 'Tab') { close(true); return; }
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(active); return; }
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          let next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (active + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
          for (let count = 0; options[next]?.disabled && count < options.length; count++) next = (next + (event.key === 'ArrowUp' || event.key === 'End' ? -1 : 1) + options.length) % options.length;
          setActive(next);
        } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
          search.current.text = Date.now() - search.current.time > 600 ? event.key : search.current.text + event.key;
          search.current.time = Date.now();
          const match = options.findIndex(option => !option.disabled && String(option.label).toLowerCase().startsWith(search.current.text.toLowerCase()));
          if (match >= 0) setActive(match);
        }
      }}>
        {options.map((option, index) => <div id={`${id}-option-${index}`} key={option.value} role="option" data-value={option.value} aria-selected={option.value === String(value)} aria-disabled={option.disabled || undefined} className={`select-option ${index === active ? 'highlighted' : ''}`} onPointerMove={event => {if(event.movementX||event.movementY)setActive(index);}} onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}><span>{option.label}</span>{option.value === String(value) && <Check size={15}/>}</div>)}
      </div>
    </div>, document.body)}
  </>;
}
