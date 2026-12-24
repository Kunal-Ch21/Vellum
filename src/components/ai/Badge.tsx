const COLORS: Record<string, string> = {
  OpenRouter: "#6566f1",
  OpenAI: "#10a37f",
  "Hugging Face": "#d99a06",
  "Google Gemini": "#3b73e8",
  Anthropic: "#c96442",
  Groq: "#f55036",
  "Ollama on this PC": "#4b5563",
  Custom: "#7c6f9b",
};

/** A coloured initial that tells services apart without any downloaded logo. */
export function Badge({ name }: { name: string }) {
  return (
    <span className="ai-badge" style={{ background: COLORS[name] ?? "#44546a", color: "#fff" }}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
