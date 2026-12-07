/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GripVertical, ImagePlus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { filesToImageDataUrls } from "@/lib/images";
import { uid } from "@/lib/blocks";
import type { ImageBlock } from "@/types/board";

const LAYOUTS: { id: ImageBlock["layout"]; label: string }[] = [
  { id: "grid", label: "Grid" },
  { id: "row", label: "Row" },
  { id: "stack", label: "Stack" },
];

const layoutClass = (layout: ImageBlock["layout"]) =>
  layout === "row"
    ? "flex gap-2 overflow-x-auto"
    : layout === "stack"
      ? "flex flex-col gap-2"
      : "grid grid-cols-2 gap-2 sm:grid-cols-3";

export const ImageGroupView = ({ block }: { block: ImageBlock }) => {
  const [zoom, setZoom] = useState<string | null>(null);
  if (!block.images.length) return null;
  return (
    <figure className="flex flex-col gap-2">
      <div className={layoutClass(block.layout)}>
        {block.images.map((img) => (
          <button
            key={img.id}
            onClick={() => setZoom(img.src)}
            className="group relative overflow-hidden rounded-xl border border-border bg-elevated"
          >
            <img
              src={img.src}
              alt={img.caption || "Note image"}
              loading="eager"
              decoding="sync"
              className={`w-full object-cover ${block.layout === "row" ? "h-32 w-48" : "h-32"}`}
            />
            {img.caption ? (
              <figcaption className="truncate px-2 py-1 text-[0.7rem] text-muted-foreground">
                {img.caption}
              </figcaption>
            ) : null}
          </button>
        ))}
      </div>
      {block.caption ? (
        <figcaption className="text-xs text-muted-foreground">{block.caption}</figcaption>
      ) : null}

      {zoom ? (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-4"
          onClick={() => setZoom(null)}
        >
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-xl" />
          <button
            onClick={() => setZoom(null)}
            className="absolute right-4 top-4 rounded-full bg-black/60 p-2 text-white"
            aria-label="Close image"
          >
            <X size={18} />
          </button>
        </div>
      ) : null}
    </figure>
  );
};

interface EditorProps {
  block: ImageBlock;
  onChange: (block: ImageBlock) => void;
}

export const ImageGroupEditor = ({ block, onChange }: EditorProps) => {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<{
    from: number;
    over: number;
    x: number;
    y: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
  } | null>(null);

  /* Drag an image by its handle onto another image to move it there. */
  const grab = (from: number, e: React.PointerEvent) => {
    e.preventDefault();
    const tile = e.currentTarget.closest<HTMLElement>("[data-img-index]");
    if (!tile) return;
    const rect = tile.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    let over = from;
    setDrag({
      from,
      over,
      x: e.clientX,
      y: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    });
    const onMove = (ev: PointerEvent) => {
      const el = document
        .elementFromPoint(ev.clientX, ev.clientY)
        ?.closest<HTMLElement>("[data-img-index]");
      if (el && el.dataset["imgGroup"] === block.id) {
        over = Number(el.dataset["imgIndex"]);
      }
      setDrag((current) => current ? { ...current, over, x: ev.clientX, y: ev.clientY } : current);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDrag(null);
      if (over !== from) {
        const images = [...block.images];
        const [img] = images.splice(from, 1);
        images.splice(over, 0, img!);
        onChange({ ...block, images });
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const urls = await filesToImageDataUrls(Array.from(files));
      if (!urls.length) toast.error("Those files could not be read as images.");
      onChange({
        ...block,
        images: [...block.images, ...urls.map((src) => ({ id: uid("i"), src, caption: "" }))],
      });
    } finally {
      setBusy(false);
    }
  };

  const draggedImage = drag ? block.images[drag.from] : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-ghost" onClick={() => input.current?.click()} disabled={busy}>
          <ImagePlus size={14} /> {busy ? "Adding…" : "Add images"}
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = "";
          }}
        />
        {block.images.length > 1 ? (
          <div className="flex items-center gap-1 rounded-lg border border-border bg-elevated p-0.5">
            {LAYOUTS.map((l) => (
              <button
                key={l.id}
                onClick={() => onChange({ ...block, layout: l.id })}
                className={`rounded-md px-2 py-1 text-xs font-semibold ${
                  block.layout === l.id ? "bg-primary-soft text-primary" : "text-muted-foreground"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {block.images.length ? (
        <div className={layoutClass(block.layout)}>
          {block.images.map((img, idx) => (
            <div
              key={img.id}
              data-img-index={idx}
              data-img-group={block.id}
              className={`relative overflow-hidden rounded-xl border bg-elevated transition-all ${
                drag?.from === idx
                  ? "pointer-events-none invisible border-primary"
                  : drag && drag.over === idx
                    ? "border-primary ring-2 ring-primary ring-offset-2 ring-offset-card"
                    : "border-border"
              }`}
            >
              {block.images.length > 1 ? (
                <button
                  onPointerDown={(e) => grab(idx, e)}
                  aria-label="Drag to reorder image"
                  title="Drag to move"
                  className="absolute left-1 top-1 cursor-grab touch-none rounded-md bg-black/60 p-1 text-white active:cursor-grabbing"
                >
                  <GripVertical size={12} />
                </button>
              ) : null}
              <img
                src={img.src}
                alt=""
                loading="lazy"
                decoding="async"
                className={`w-full object-cover ${block.layout === "row" ? "h-28 w-40" : "h-28"}`}
              />
              <input
                value={img.caption}
                onChange={(e) =>
                  onChange({
                    ...block,
                    images: block.images.map((i) =>
                      i.id === img.id ? { ...i, caption: e.target.value } : i,
                    ),
                  })
                }
                placeholder="Caption"
                className="w-full bg-transparent px-2 py-1 text-[0.7rem] outline-none"
              />
              <button
                onClick={() =>
                  onChange({ ...block, images: block.images.filter((i) => i.id !== img.id) })
                }
                aria-label="Remove image"
                className="absolute right-1 top-1 rounded-md bg-black/60 p-1 text-white"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          No images yet — add one or several and they stay grouped together.
        </p>
      )}

      <input
        value={block.caption}
        onChange={(e) => onChange({ ...block, caption: e.target.value })}
        placeholder="Group caption (optional)"
        className="field text-xs"
      />

      {drag && draggedImage
        ? createPortal(
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[100] origin-top-left rotate-2 scale-105 overflow-hidden rounded-xl border border-primary bg-elevated opacity-95 shadow-float"
              style={{
                left: drag.x - drag.offsetX,
                top: drag.y - drag.offsetY,
                width: drag.width,
                height: drag.height,
              }}
            >
              <img
                src={draggedImage.src}
                alt=""
                className="h-[calc(100%-1.75rem)] w-full object-cover"
              />
              <div className="truncate px-2 py-1 text-[0.7rem] text-muted-foreground">
                {draggedImage.caption || "Image"}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
};
