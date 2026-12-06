'use client';
import Select from './Select';
import {useDialog} from './DialogProvider';
import { useEffect, useState } from 'react';
import {
  X,
  Download,
  Check,
  Image,
  Paperclip,
  Palette,
  FileText,
  FileCode,
  File,
  ShieldCheck,
  Upload,
  ArrowUpRight,
  Settings2,
  History,
  RotateCcw,
  Trash2,
  Clock,
  Search,
  FolderPlus,
  ChevronRight,
  AlertCircle,
  CheckCheck,
  Monitor,
  Sun,
  Moon,
  BookOpen,
  Command,
} from 'lucide-react';
import type { Note, Settings, Theme, Snapshot, ExportOptions } from '@/lib/types';
import { exportNote, type ExportFormat } from '@/lib/exporter';
import { sanitizeCSS } from '@/lib/cssSanitizer';
import { db } from '@/lib/db';
import { diffLines } from 'diff';
export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape'&&!document.querySelector('.action-dialog-overlay,.select-popover')) onClose();
    };
    window.addEventListener('keydown', fn);
    const el = document.activeElement as HTMLElement;
    return () => {
      window.removeEventListener('keydown', fn);
      el?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button title="Close dialog" className="icon-button" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
const formats: { id: ExportFormat; name: string; desc: string; ext: string }[] = [
  { id: 'vlm', name: 'Vellum', desc: 'Everything, beautifully together', ext: '.vlm' },
  { id: 'pdf', name: 'PDF document', desc: 'Ready to share or print', ext: '.pdf' },
  { id: 'docx', name: 'Word document', desc: 'Keep the conversation going', ext: '.docx' },
  { id: 'md', name: 'Markdown', desc: 'Plain text, full of possibilities', ext: '.md' },
  { id: 'html', name: 'Web page', desc: 'A standalone HTML document', ext: '.html' },
  { id: 'txt', name: 'Plain text', desc: 'Just your words', ext: '.txt' },
];
export function ExportModal({
  note,
  settings,
  onClose,
  notify,
}: {
  note: Note;
  settings: Settings;
  onClose: () => void;
  notify: (s: string) => void;
}) {
  const [format, setFormat] = useState<ExportFormat>('vlm'),
    [options, setOptions] = useState(settings.exportOptions),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <Modal
      title="Let your ideas travel."
      subtitle="Your notes, in the format that feels right."
      onClose={onClose}
    >
      <div className="export-note-preview">
        <span className="document-icon">
          <FileText size={23} />
        </span>
        <div>
          <strong>{note.title}</strong>
          <small>Last edited just now · {note.assets.length} assets</small>
        </div>
        <ShieldCheck size={18} />
      </div>
      <label className="field-label">CHOOSE A FORMAT</label>
      <div className="format-grid">
        {formats.map((f) => (
          <button
            key={f.id}
            className={`export-format ${format === f.id ? 'selected' : ''}`}
            onClick={() => setFormat(f.id)}
          >
            <span className="export-ext">{f.ext}</span>
            {format === f.id && <Check size={14} />}
            <strong>{f.name}</strong>
            <small>{f.desc}</small>
          </button>
        ))}
      </div>
      <label className="field-label">MAKE IT YOURS</label>
      <ExportCheckboxes value={options} onChange={setOptions} />
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <span>
          <ShieldCheck size={13} /> Exported on your device. Always.
        </span>
        <button
          className="primary-button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await exportNote(
                note,
                format,
                options,
                document.querySelector('.formatted-pane .vellum-prose'),
              );
              notify('Your export is ready. Happy sharing.');
              onClose();
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download size={15} />
          {busy ? 'Preparing…' : `Export ${format.toUpperCase()}`}
        </button>
      </div>
    </Modal>
  );
}
export function ExportCheckboxes({
  value,
  onChange,
}: {
  value: ExportOptions;
  onChange: (v: ExportOptions) => void;
}) {
  return (
    <div className="export-options">
      {(
        [
          { key: 'images', label: 'Include images', desc: 'Bring your visuals along', icon: Image },
          {
            key: 'attachments',
            label: 'Include attached files',
            desc: 'Embed binary files in Vellum or PDF',
            icon: Paperclip,
          },
          {
            key: 'theme',
            label: 'Use current theme graphics',
            desc: 'Keep your colors. Otherwise, clean black & white.',
            icon: Palette,
          },
        ] as const
      ).map((o) => (
        <label className="checkbox-row" key={o.key}>
          <o.icon size={17} />
          <span>
            <strong>{o.label}</strong>
            <small>{o.desc}</small>
          </span>
          <input
            type="checkbox"
            checked={value[o.key]}
            onChange={(e) => onChange({ ...value, [o.key]: e.target.checked })}
          />
        </label>
      ))}
    </div>
  );
}
export const themes: { id: Theme; name: string; bg: string; ink: string; accent: string }[] = [
  { id: 'paper', name: 'Paper Light', bg: '#ffffff', ink: '#1d1d1f', accent: '#007aff' },
  { id: 'midnight', name: 'Midnight OLED', bg: '#1c1c1e', ink: '#f5f5f7', accent: '#65a8ff' },
  { id: 'sepia', name: 'Sepia', bg: '#f3ead8', ink: '#67523d', accent: '#9d784c' },
  { id: 'nord', name: 'Nord', bg: '#2e3440', ink: '#eceff4', accent: '#88c0d0' },
];
export function SettingsModal({
  settings,
  setSettings,
  onClose,
  notify,
}: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  onClose: () => void;
  notify: (s: string) => void;
}) {
  const [tab, setTab] = useState('appearance'),
    [css, setCSS] = useState(settings.customCSS),
    [error, setError] = useState('');
  return (
    <Modal
      title="Make yourself at home."
      subtitle="A space that works the way you think."
      onClose={onClose}
      wide
    >
      <div className="settings-tabs">
        {[
          { id: 'appearance', name: 'Appearance', icon: Palette },
          { id: 'editor', name: 'Editor', icon: FileText },
          { id: 'exports', name: 'Export defaults', icon: Download },
        ].map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <t.icon size={15} />
            {t.name}
          </button>
        ))}
      </div>
      <div className="settings-body">
        {tab === 'appearance' && (
          <>
            <label className="field-label">A DIFFERENT KIND OF ATMOSPHERE</label>
            <div className="theme-grid">
              {themes.map((t) => (
                <button
                  key={t.id}
                  className={`theme-option ${settings.theme === t.id ? 'selected' : ''}`}
                  onClick={() => setSettings({ ...settings, theme: t.id })}
                >
                  <div className="theme-preview" style={{ background: t.bg, color: t.ink }}>
                    <div style={{ background: t.accent }} />
                    <span>Aa</span>
                    <i style={{ background: t.ink }} />
                    <i style={{ background: t.ink }} />
                    <i style={{ background: t.accent }} />
                  </div>
                  <span>
                    {t.name}
                    {settings.theme === t.id && <Check size={13} />}
                  </span>
                </button>
              ))}
            </div>
            <div className="css-heading">
              <div>
                <h3>Custom CSS studio</h3>
                <p>A little more you. Styles only apply to the note canvas.</p>
              </div>
              <label className="secondary-button">
                <Upload size={13} /> Upload .css
                <input
                  type="file"
                  accept=".css,text/css"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      if (f.size > 100000) {
                        setError('Stylesheet must be smaller than 100 KB.');
                        return;
                      }
                      setCSS(await f.text());
                    }
                  }}
                />
              </label>
            </div>
            <textarea
              className="css-editor"
              value={css}
              onChange={(e) => setCSS(e.target.value)}
              aria-label="Custom CSS"
              spellCheck={false}
              placeholder={
                '/* Your canvas, your rules. Safely scoped. */\nh2 { color: #397f70; }\nblockquote { border-radius: 12px; }'
              }
            />
            <div className="css-footer">
              <span>
                <ShieldCheck size={13} /> Scoped & validated. No external resources.
              </span>
              <button
                className="secondary-button"
                onClick={() => {
                  try {
                    sanitizeCSS(css);
                    setSettings({ ...settings, customCSS: css });
                    setError('');
                    notify('Your canvas has a fresh look.');
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Apply styles
              </button>
            </div>
            {error && <p className="error-text">{error}</p>}
          </>
        )}
        {tab === 'editor' && (
          <>
            <label className="field-label">YOUR WRITING EXPERIENCE</label>
            <div className="setting-row">
              <div>
                <strong>Note typeface</strong>
                <p>Choose the texture of your words.</p>
              </div>
              <Select
                aria-label="Note typeface"
                value={settings.editorFont}
                onChange={(e) =>
                  setSettings({ ...settings, editorFont: e.target.value as 'serif' | 'sans' })
                }
              >
                <option value="serif">Editorial serif</option>
                <option value="sans">Modern sans</option>
              </Select>
            </div>
            <label className="setting-row">
              <div>
                <strong>Spell checking</strong>
                <p>Let your browser lend a hand.</p>
              </div>
              <input
                type="checkbox"
                checked={settings.spellcheck}
                onChange={(e) => setSettings({ ...settings, spellcheck: e.target.checked })}
              />
            </label>
            <div className="settings-tip">
              <Command size={20} />
              <div>
                <strong>A few quiet shortcuts</strong>
                <p>
                  Ctrl / ⌘ K — Find anything
                  <br />
                  Ctrl / ⌘ N — A fresh note
                  <br />
                  Ctrl / ⌘ F — Find in this note
                  <br />
                  Type / — Insert a block
                  <br />
                  Type [[ — Link your thinking
                </p>
              </div>
            </div>
          </>
        )}
        {tab === 'exports' && (
          <>
            <label className="field-label">START EVERY EXPORT YOUR WAY</label>
            <ExportCheckboxes
              value={settings.exportOptions}
              onChange={(exportOptions) => setSettings({ ...settings, exportOptions })}
            />
            <p className="settings-description">
              These preferences are saved on this device. You can always change them for an
              individual export.
            </p>
          </>
        )}
      </div>
      <div className="modal-footer">
        <a className="text-link" href="/installer-preview/" target="_blank" rel="noreferrer">
          <Monitor size={14} /> Preview Windows setup <ArrowUpRight size={12} />
        </a>
        <button className="primary-button" onClick={onClose}>
          All set <Check size={14} />
        </button>
      </div>
    </Modal>
  );
}
export function SearchModal({
  notes,
  onOpen,
  onClose,
}: {
  notes: Note[];
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const results = notes.filter(
    (n) =>
      !n.deletedAt &&
      [n.title, n.content, ...n.tags].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Modal title="Find a little inspiration." onClose={onClose}>
      <div className="global-search-input">
        <Search size={19} />
        <input
          autoFocus
          placeholder="Search notes, code, #tags, anything…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <kbd>esc</kbd>
      </div>
      <label className="field-label">
        {query ? `${results.length} MATCHING NOTES` : 'YOUR NOTES'}
      </label>
      <div className="search-results">
        {results.map((n) => (
          <button
            key={n.id}
            onClick={() => {
              onOpen(n.id);
              onClose();
            }}
          >
            <span className="search-result-icon">
              <FileText size={19} />
            </span>
            <div>
              <strong>{n.title}</strong>
              <p>{n.content.replace(/[>#*`\n]/g, ' ').slice(0, 100)}</p>
              <small>{n.tags.map((t) => '#' + t).join('  ')}</small>
            </div>
            <ChevronRight size={15} />
          </button>
        ))}
        {!results.length && (
          <div className="empty-state">No notes yet. Try a different thought.</div>
        )}
      </div>
      <div className="search-footer">
        <ShieldCheck size={13} /> A private search. Nothing leaves this device.
      </div>
    </Modal>
  );
}
export function HistoryModal({
  note,
  onRestore,
  onClose,
}: {
  note: Note;
  onRestore: (n: Note) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Snapshot[]>([]),
    [selected, setSelected] = useState<Snapshot | null>(null);
  useEffect(() => {
    db.snapshots
      .where('noteId')
      .equals(note.id)
      .reverse()
      .sortBy('createdAt')
      .then((v) => {
        v.reverse();
        setItems(v);
        setSelected(v[0] ?? null);
      });
  }, [note.id]);
  const diff = selected ? diffLines(selected.content, note.content) : [];
  return (
    <Modal
      title="Every thought has a history."
      subtitle="Automatic local snapshots. Come back to an earlier idea."
      onClose={onClose}
      wide
    >
      <div className="history-layout">
        <div className="history-list">
          {items.map((s) => (
            <button
              key={s.id}
              className={selected?.id === s.id ? 'active' : ''}
              onClick={() => setSelected(s)}
            >
              <Clock size={15} />
              <div>
                <strong>
                  {new Date(s.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </strong>
                <small>
                  {new Date(s.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                  · {s.content.length} characters
                </small>
              </div>
            </button>
          ))}
          {!items.length && (
            <p className="empty-state">A snapshot is saved after you begin editing.</p>
          )}
        </div>
        <div className="diff-preview">
          <div className="diff-legend">
            <span>− Saved version</span>
            <span>+ Current version</span>
          </div>
          <pre>
            {diff.map((part, i) => (
              <span
                key={i}
                className={part.added ? 'diff-added' : part.removed ? 'diff-removed' : ''}
              >
                {part.value}
              </span>
            ))}
          </pre>
        </div>
      </div>
      <div className="modal-footer">
        <span>
          <ShieldCheck size={13} /> Stored only on your device.
        </span>
        <button
          className="primary-button"
          disabled={!selected}
          onClick={() => {
            if (selected) {
              onRestore({ ...selected.note, updatedAt: Date.now() });
              onClose();
            }
          }}
        >
          <RotateCcw size={14} /> Restore this version
        </button>
      </div>
    </Modal>
  );
}
export function TrashModal({notes,onRestore,onDelete,onClose}:{notes:Note[];onRestore:(ids:string[])=>void;onDelete:(ids:string[])=>Promise<void>;onClose:()=>void}){
  const askDialog=useDialog();
  const [selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false);
  const trashed=notes.filter(note=>note.deletedAt),ids=trashed.map(note=>note.id),chosen=selected.filter(id=>ids.includes(id));
  const remove=async(targets:string[])=>{
    if(!targets.length||busy)return;
    const message=targets.length===1?`“${trashed.find(note=>note.id===targets[0])?.title}” and its history will be deleted from this device. This cannot be undone.`:`${targets.length} notes and their histories will be permanently deleted from this device. This cannot be undone.`;
    if(!await askDialog({title:targets.length===1?'Delete note permanently?':'Delete notes permanently?',message,confirmLabel:'Delete permanently',danger:true}))return;
    setBusy(true);try{await onDelete(targets);setSelected(current=>current.filter(id=>!targets.includes(id)));}finally{setBusy(false);}
  };
  const restore=(targets:string[])=>{onRestore(targets);setSelected(current=>current.filter(id=>!targets.includes(id)));};
  return <Modal title="Room for second thoughts." subtitle="Select notes to restore or permanently delete. Deleted notes stay here for 30 days." onClose={onClose}>
    {!!trashed.length&&<div className="trash-bulk-toolbar"><label><input type="checkbox" aria-label="Select all trashed notes" checked={chosen.length===ids.length} onChange={event=>setSelected(event.target.checked?ids:[])}/>{chosen.length?`${chosen.length} selected`:`${ids.length} notes`}</label><button className="secondary-button" disabled={!chosen.length||busy} onClick={()=>restore(chosen)}>Restore selected</button><button className="secondary-button danger" disabled={!chosen.length||busy} onClick={()=>void remove(chosen)}>Delete selected</button></div>}
    <div className="trash-list">{trashed.map(note=><div className={`trash-item ${chosen.includes(note.id)?'selected':''}`} key={note.id}><input type="checkbox" aria-label={`Select ${note.title}`} checked={chosen.includes(note.id)} onChange={event=>setSelected(current=>event.target.checked?[...current,note.id]:current.filter(id=>id!==note.id))}/><FileText size={20}/><div><strong>{note.title}</strong><small>{Math.max(0,30-Math.floor((Date.now()-note.deletedAt!)/86400000))} days remaining</small></div><button className="icon-button" title="Restore note" disabled={busy} onClick={()=>restore([note.id])}><RotateCcw size={16}/></button><button className="icon-button danger" title="Delete permanently" disabled={busy} onClick={()=>void remove([note.id])}><Trash2 size={16}/></button></div>)}{!trashed.length&&<div className="empty-trash"><Trash2 size={30}/><h3>A clean slate.</h3><p>No notes in the trash.</p></div>}</div>
    {!!trashed.length&&<div className="trash-all-actions"><button className="secondary-button" disabled={busy} onClick={()=>restore(ids)}><RotateCcw size={15}/>Restore all</button><button className="secondary-button danger" disabled={busy} onClick={()=>void remove(ids)}><Trash2 size={15}/>Delete all</button></div>}
    <div className="search-footer"><ShieldCheck size={13}/>{busy?'Deleting notes…':'Notes are automatically removed after 30 days.'}</div>
  </Modal>;
}
