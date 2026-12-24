/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { Volume2, VolumeX } from "lucide-react";
import { playUISound, setUISounds, useUISounds, setUIVolume, useUIVolume } from "@/lib/ui-audio";
export function SoundToggle({ className = "site-sound" }: { className?: string }) {
  const enabled = useUISounds();
  return (
    <button
      className={className}
      data-sound-control
      aria-label={enabled ? "Mute UI sounds" : "Enable UI sounds"}
      aria-pressed={enabled}
      title={enabled ? "UI sounds on · click to mute" : "UI sounds off · click to enable"}
      onClick={() => {
        setUISounds(!enabled);
        if (!enabled) playUISound("tap");
      }}
    >
      {enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
    </button>
  );
}

export function UISoundVolume() {
  const volume = useUIVolume();
  return (
    <div className="ui-volume-control" data-sound-control>
      <label htmlFor="ui-sound-volume">
        Interaction volume <output>{Math.round(volume * 100)}%</output>
      </label>
      <input
        id="ui-sound-volume"
        aria-label="Interaction sound volume"
        type="range"
        min="0"
        max="100"
        value={Math.round(volume * 100)}
        onChange={(e) => setUIVolume(Number(e.target.value) / 100)}
      />
      <button type="button" className="btn-ghost" onClick={() => playUISound("save")}>
        Preview sound
      </button>
    </div>
  );
}
