'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, TextCursorInput, X } from 'lucide-react';
export interface DialogOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  inputLabel?: string;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  validate?: (value: string) => string | undefined;
}
type AskDialog = (options: DialogOptions) => Promise<string | null>;
const DialogContext = createContext<AskDialog>(async () => null);
export const useDialog = () => useContext(DialogContext);
export default function DialogProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<DialogOptions | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const resolver = useRef<((value: string | null) => void) | null>(null);
  const panel = useRef<HTMLFormElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const finish = useCallback((result: string | null) => {
    resolver.current?.(result); resolver.current = null; setOptions(null);
    const element = previousFocus.current;
    requestAnimationFrame(() => { if (element?.isConnected) element.focus({ preventScroll: true }); });
  }, []);
  const ask = useCallback<AskDialog>(options => {
    resolver.current?.(null);
    previousFocus.current = document.activeElement as HTMLElement;
    setValue(options.defaultValue ?? ''); setError(''); setOptions(options);
    return new Promise(resolve => { resolver.current = resolve; });
  }, []);
  useEffect(() => {
    if (!options) return;
    const shell = document.querySelector<HTMLElement>('.studio-shell');
    const wasInert = shell?.inert;
    if (shell) shell.inert = true;
    const input = panel.current?.querySelector<HTMLInputElement>('input');
    (input ?? panel.current?.querySelector<HTMLButtonElement>('[data-cancel]'))?.focus(); input?.select();
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); finish(null); }
      if (event.key === 'Tab') {
        const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)') ?? []);
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener('keydown', key, true);
    return () => { window.removeEventListener('keydown', key, true); if (shell) shell.inert = wasInert ?? false; };
  }, [options, finish]);
  useEffect(() => () => resolver.current?.(null), []);
  return <DialogContext.Provider value={ask}>{children}{options && createPortal(
    <div className="action-dialog-overlay" onMouseDown={event => { if (event.target === event.currentTarget) finish(null); }}>
      <form ref={panel} className={`action-dialog ${options.danger ? 'is-danger' : ''}`} role="dialog" aria-modal="true" aria-labelledby="action-dialog-title" aria-describedby={options.message ? 'action-dialog-description' : undefined} onSubmit={event => {
        event.preventDefault();
        const result = options.inputLabel ? value.trim() : 'confirm';
        const validation = options.inputLabel && !result ? 'Please enter a value.' : options.validate?.(result);
        if (validation) { setError(validation); return; }
        finish(result);
      }}>
        <div className="action-dialog-symbol">{options.danger ? <AlertTriangle size={23}/> : <TextCursorInput size={23}/>}</div>
        <button type="button" className="icon-button action-dialog-close" aria-label="Close popup" onClick={() => finish(null)}><X size={17}/></button>
        <h2 id="action-dialog-title">{options.title}</h2>
        {options.message && <p id="action-dialog-description">{options.message}</p>}
        {options.inputLabel && <label className="action-dialog-field">{options.inputLabel}<input value={value} placeholder={options.placeholder} maxLength={options.maxLength ?? 200} aria-invalid={!!error} aria-describedby={error ? 'action-dialog-error' : undefined} onChange={event => { setValue(event.target.value); setError(''); }}/></label>}
        {error && <p id="action-dialog-error" className="dialog-error" role="alert">{error}</p>}
        <footer><button type="button" className="secondary-button" data-cancel onClick={() => finish(null)}>Cancel</button><button type="submit" className={`primary-button ${options.danger ? 'danger-button' : ''}`}>{options.confirmLabel ?? 'Confirm'}</button></footer>
      </form>
    </div>, document.body)}</DialogContext.Provider>;
}
