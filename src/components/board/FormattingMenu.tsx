/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useNativeMenuDismiss } from "@/hooks/useNativeMenuDismiss";
import { revealMenuItem } from "@/lib/menu-navigation";
import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { caretPoint } from "@/lib/caret";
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
  ["Bullet list", "- ", ""],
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
    [preview, setPreview] = useState<
      (import("@/lib/workspace-folder").OriginalPreview & { id: string }) | null
    >(null);
  useNativeMenuDismiss(!!target, [menuRef], () => setTarget(null));
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== "Space") return;
      const el = e.target;
      // Structured editors own Ctrl+Space before this document-capture handler.
      if (
        e.defaultPrevented ||
        (el instanceof Element && el.closest("[data-formula-input],[data-structured-editor]"))
      )
        return;
      if (!(
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement && ["text", "search", "url", ""].includes(el.type))
      ))
        return;
      e.preventDefault();
      e.stopPropagation();
      // Open beside the typing cursor: below it, or above when there is no room.
      const caret = caretPoint(el, el.selectionEnd ?? 0);
      const height = Math.min(310, innerHeight - 24);
      const below = caret.bottom + 6;
      setTarget({
        el,
        start: el.selectionStart ?? 0,
        end: el.selectionEnd ?? 0,
        left: Math.max(8, Math.min(caret.left, innerWidth - 270)),
        top: Math.max(8, below + height <= innerHeight - 8 ? below : caret.top - height - 6),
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
      const chosen = el.value.slice(start, end) || "text";
      // List and quote marks go at the start of every chosen line.
      let text =
        label === "Bullet list" || label === "Block quote"
          ? (start && el.value[start - 1] !== "\n" ? "\n" : "") +
            chosen
              .split("\n")
              .map((line) => before + line)
              .join("\n")
          : before + chosen + after;
      if (label === "Link original file") {
        const file = await originalFile("pickFile");
        if (!file) return;
        text = `[${String(file.name).replace(/[[\]\\]/g, "")}](#file=${file.id})`;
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
  // The text field keeps the focus, so the cursor stays visible; the menu only borrows these keys.
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (!target || e.ctrlKey || e.metaKey || ["Shift", "Alt", "Control"].includes(e.key)) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp")
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + formats.length) % formats.length);
    else if (e.key === "Home" || e.key === "End")
      setActive(e.key === "Home" ? 0 : formats.length - 1);
    else if (e.key === "Enter") void apply(active);
    else if (e.key === "Escape") setTarget(null);
    else return setTarget(null); // Carry on typing.
    e.preventDefault();
    e.stopPropagation();
  };
  useEffect(() => {
    if (!target) return;
    const listen = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, [target]);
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
