'use client';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Search, Command, RotateCcw, X, AlertTriangle, Check } from 'lucide-react';
import { Modal } from './Modals';
import { resolveShortcuts, shortcutConflicts, eventToShortcut, type ShortcutOverrides } from '@/lib/shortcuts';
export default function ShortcutsModal({ overrides, onSave, onClose }: { overrides: ShortcutOverrides; onSave: (overrides: ShortcutOverrides) => boolean; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<ShortcutOverrides>({ ...overrides });
  const [recording, setRecording] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const capture = useRef<HTMLInputElement>(null);
  useEffect(() => { if (recording) capture.current?.focus({ preventScroll: true }); }, [recording]);
  const bindings = resolveShortcuts(draft);
  const conflicts = shortcutConflicts(bindings);
  const conflicted = new Set(conflicts.flatMap(group => group.map(binding => binding.id)));
  const filtered = bindings.filter(binding => (binding.label + ' ' + binding.group + ' ' + binding.keys).toLowerCase().includes(query.toLowerCase()));
  const reset = (id: string) => setDraft(current => { const next = { ...current }; delete next[id]; return next; });
  return <Modal title="Stay in your flow." subtitle="Your shortcuts, your way. Select a key combination to change it." onClose={onClose} wide>
    <div className="shortcut-search"><Search size={16}/><input autoFocus aria-label="Search keyboard shortcuts" placeholder="Find a shortcut…" value={query} onChange={event => setQuery(event.target.value)}/><Keyboard size={17}/></div>
    <div className="shortcut-customize-bar"><span><span className="shortcut-status-dot"/>{Object.keys(draft).length ? `${Object.keys(draft).length} customized` : 'Default bindings'} · Saved on this device</span><button className="text-link" onClick={() => { setDraft({}); setRecording(null); setHint('Defaults restored. Save to apply.'); }}><RotateCcw size={13}/>Reset all</button></div>
    {conflicts.length > 0 && <div className="shortcut-conflicts" role="alert"><AlertTriangle size={17}/><div><strong>These shortcuts are assigned more than once</strong>{conflicts.map(group => <p key={group[0].keys}><kbd>{group[0].keys.replaceAll('Mod', 'Ctrl / ⌘')}</kbd> {group.map(binding => binding.label).join(' · ')}</p>)}<small>Choose a different combination, clear a binding, or reset it before saving.</small></div></div>}
    <div className="shortcuts-grid">{Array.from(new Set(filtered.map(binding => binding.group))).map(group => <section key={group}><h3>{group}</h3>{filtered.filter(binding => binding.group === group).map(binding => <div className={`shortcut-row ${conflicted.has(binding.id) ? 'has-conflict' : ''} ${recording === binding.id ? 'is-recording' : ''}`} key={binding.id} data-shortcut-id={binding.id}>
      <span className="shortcut-label">{binding.label}{conflicted.has(binding.id) && <small>Duplicate shortcut</small>}</span>
      <div className="shortcut-binding-tools">{recording === binding.id ? <input ref={capture} className="shortcut-recorder" aria-label={`Record shortcut for ${binding.label}`} readOnly value="Press keys…" onBlur={() => setRecording(null)} onKeyDown={event => {
        event.preventDefault(); event.stopPropagation();
        if (event.key === 'Escape') { setRecording(null); setHint('Recording cancelled.'); return; }
        const keys = eventToShortcut(event.nativeEvent);
        if (!keys) { if (!['Control','Meta','Alt','Shift'].includes(event.key)) setHint('Use Ctrl / ⌘ or Alt with a key, or a function key. Escape cancels.'); return; }
        setDraft(current => ({ ...current, [binding.id]: keys })); setRecording(null); setHint(`${binding.label}: ${keys.replaceAll('Mod','Ctrl / ⌘')}. Save to apply.`);
      }}/> : <button className="shortcut-binding" aria-label={`Change shortcut for ${binding.label}`} onClick={() => { setRecording(binding.id); setHint('Press your new combination. Escape cancels.'); }}>{binding.keys ? binding.keys.split('+').map((key,index) => <kbd key={index}>{key === 'Mod' ? 'Ctrl / ⌘' : key}</kbd>) : <span className="unassigned">Unassigned</span>}</button>}
      <button className="shortcut-clear" title={`Clear shortcut for ${binding.label}`} aria-label={`Clear shortcut for ${binding.label}`} disabled={!binding.keys} onClick={() => { setDraft(current => ({ ...current, [binding.id]: '' })); setRecording(null); }}><X size={13}/></button>
      <button className="shortcut-reset" title={`Reset shortcut for ${binding.label}`} aria-label={`Reset shortcut for ${binding.label}`} disabled={draft[binding.id] === undefined} onClick={() => reset(binding.id)}><RotateCcw size={13}/></button></div>
    </div>)}</section>)}</div>
    {!filtered.length && <p className="empty-state">No shortcuts found.</p>}
    <div className="shortcut-feedback" role="status" aria-live="polite">{hint || 'Select a shortcut to record a new combination. Changes apply when saved.'}</div>
    <div className="shortcut-notes"><Command size={16}/><p><strong>Your keyboard, your pace.</strong> Ctrl on Windows/Linux, ⌘ on macOS. Escape closes menus and exits note fullscreen. Type <kbd>/</kbd> for blocks or <kbd>/link</kbd> to link a note. Browser and OS shortcuts may take precedence; use the interface if a combination cannot be captured.</p></div>
    <div className="modal-footer shortcut-save-footer"><span>{conflicts.length ? `${conflicts.length} duplicate combination${conflicts.length === 1 ? '' : 's'} to resolve` : 'No duplicate shortcuts'}</span><button className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={conflicts.length > 0 || !!recording} onClick={() => { if (onSave(draft)) onClose(); }}><Check size={15}/>Save shortcuts</button></div>
  </Modal>;
}
