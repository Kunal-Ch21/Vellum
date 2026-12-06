import { Volume2, VolumeX } from "lucide-react";
import { playUISound, setUISounds, useUISounds } from "@/lib/ui-audio";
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
