import { WorkspaceSettings, UpdateSettings } from "./WorkspaceSettings";
import { UISoundVolume } from "@/components/site/SoundToggle";
import { Sun, Moon } from "lucide-react";
import { SoundToggle } from "@/components/site/SoundToggle";
import { PalettePicker } from "./PalettePicker";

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
        Apply to all notes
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
  const [tab, setTab] = useState("all");

  return (
    <>
      <Modal
        title="Settings"
        onClose={onClose}
        baseWidth={880}
        sizeKey="settings-v25"
        fixedHeight={720}
        footer={
          <button className="btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <div className="settings-layout" data-active={tab}>
          <nav aria-label="Settings sections">
            {[
              ["all", "All"],
              ["theme", "Theme"],
              ["keys", "Keyboard shortcuts"],
              ["info", "Info & Update"],
            ].map(([id, label]) => (
              <button
                key={id}
                className="btn-ghost"
                aria-current={tab === id ? "page" : undefined}
                onClick={() => setTab(id!)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="settings-sections flex flex-col gap-6">
            <section data-settings="theme" className="flex flex-col gap-2">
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
              <div className="settings-palette-row">
                <button
                  className="icon-button"
                  aria-label="Toggle light/dark mode"
                  onClick={() => onTheme(config.theme === "dark" ? "light" : "dark")}
                >
                  {config.theme === "dark" ? <Moon size={18} /> : <Sun size={18} />}
                </button>
                <PalettePicker value={config.colorTheme ?? "slate"} onChange={onColorTheme} />
              </div>
            </section>
            <section data-settings="theme" className="flex flex-col gap-2">
              <h3 className="font-bold">Sounds</h3>
              <div className="flex items-center gap-3">
                <SoundToggle className="icon-button" />
                <span>Interaction & event sounds</span>
              </div>
              <UISoundVolume />
              <p className="text-xs text-muted-foreground">
                Original sounds for controls, saves, deleting, restoring and errors. No typing
                sounds.
              </p>
            </section>

            <section data-settings="keys" className="flex flex-col gap-2">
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

            <section data-settings="theme" className="flex flex-col gap-2">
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

            <section data-settings="theme" className="flex flex-col gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Edit tags
              </h3>
              <TagEditor config={config} onTagColors={onTagColors} />
            </section>

            <div data-settings="info">
              <WorkspaceSettings />
              <UpdateSettings />
            </div>
            <section data-settings="theme">
              <h3>Reading comfort</h3>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  defaultChecked={localStorage.getItem("vellum:reduce-motion") === "true"}
                  onChange={(e) => {
                    localStorage.setItem("vellum:reduce-motion", String(e.target.checked));
                    document.documentElement.dataset["reduceMotion"] = String(e.target.checked);
                  }}
                />
                Reduce interface motion
              </label>
              <label>
                Reading width{" "}
                <select
                  defaultValue={localStorage.getItem("vellum:reader-width") ?? "1100"}
                  onChange={(e) => {
                    localStorage.setItem("vellum:reader-width", e.target.value);
                    document.documentElement.style.setProperty(
                      "--reader-width",
                      e.target.value + "px",
                    );
                  }}
                >
                  <option value="780">Focused</option>
                  <option value="1100">Comfortable</option>
                  <option value="1800">Wide</option>
                </select>
              </label>
              <label>
                Text size{" "}
                <select
                  defaultValue={localStorage.getItem("vellum:text-size") ?? "16"}
                  onChange={(e) => {
                    localStorage.setItem("vellum:text-size", e.target.value);
                    document.documentElement.style.setProperty(
                      "--note-text-size",
                      e.target.value + "px",
                    );
                  }}
                >
                  {[14, 16, 18, 20].map((n) => (
                    <option key={n} value={n}>
                      {n}px
                    </option>
                  ))}
                </select>
              </label>
            </section>
          </div>
        </div>
      </Modal>

      {showKeys ? (
        <ShortcutsModal config={config} onSave={onShortcuts} onClose={() => setShowKeys(false)} />
      ) : null}
    </>
  );
};
