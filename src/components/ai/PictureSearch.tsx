import { useState } from "react";
import { hasImageKey, saveImageKey } from "@/lib/ai/images";

/** Which service finds pictures, and the optional key for web-wide results. */
export function PictureSearch() {
  const [saved, setSaved] = useState(hasImageKey);
  const [key, setKey] = useState("");
  const [note, setNote] = useState("");
  const save = async (value: string) => {
    try {
      await saveImageKey(value);
      setSaved(!!value);
      setKey("");
      setNote(value ? "Key saved on this device." : "Key removed.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <details className="ai-pictures">
      <summary>Picture search: {saved ? "Brave (whole web)" : "Wikipedia and Openverse"}</summary>
      <p>
        For results from across the web, add a Brave Search API key from
        api-dashboard.search.brave.com. Brave asks for a payment card and gives a monthly free
        credit. Strict safe search is always on. Web pictures may be copyrighted.
      </p>
      <input
        type="password"
        aria-label="Brave Search API key"
        placeholder={saved ? "A key is saved" : "Brave Search API key"}
        value={key}
        onChange={(e) => setKey(e.target.value)}
        onKeyDown={(e) => e.stopPropagation()}
      />
      <button
        type="button"
        className="ai-btn"
        disabled={!key.trim()}
        onClick={() => void save(key)}
      >
        Save key
      </button>
      {saved && (
        <button type="button" className="ai-btn" onClick={() => void save("")}>
          Remove key
        </button>
      )}
      {note && <small role="status">{note}</small>}
    </details>
  );
}
