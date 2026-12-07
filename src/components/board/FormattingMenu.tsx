/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { revealMenuItem } from "@/lib/menu-navigation";
import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { originalFile } from "@/lib/workspace-folder";
import { Modal } from "./Modal";
import { toast } from "sonner";
const formats = [
  ["Bold", "**", "**"],
  ["Italic", "*", "*"],
  ["Strikethrough", "~~", "~~"],
  ["Inline code", "`", "`"],
  ["Hyperlink", "[", "](https://example.com)"],
  ["Block quote", "> ", ""],
  ["Checklist", "- [ ] ", ""],
  ["Link original file", "", ""],
] as const;
export function FormattingMenu() {
  const menuRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<{
      el: HTMLInputElement | HTMLTextAreaElement;
      start: number;
      end: number;
      left: number;
      top: number;
    } | null>(null),
    [active, setActive] = useState(0),
    [preview, setPreview] = useState<any>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== "Space") return;
      const el = e.target;
      if (!(
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement && ["text", "search", "url", ""].includes(el.type))
      ))
        return;
      e.preventDefault();
      e.stopPropagation();
      const r = el.getBoundingClientRect();
      setTarget({
        el,
        start: el.selectionStart ?? 0,
        end: el.selectionEnd ?? 0,
        left: Math.max(8, Math.min(r.left, innerWidth - 280)),
        top: Math.max(8, Math.min(r.bottom + 5, innerHeight - 330)),
      });
      setActive(0);
    };
    const link = async (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#file="]');
      if (!a) return;
      e.preventDefault();
      try {
        const id = decodeURIComponent(a.hash.slice(6));
        setPreview({ ...(await originalFile("filePreview", id)), id });
      } catch (error) {
        setPreview({
          id: decodeURIComponent(a.hash.slice(6)),
          name: a.textContent || "Original unavailable",
          kind: "missing",
          text: "The original is missing or permission was lost. Choose its current location to reconnect this link. No file will be copied.",
        });
      }
    };
    document.addEventListener("keydown", key, true);
    document.addEventListener("click", link, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("click", link, true);
    };
  }, []);
  useEffect(() => {
    if (!target) return;
    menuRef.current?.focus({ preventScroll: true });
    const scroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      setTarget(null);
    };
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", scroll);
    return () => {
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", scroll);
    };
  }, [target]);
  useEffect(() => {
    if (target)
      revealMenuItem(
        menuRef.current,
        menuRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[active],
      );
  }, [active, target]);
  const apply = async (index: number) => {
    if (!target) return;
    const [label, before, after] = formats[index]!,
      { el, start, end } = target;
    try {
      let text = before + (el.value.slice(start, end) || "text") + after;
      if (label === "Link original file") {
        const file = await originalFile("pickFile");
        if (!file) return;
        text = `[${String(file.name).replace(/[\[\]\\]/g, "")}](#file=${file.id})`;
      }
      const setter = Object.getOwnPropertyDescriptor(
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype,
        "value",
      )!.set!;
      setter.call(el, el.value.slice(0, start) + text + el.value.slice(end));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
      setTarget(null);
    } catch (error) {
      toast.error(String(error));
    }
  };
  return (
    <>
      {target &&
        createPortal(
          <>
            <div className="format-menu-backdrop" onPointerDown={() => setTarget(null)} />
            <div
              className="format-menu"
              role="listbox"
              aria-label="Formatting autocomplete"
              style={{ left: target.left, top: target.top }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape" || e.key === "Tab") {
                  if (e.key === "Escape") e.preventDefault();
                  setTarget(null);
                  target.el.focus();
                }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive(
                    (i) => (i + (e.key === "ArrowDown" ? 1 : -1) + formats.length) % formats.length,
                  );
                }
                if (e.key === "Home" || e.key === "End") {
                  e.preventDefault();
                  setActive(e.key === "Home" ? 0 : formats.length - 1);
                }
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  void apply(active);
                }
              }}
              tabIndex={-1}
              ref={menuRef}
            >
              {formats.map((f, i) => (
                <button
                  role="option"
                  aria-selected={active === i}
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  key={f[0]}
                  onClick={() => void apply(i)}
                >
                  {f[0]}
                </button>
              ))}
            </div>
          </>,
          document.body,
        )}
      {preview && (
        <Modal
          title={preview.name}
          onClose={() => setPreview(null)}
          baseWidth={880}
          headerActions={
            <button
              className="btn-ghost"
              onClick={() =>
                originalFile("reveal", preview.id).catch((e) => toast.error(String(e)))
              }
            >
              Show original in Files / Explorer
            </button>
          }
        >
          {preview.kind === "missing" && (
            <button
              className="btn-primary"
              onClick={async () => {
                try {
                  const file = await originalFile("pickFile", preview.id);
                  if (file)
                    setPreview({
                      ...(await originalFile("filePreview", preview.id)),
                      id: preview.id,
                    });
                } catch (e) {
                  toast.error(String(e));
                }
              }}
            >
              Reconnect original file
            </button>
          )}
          {preview.kind === "image" ? (
            <img src={preview.text} alt={preview.name} />
          ) : (
            <pre className="file-preview-text">{preview.text}</pre>
          )}
        </Modal>
      )}
    </>
  );
}
