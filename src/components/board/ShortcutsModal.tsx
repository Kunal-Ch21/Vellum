/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Modal } from "./Modal";
import type { Config } from "@/types/board";
import {
  DEFAULT_SHORTCUTS,
  SHORTCUT_ACTIONS,
  comboFromEvent,
  normalizeShortcuts,
} from "@/lib/shortcuts";

interface ShortcutsModalProps {
  config: Config;
  onSave: (shortcuts: Record<string, string>, enabled?: boolean) => void;
  onClose: () => void;
}

export const ShortcutSettings = ({
  config,
  onSave,
  query = "",
}: {
  config: Config;
  onSave: ShortcutsModalProps["onSave"];
  query?: string;
}) => {
  const [keys, setKeys] = useState<Record<string, string>>(normalizeShortcuts(config.shortcuts));
  const [enabled, setEnabled] = useState(config.shortcutsEnabled);
  const [recording, setRecording] = useState<string | null>(null);

  useEffect(() => {
    if (!recording) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === "Escape") return setRecording(null);
      const combo = comboFromEvent(e);
      if (!combo) return;
      setKeys((prev) => {
        const next = { ...prev };
        // A combo can only belong to one action; clear any previous owner.
        Object.keys(next).forEach((k) => {
          if (next[k] === combo) next[k] = "";
        });
        next[recording] = combo;
        return next;
      });
      setRecording(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording]);

  const [saved, setSaved] = useState(false);
  useEffect(() => setSaved(false), [keys, enabled]);
  const needle = query.trim().toLowerCase();
  const actions = SHORTCUT_ACTIONS.filter(
    (a) =>
      !needle ||
      ("keyboard shortcuts hotkeys enable customize " + a.label + " " + (keys[a.id] ?? ""))
        .toLowerCase()
        .includes(needle),
  );
  return (
    <div className="flex flex-col gap-3" data-shortcut-recording={recording ? "" : undefined}>
      <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-elevated px-3 py-2">
        <span className="min-w-0">
          <span className="block text-sm font-semibold">Enable keyboard shortcuts</span>
          <span className="block text-xs text-muted-foreground">
            Work while the board is open. Single keys are ignored while typing.
          </span>
        </span>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="size-4 shrink-0 accent-[var(--color-primary)]"
        />
      </label>

      <div className={`flex flex-col gap-1.5 ${enabled ? "" : "opacity-50"}`}>
        {actions.map((a) => (
          <div
            key={a.id}
            className="shortcut-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-3 py-2"
          >
            <span className="truncate text-sm font-semibold">{a.label}</span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                disabled={!enabled}
                onClick={() => setRecording(recording === a.id ? null : a.id)}
                className={`min-w-24 rounded-md border px-2 py-1 font-mono text-xs ${
                  recording === a.id
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-elevated"
                }`}
                aria-label={`Change shortcut: ${a.label}`}
                title="Click, then press the new key combination"
              >
                {recording === a.id ? "Press keys…" : keys[a.id] || "Not set"}
              </button>
              <button
                disabled={!enabled || !keys[a.id]}
                onClick={() => setKeys((p) => ({ ...p, [a.id]: "" }))}
                className="rounded-md px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        Click a combination, then press new keys (for example Ctrl+Shift+K). Press Esc to cancel.
      </p>
      <button className="btn-ghost self-start" onClick={() => setKeys({ ...DEFAULT_SHORTCUTS })}>
        <RotateCcw size={14} /> Restore defaults
      </button>
      {!actions.length && (
        <p role="status" className="text-sm text-muted-foreground">
          No matching shortcut actions.
        </p>
      )}
      <div className="flex items-center gap-3">
        <button
          className="btn-primary"
          onClick={() => {
            onSave(keys, enabled);
            setSaved(true);
          }}
        >
          Save shortcuts
        </button>
        {saved && (
          <span role="status" className="text-xs text-muted-foreground">
            Shortcuts saved
          </span>
        )}
      </div>
    </div>
  );
};
export const ShortcutsModal = ({ config, onSave, onClose }: ShortcutsModalProps) => (
  <Modal title="Keyboard shortcuts" onClose={onClose} baseWidth={520} sizeKey="shortcuts">
    <ShortcutSettings
      config={config}
      onSave={(keys, enabled) => {
        onSave(keys, enabled);
        onClose();
      }}
    />
  </Modal>
);
