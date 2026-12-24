import { ColorPicker } from "@/components/common/ColorPicker";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { VERSION } from "@/lib/version";
import { hasNativeUI } from "@/lib/native-ui";
import { isAndroidApp } from "@/lib/android-storage";
import { PALETTES } from "@/lib/palettes";
import { SHORTCUT_ACTIONS } from "@/lib/shortcuts";
import { WorkspaceSettings, UpdateSettings } from "./WorkspaceSettings";
import { UISoundVolume } from "@/components/site/SoundToggle";
import { Sun, Moon } from "lucide-react";
import { SoundToggle } from "@/components/site/SoundToggle";
import { PalettePicker } from "./PalettePicker";

import { useEffect, useState, useRef, useLayoutEffect } from "react";
import { Search, X, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { ShortcutSettings } from "./ShortcutsModal";
import { COLUMNS, type ColumnKey, type Config, type ThemeName } from "@/types/board";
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
          <ColorPicker
            label="Tag color"

            value={color}
            onChange={(color) => {
              setColor(color);
              setTextColor(getContrastColor(color));
            }}
            className="h-9 w-16 rounded-md border border-input bg-card p-1"
          />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-elevated px-3 py-2">
          <span className="text-sm font-semibold">Text color</span>
          <ColorPicker
            label="Text color"

            value={textColor}
            onChange={(color) => setTextColor(color)}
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
  const [query, setQuery] = useState("");
  const [readerWidth, setReaderWidth] = useState(
    () => localStorage.getItem("vellum:reader-width") ?? "1100",
  );
  const [readerSize, setReaderSize] = useState(
    () => localStorage.getItem("vellum:text-size") ?? "16",
  );
  const layout = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState("all");

  useLayoutEffect(() => {
    const scroll = layout.current?.querySelector(".settings-sections");
    if (scroll) scroll.scrollTop = 0;
  }, [tab, query]);
  const needle = query.trim().toLowerCase();
  const show = (group: string, words: string) =>
    needle ? words.toLowerCase().includes(needle) : tab === "all" || tab === group;
  return (
    <>
      <Modal
        title="Settings"
        onClose={onClose}
        baseWidth={880}
        sizeKey="settings-v26"
        fixedHeight={720}
        footer={
          <button className="btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <div className="settings-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search all settings…"
            aria-label="Search settings"
          />
          {query && (
            <button
              className="icon-button"
              aria-label="Clear settings search"
              onClick={() => setQuery("")}
            >
              <X size={15} />
            </button>
          )}
        </div>
        {needle && (
          <p className="settings-search-caption" role="status">
            Search results across all settings
          </p>
        )}
        <div ref={layout} className="settings-layout" data-active={needle ? "search" : tab}>
          <nav aria-label="Settings sections">
            {[
              ["all", "All"],
              ["theme", "Theme"],
              ...(hasNativeUI()
                ? [
                    ["info", "Info & Update"],
                    ["keys", "Keyboard shortcuts"],
                  ]
                : [
                    ["keys", "Keyboard shortcuts"],
                    ["info", "Info & Update"],
                  ]),
            ].map(([id, label]) => (
              <button
                key={id}
                className="btn-ghost"
                aria-current={tab === id ? "page" : undefined}
                onClick={() => {
                  setTab(id!);
                  setQuery("");
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="settings-sections flex flex-col gap-6">
            <section
              data-settings="theme"
              hidden={
                !show(
                  "theme",
                  "theme appearance mode light dark color palette " +
                    PALETTES.map((p) => p.name).join(" "),
                )
              }
              className="flex flex-col gap-2"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Theme
              </h3>
              <div className="settings-mode-row">
                <span>
                  <strong>Appearance</strong>
                  <small>{config.theme === "dark" ? "Dark" : "Light"} mode</small>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.theme === "dark"}
                  className="settings-mode-switch"
                  aria-label="Dark mode"
                  onClick={() => onTheme(config.theme === "dark" ? "light" : "dark")}
                >
                  <Sun size={16} aria-hidden="true" />
                  <Moon size={16} aria-hidden="true" />
                  <span className="settings-mode-thumb" aria-hidden="true">
                    {config.theme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
                  </span>
                </button>
              </div>
              <div className="settings-palette-row">
                <PalettePicker value={config.colorTheme ?? "slate"} onChange={onColorTheme} />
              </div>
            </section>
            <section
              data-settings="theme"
              hidden={!show("theme", "sounds audio interaction event volume mute preview")}
              className="flex flex-col gap-2"
            >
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

            <section
              data-settings="keys"
              hidden={
                !show(
                  "keys",
                  "keyboard shortcuts hotkeys enable customize " +
                    SHORTCUT_ACTIONS.map((a) => a.label + " " + config.shortcuts[a.id]).join(" "),
                )
              }
              className="flex flex-col gap-3"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Keyboard shortcuts
              </h3>
              <ShortcutSettings config={config} onSave={onShortcuts} query={query} />
            </section>

            <section
              data-settings="theme"
              hidden={!show("theme", "status colors to do in progress done reset defaults")}
              className="flex flex-col gap-2"
            >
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
                    <ColorPicker
                      value={config.colColors[c.key]}
                      onChange={(color) => onColumnColor(c.key, color)}
                      label={`${c.label} color`}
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

            <section
              data-settings="theme"
              hidden={
                !show(
                  "theme",
                  "edit tags color text " + config.allTags.map((t) => t.name).join(" "),
                )
              }
              className="flex flex-col gap-2"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Edit tags
              </h3>
              <TagEditor config={config} onTagColors={onTagColors} />
            </section>

            <div
              data-settings="info"
              hidden={
                !show(
                  "info",
                  "notes folder primary storage workspace nlm vlm normal files files sharing backup reconnect choose change destination",
                )
              }
            >
              <WorkspaceSettings />
            </div>
            <div
              data-settings="info"
              hidden={
                !show(
                  "info",
                  `info update updates version build auto check automatically download install Vellum ${VERSION}`,
                )
              }
            >
              <UpdateSettings />
            </div>
            <section
              data-settings="theme"
              hidden={
                !show(
                  "theme",
                  "reading comfort width text size font focused comfortable wide reduce interface motion background image",
                )
              }
            >
              <h3>Reading comfort</h3>
              {config.background && (
                <button className="btn-ghost" onClick={() => onBackground(null)}>
                  <Trash2 size={14} />
                  Remove old background image
                </button>
              )}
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
              <div className="reading-comfort-controls">
                <div>
                  <span className="reading-control-label">Reading width</span>
                  <p>Choose how far each line travels.</p>
                  <Dropdown
                    label="Reading width"
                    value={readerWidth}
                    options={[
                      { value: "780", label: "Focused", hint: "Short, easy-to-follow lines" },
                      { value: "1100", label: "Comfortable", hint: "Balanced document width" },
                      { value: "1800", label: "Wide", hint: "More room for tables and code" },
                    ]}
                    onChange={(value) => {
                      setReaderWidth(value);
                      localStorage.setItem("vellum:reader-width", value);
                      document.documentElement.style.setProperty("--reader-width", value + "px");
                    }}
                  />
                </div>
                <div>
                  <span className="reading-control-label">Text size</span>
                  <p>Adjust note text without zooming the UI.</p>
                  <Dropdown
                    label="Text size"
                    value={readerSize}
                    options={[
                      { value: "14", label: "Small · 14 px" },
                      { value: "16", label: "Default · 16 px" },
                      { value: "18", label: "Large · 18 px" },
                      { value: "20", label: "Extra large · 20 px" },
                    ]}
                    onChange={(value) => {
                      setReaderSize(value);
                      localStorage.setItem("vellum:text-size", value);
                      document.documentElement.style.setProperty("--note-text-size", value + "px");
                    }}
                  />
                </div>
              </div>
            </section>
            <SettingsEmpty query={query} />
          </div>
        </div>
      </Modal>
    </>
  );
};

function SettingsEmpty({ query }: { query: string }) {
  return query.trim() ? (
    <p className="settings-empty" role="status">
      No settings match “{query}”. Try theme, volume, folder, updates or a shortcut action.
    </p>
  ) : null;
}
