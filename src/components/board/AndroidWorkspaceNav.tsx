/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createPortal } from "react-dom";
import { BookOpen, Network, Sparkles } from "lucide-react";

/** Portaled outside the blurred header so fixed phone navigation stays viewport-bound. */
export function AndroidWorkspaceNav({
  layout,
  onLayout,
}: {
  layout: "notes" | "canvas";
  onLayout?: (layout: "notes" | "canvas") => void;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <nav className="android-workspace-nav" aria-label="Workspace navigation">
      <button
        aria-label="Notes"
        aria-pressed={layout === "notes"}
        aria-current={layout === "notes" ? "page" : undefined}
        onClick={() => {
          onLayout?.("notes");
          window.dispatchEvent(new Event("vellum:show-notes-list"));
        }}
      >
        <span>
          <BookOpen size={20} />
        </span>
        Notes
      </button>
      <button
        aria-label="AI Mode"
        onClick={() => window.dispatchEvent(new CustomEvent("vellum:open-ai"))}
      >
        <span>
          <Sparkles size={20} />
        </span>
        AI
      </button>
      <button
        aria-label="Canvas"
        aria-pressed={layout === "canvas"}
        aria-current={layout === "canvas" ? "page" : undefined}
        onClick={() => onLayout?.("canvas")}
      >
        <span>
          <Network size={20} />
        </span>
        Canvas
      </button>
    </nav>,
    document.body,
  );
}
