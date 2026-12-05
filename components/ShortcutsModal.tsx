'use client';
import { useState } from 'react';
import { Keyboard, Search, Command } from 'lucide-react';
import { Modal } from './Modals';
import { shortcuts } from '@/lib/shortcuts';
export default function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const filtered = shortcuts.filter((s) =>
    (s.label + ' ' + s.group).toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Modal
      title="Stay in your flow."
      subtitle="A shortcut for almost everything. Less reaching, more creating."
      onClose={onClose}
      wide
    >
      <div className="shortcut-search">
        <Search size={16} />
        <input
          autoFocus
          aria-label="Search keyboard shortcuts"
          placeholder="Find a shortcut…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Keyboard size={17} />
      </div>
      <div className="shortcuts-grid">
        {Array.from(new Set(filtered.map((s) => s.group))).map((group) => (
          <section key={group}>
            <h3>{group}</h3>
            {filtered
              .filter((s) => s.group === group)
              .map((s) => (
                <div className="shortcut-row" key={s.id}>
                  <span>{s.label}</span>
                  <span>
                    {s.keys.split('+').map((key, i) => (
                      <kbd key={i}>{key === 'Mod' ? 'Ctrl / ⌘' : key}</kbd>
                    ))}
                  </span>
                </div>
              ))}
          </section>
        ))}
      </div>
      {!filtered.length && <p className="empty-state">No shortcuts found.</p>}
      <div className="shortcut-notes">
        <Command size={16} />
        <p>
          <strong>Your keyboard, your pace.</strong> Ctrl on Windows/Linux, ⌘ on macOS. Escape
          closes menus and exits note fullscreen. Type <kbd>/</kbd> for blocks or <kbd>[[</kbd> for
          wiki links. Some shortcuts may be reserved by your browser or OS; every action remains
          available through the interface.
        </p>
      </div>
    </Modal>
  );
}
