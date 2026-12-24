import { ClipboardPaste, Plus, Check } from "lucide-react";
import type { Provider } from "@/lib/ai/providers";
import { Badge } from "./Badge";

export function SourcePicker({
  providers,
  value,
  onPick,
  onAdd,
  onBack,
}: {
  providers: Provider[];
  value: string;
  onPick: (id: string) => void;
  onAdd: () => void;
  onBack: () => void;
}) {
  const tile = (id: string, icon: React.ReactNode, name: string, detail: string) => (
    <button key={id} className="ai-tile" aria-pressed={value === id} onClick={() => onPick(id)}>
      {icon}
      <b>{name}</b>
      <small>{detail}</small>
      {value === id && <Check size={15} className="ai-tick" />}
    </button>
  );
  return (
    <div className="ai-body">
      <b>Who should answer?</b>
      <div className="ai-tiles">
        {tile(
          "paste",
          <span className="ai-badge">
            <ClipboardPaste size={18} />
          </span>,
          "Manual AI",
          "Copy and paste with any chat AI",
        )}
        {providers.map((p) => tile(p.id, <Badge name={p.name} />, p.name, p.model))}
        <button className="ai-tile ai-tile-add" onClick={onAdd}>
          <span className="ai-badge">
            <Plus size={18} />
          </span>
          <b>{providers.length ? "Add or edit APIs" : "Add an API"}</b>
          <small>OpenRouter, Gemini, Ollama…</small>
        </button>
      </div>
      <button className="btn-ghost" onClick={onBack}>
        Back to chat
      </button>
    </div>
  );
}
