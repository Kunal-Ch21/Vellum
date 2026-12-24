import { ColorPicker } from "@/components/common/ColorPicker";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createPortal } from "react-dom";
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { handleMenuKeys } from "@/lib/menu-navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X, Search } from "lucide-react";
import type { Tag } from "@/types/board";
import { getContrastColor } from "@/lib/board-helpers";

interface TagPickerProps {
  tags: Tag[];
  allTags: Tag[];
  onChange: (tags: Tag[]) => void;
  /** Registers a tag globally; reports whether that name already existed. */
  onAddTag: (tag: Tag) => { exists: boolean; tag: Tag };
}

export const TagPicker = ({ tags, allTags, onChange, onAddTag }: TagPickerProps) => {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [color, setColor] = useState("#5b8def");
  const [textColor, setTextColor] = useState("#ffffff");
  const ref = useRef<HTMLDivElement>(null);

  const trigger = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    setCreating(false);
    setQuery("");
  };
  const { style, ready } = useAnchoredMenu(open, trigger, popup, close, 288, 420, "right");

  useEffect(() => {
    if (!open || !ready) return;
    const frame = requestAnimationFrame(() =>
      (creating ? nameRef : searchRef).current?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [open, creating, ready]);
  const available = useMemo(
    () => allTags.filter((t) => !tags.some((x) => x.name === t.name)),
    [allTags, tags],
  );

  const search = query.trim().toLowerCase();
  const matches = useMemo(
    () => available.filter((tag) => tag.name.toLowerCase().includes(search)),
    [available, search],
  );
  const existingQuery = allTags.find((tag) => tag.name.toLowerCase() === search);
  const queryAvailable = !!search && !existingQuery;
  const startCreating = () => {
    setName(query.trim());
    setCreating(true);
  };
  const trimmed = name.trim();
  const duplicate = useMemo(
    () => allTags.find((t) => t.name.toLowerCase() === trimmed.toLowerCase()) ?? null,
    [allTags, trimmed],
  );
  const canCreate = !!trimmed && !duplicate;

  const attach = (tag: Tag) => {
    if (!tags.some((t) => t.name === tag.name)) onChange([...tags, tag]);
  };

  const reset = () => {
    setName("");
    setColor("#5b8def");
    setTextColor("#ffffff");
    setCreating(false);
  };

  const create = () => {
    if (!canCreate) return;
    const { tag } = onAddTag({ name: trimmed, color, textColor });
    attach(tag);
    reset();
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag) => (
          <span
            key={tag.name}
            style={{ backgroundColor: tag.color, color: tag.textColor }}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
          >
            {tag.name}
            <button
              type="button"
              onClick={() => onChange(tags.filter((t) => t.name !== tag.name))}
              aria-label={`Remove ${tag.name}`}
              className="opacity-70 transition-opacity hover:opacity-100"
            >
              <X size={12} />
            </button>
          </span>
        ))}

        <div
          ref={ref}
          className="relative"
          onKeyDown={(e) => {
            if (open) handleMenuKeys(e, popup.current, trigger.current, close);
            else if (e.target === trigger.current && ["ArrowDown", "ArrowUp"].includes(e.key)) {
              e.preventDefault();
              e.stopPropagation();
              setOpen(true);
            }
          }}
        >
          <button
            type="button"
            onClick={() => {
              if (!open) {
                setQuery("");
                setCreating(false);
              }
              setOpen((o) => !o);
            }}
            ref={trigger}
            aria-expanded={open}
            aria-label="Add tag"
            title="Add tag"
            className="grid size-7 place-items-center rounded-full border border-dashed border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            <Plus size={14} />
          </button>

          {open
            ? createPortal(
                <div
                  ref={popup}
                  role="group"
                  aria-label="Tag options"
                  data-keyboard-menu
                  style={style}
                  className="z-[130] overflow-y-auto rounded-xl border border-border bg-popover p-2 shadow-float"
                >
                  {creating ? (
                    <div className="flex flex-col gap-3 p-1">
                      <div className="flex flex-col gap-1">
                        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                          Tag name
                        </span>
                        <input
                          ref={nameRef}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. design"
                          className="field h-9"
                        />
                        {duplicate ? (
                          <div className="flex flex-col gap-1.5 pt-1">
                            <p className="text-xs font-semibold text-destructive">
                              A tag named “{duplicate.name}” already exists.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                attach(duplicate);
                                reset();
                                setOpen(false);
                              }}
                              className="btn-ghost h-8 self-start px-2 text-xs"
                            >
                              Use the existing tag
                            </button>
                          </div>
                        ) : null}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex items-center justify-between gap-2 rounded-lg border border-border px-2 py-1.5">
                          <span className="text-xs font-semibold">Tag color</span>
                          <ColorPicker
                            value={color}
                            onChange={(color) => {
                              setColor(color);
                              setTextColor(getContrastColor(color));
                            }}
                            label="Tag color"
                            className="h-7 w-10 rounded border border-input bg-elevated p-0.5"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 rounded-lg border border-border px-2 py-1.5">
                          <span className="text-xs font-semibold">Text</span>
                          <ColorPicker
                            value={textColor}
                            onChange={(color) => setTextColor(color)}
                            label="Text color"
                            className="h-7 w-10 rounded border border-input bg-elevated p-0.5"
                          />
                        </label>
                      </div>

                      <div className="grid place-items-center rounded-lg border border-border bg-elevated py-3">
                        <span
                          style={{ backgroundColor: color, color: textColor }}
                          className="min-w-12 rounded-full px-3 py-1 text-center text-xs font-bold"
                        >
                          {trimmed}
                        </span>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="btn-ghost h-8 px-3 text-xs"
                          onClick={reset}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!canCreate}
                          onClick={create}
                          className="btn-primary h-8 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Create tag
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <p className="px-2 pb-1 pt-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        Existing tags
                      </p>
                      <div className="flex items-center gap-1 rounded-lg border border-border px-2">
                        <input
                          ref={searchRef}
                          type="search"
                          aria-label="Search existing tags"
                          placeholder="Search tags…"
                          value={query}
                          onChange={(event) => setQuery(event.target.value)}
                          className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              event.stopPropagation();
                              if (existingQuery) {
                                attach(existingQuery);
                                close();
                              } else if (!matches.length && queryAvailable) startCreating();
                              else if (matches.length === 1) {
                                attach(matches[0]!);
                                close();
                              }
                            } else if (event.key === "ArrowDown") {
                              event.preventDefault();
                              event.stopPropagation();
                              popup.current
                                ?.querySelector<HTMLButtonElement>("[data-tag-choice]")
                                ?.focus();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="icon-button size-8"
                          aria-label="Search tags"
                          onClick={() => searchRef.current?.focus()}
                        >
                          <Search size={14} />
                        </button>
                      </div>
                      <div className="max-h-48 overflow-y-auto">
                        {matches.length ? (
                          matches.map((tag) => (
                            <button
                              key={tag.name}
                              data-tag-choice
                              type="button"
                              onClick={() => {
                                attach(tag);
                                setOpen(false);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                            >
                              <span
                                className="size-3 shrink-0 rounded-full"
                                style={{ backgroundColor: tag.color }}
                              />
                              <span className="truncate">{tag.name}</span>
                            </button>
                          ))
                        ) : (
                          <p className="px-2 py-1.5 text-sm text-muted-foreground">
                            {search ? "No matching tags" : "No other tags yet"}
                          </p>
                        )}
                      </div>
                      {!matches.length && queryAvailable ? (
                        <p className="px-2 text-[11px] text-muted-foreground" role="status">
                          Name available for creating · Press Enter
                        </p>
                      ) : null}
                      {existingQuery && tags.some((tag) => tag.name === existingQuery.name) ? (
                        <p className="px-2 text-[11px] text-muted-foreground" role="status">
                          This tag is already selected
                        </p>
                      ) : null}
                      <button
                        type="button"
                        onClick={startCreating}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-border px-2 py-2 text-sm font-semibold text-primary transition-colors hover:bg-accent"
                      >
                        <Plus size={14} /> Create new tag
                      </button>
                    </div>
                  )}
                </div>,
                document.body,
              )
            : null}
        </div>
      </div>
      {!tags.length ? (
        <p className="text-xs text-muted-foreground">No tags yet — use + to add one.</p>
      ) : null}
    </div>
  );
};
