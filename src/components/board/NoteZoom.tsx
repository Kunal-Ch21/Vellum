/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { clampNoteZoom, type useNoteZoom } from "@/hooks/useNoteZoom";
export function NoteZoom({ zoom }: { zoom: ReturnType<typeof useNoteZoom> }) {
  return (
    <div className="note-zoom-controls" role="group" aria-label="Note zoom">
      <button
        type="button"
        className="btn-ghost"
        aria-pressed={zoom.enabled}
        title="Enable note zoom: Ctrl/Cmd +, −, 0; pinch or Ctrl+wheel"
        onClick={() => zoom.setEnabled(!zoom.enabled)}
      >
        Zoom {zoom.enabled ? "on" : "off"}
      </button>
      {zoom.enabled && (
        <>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Zoom out"
            disabled={zoom.scale <= 0.5}
            onClick={() => zoom.setScale((s) => clampNoteZoom(s - 0.1))}
          >
            −
          </button>
          <button
            type="button"
            className="btn-ghost note-zoom-level"
            aria-label="Reset note zoom"
            title="Reset zoom (Ctrl/Cmd+0)"
            onClick={() => zoom.setScale(1)}
          >
            {Math.round(zoom.scale * 100)}%
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-label="Zoom in"
            disabled={zoom.scale >= 2}
            onClick={() => zoom.setScale((s) => clampNoteZoom(s + 0.1))}
          >
            +
          </button>
        </>
      )}
    </div>
  );
}
