import { SoundToggle } from "@/components/site/SoundToggle";
import { PalettePicker } from "./PalettePicker";
import { StorageUsage } from "./StorageUsage";
import { useEffect, useState } from "react";
import { Check, ChevronDown, Keyboard, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { ShortcutsModal } from "./ShortcutsModal";
import {
  BUILTIN_THEMES,
  COLUMNS,
  type ColumnKey,
  type Config,
  type ThemeName,
} from "@/types/board";
import { DEFAULT_CONFIG, getContrastColor } from "@/lib/board-helpers";
import { Dropdown } from "@/components/common/Dropdown";

interface SettingsModalProps {
  config: Config;
  onTheme: (theme: ThemeName) => void;
  onColorTheme: (id: string) => void;
  onColumnColor: (col: ColumnKey, color: string) => void;
  onTagColors: (name: string, color: string, textColor: string) => void;
  onBackground: (dataUrl: string | null) => void;
  onShortcuts: (shortcuts: Record<string, string>, enabled?: boolean) => void;
  onClose: () => void;
}

/** Tag names are immutable here — only colors can be edited. */
function TagEditor({
  config,
  onTagColors,
}: {
  config: Config;
  onTagColors: (name: string, color: string, textColor: string) => void;
}) {
  const tags = config.allTags;
  const [selected, setSelected] = useState(tags[0]?.name ?? "");
  const current = tags.find((t) => t.name === selected) ?? tags[0];
  const [color, setColor] = useState(current?.color ?? "#5b8def");
  const [textColor, setTextColor] = useState(current?.textColor ?? "#ffffff");

  useEffect(() => {
    if (!current) return;
    setColor(current.color);
    setTextColor(current.textColor);
  }, [current?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!tags.length) {
    return <p className="text-xs text-muted-foreground">No tags yet — create one from a note.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <Dropdown
        label="Tag to edit"
        value={selected}
        options={tags.map((t) => ({ value: t.name, label: t.name }))}
        onChange={setSelected}
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-elevated px-3 py-2">
          <span className="text-sm font-semibold">Tag color</span>
          <input
            type="color"
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setTextColor(getContrastColor(e.target.value));
            }}
            className="h-9 w-16 rounded-md border border-input bg-card p-1"
          />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-elevated px-3 py-2">
          <span className="text-sm font-semibold">Text color</span>
          <input
            type="color"
            value={textColor}
            onChange={(e) => setTextColor(e.target.value)}
            className="h-9 w-16 rounded-md border border-input bg-card p-1"
          />
        </label>
      </div>

      <div className="grid place-items-center rounded-xl border border-border bg-elevated py-5">
        <span
          style={{ backgroundColor: color, color: textColor }}
          className="rounded-full px-4 py-1.5 text-sm font-bold"
        >
          {current?.name}
        </span>
      </div>

      <button
        className="btn-primary self-start"
        onClick={() => current && onTagColors(current.name, color, textColor)}
      >
        Apply to all tasks
      </button>
    </div>
  );
}

export const SettingsModal = ({
  config,
  onTheme,
  onColorTheme,
  onColumnColor,
  onTagColors,
  onBackground,
  onShortcuts,
  onClose,
}: SettingsModalProps) => {
  const [showKeys, setShowKeys] = useState(false);

  return (
    <>
      <Modal
        title="Settings"
        onClose={onClose}
        baseWidth={520}
        sizeKey="settings"
        footer={
          <button className="btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Theme
            </h3>
            <Dropdown
              label="Mode"
              value={config.theme}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={onTheme}
            />
            <PalettePicker value={config.colorTheme ?? "slate"} onChange={onColorTheme} />
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold">Sounds</h3>
            <div className="flex items-center gap-3">
              <SoundToggle className="icon-button" />
              <span>Interaction & event sounds</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Quiet original sounds for controls, saves, deleting, restoring and errors. No typing
              sounds.
            </p>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Keyboard
            </h3>
            <button className="btn-ghost self-start" onClick={() => setShowKeys(true)}>
              <Keyboard size={14} /> Keyboard shortcuts
            </button>
            {config.background ? (
              <button className="btn-ghost self-start" onClick={() => onBackground(null)}>
                <Trash2 size={14} /> Remove old background image
              </button>
            ) : null}
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Status colors
            </h3>
            <div className="flex flex-col gap-2">
              {COLUMNS.map((c) => (
                <label
                  key={c.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-elevated px-3 py-2"
                >
                  <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                    <span
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: config.colColors[c.key] }}
                    />
                    <span className="truncate">{c.label}</span>
                  </span>
                  <input
                    type="color"
                    value={config.colColors[c.key]}
                    onChange={(e) => onColumnColor(c.key, e.target.value)}
                    aria-label={`${c.label} color`}
                    className="h-9 w-16 shrink-0 rounded-md border border-input bg-card p-1"
                  />
                </label>
              ))}
            </div>
            <button
              className="btn-ghost self-start"
              onClick={() =>
                COLUMNS.forEach((c) => onColumnColor(c.key, DEFAULT_CONFIG.colColors[c.key]))
              }
            >
              Reset status colors
            </button>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Edit tags
            </h3>
            <TagEditor config={config} onTagColors={onTagColors} />
          </section>
          <StorageUsage />
        </div>
      </Modal>

      {showKeys ? (
        <ShortcutsModal config={config} onSave={onShortcuts} onClose={() => setShowKeys(false)} />
      ) : null}
    </>
  );
};
