import { Copy, Eye, EyeOff, Plus } from "lucide-react";
import { copy } from "./Preview";
import { Badge } from "./Badge";
import { PictureSearch } from "./PictureSearch";
import { Usage } from "./Usage";
import { Confirm, type Question } from "./Confirm";
import { useRef, useState } from "react";
import {
  TEMPLATES,
  bridge,
  saveProviders,
  saveUsage,
  usage,
  validUrl,
  type Provider,
} from "@/lib/ai/providers";

const SERVICE_NOTES: Record<string, string> = {
  OpenRouter: "One key for many models. Keys and model IDs: openrouter.ai",
  OpenAI: "Keys: platform.openai.com. Billed per token.",
  "Hugging Face": "Use an access token with Inference permission: huggingface.co",
  "Google Gemini": "Keys: aistudio.google.com. Uses the OpenAI-compatible address.",
  Anthropic: "Keys: console.anthropic.com. Billed per token.",
  Groq: "Keys: console.groq.com. Fast open models.",
  "Ollama on this PC": "Runs on your computer. No key needed and nothing leaves the device.",
  Custom: "Any service with an OpenAI-compatible /chat/completions address.",
};

const empty = (): Provider => ({
  id: "",
  name: TEMPLATES[0]![0],
  baseUrl: TEMPLATES[0]![1],
  model: "",
  inputPrice: 0,
  outputPrice: 0,
});

export function AiSettings({
  providers,
  onChange,
  onDone,
}: {
  providers: Provider[];
  onChange: (list: Provider[], chosen: string) => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState<Provider>(empty);
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const [limits, setLimits] = useState(usage);
  const transport = bridge();
  const set = (patch: Partial<Provider>) => setForm((f) => ({ ...f, ...patch }));
  const [shown, setShown] = useState(false);
  /** The saved key of the open API, only while the eye is on. */
  const [saved, setSaved] = useState("");
  const current = useRef("");
  const pick = (provider: Provider) => {
    current.current = provider.id;
    setForm(provider);
    setKey("");
    setMessage("");
    setShown(false);
    setSaved("");
  };
  const eye = async () => {
    if (shown) {
      setShown(false);
      return setSaved("");
    }
    setShown(true);
    const id = form.id;
    if (!id || !transport) return;
    try {
      const value = await transport.revealKey(id);
      if (current.current === id) setSaved(value);
    } catch (error) {
      setMessage(`Could not read the key. ${String(error)}`);
    }
  };
  // Choosing another service for a saved API shows that service until it is saved.
  const open = providers.find((p) => p.id === form.id && p.baseUrl === form.baseUrl);
  const service = TEMPLATES.find((t) => t[1] === form.baseUrl)?.[0] ?? "Custom";
  const field = (
    label: string,
    value: string | number,
    change: (v: string) => void,
    type = "text",
  ) => (
    <label className="ai-field">
      {label}
      <input
        type={type}
        value={value}
        min={type === "number" ? 0 : undefined}
        step="any"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
  const save = async () => {
    const saved = providers.find((p) => p.id === form.id);
    const needsKey =
      !form.baseUrl.startsWith("http://") && (!saved || saved.baseUrl !== form.baseUrl);
    if (!form.name.trim() || !form.model.trim()) return setMessage("Enter a name and a model.");
    if (!validUrl(form.baseUrl))
      return setMessage("The address must start with https:// (http only for localhost).");
    if (needsKey && !key.trim()) return setMessage("Enter the API key.");
    if (!transport) return setMessage("API keys work only in the Windows and Android apps.");
    const next = { ...form, id: form.id || crypto.randomUUID() };
    try {
      if (key.trim()) await transport.saveKey(next.id, next.baseUrl, key.trim());
    } catch (error) {
      return setMessage(`Could not store the key. ${String(error)}`);
    }
    const list = [...providers.filter((p) => p.id !== next.id), next];
    saveProviders(list);
    onChange(list, next.id);
    setKey("");
    onDone();
  };
  const [question, setQuestion] = useState<Question | null>(null);
  const remove = async () => {
    await transport?.removeKey(form.id);
    const list = providers.filter((p) => p.id !== form.id);
    saveProviders(list);
    onChange(list, "");
    setForm(empty());
  };
  return (
    <>
      <b>API settings</b>
      {providers.length > 0 && (
        <>
          <small className="ai-muted">Saved APIs</small>
          <div className="ai-tiles">
            {providers.map((p) => (
              <button
                type="button"
                key={p.id}
                className="ai-tile"
                aria-pressed={form.id === p.id}
                onClick={() => pick(p)}
              >
                <Badge name={p.name} />
                <b>{p.name}</b>
                <small>{p.model}</small>
              </button>
            ))}
            <button
              type="button"
              className="ai-tile ai-tile-add"
              aria-pressed={!form.id}
              onClick={() => pick(empty())}
            >
              <span className="ai-badge">
                <Plus size={18} />
              </span>
              <b>Add new</b>
              <small>Another service</small>
            </button>
          </div>
        </>
      )}
      <small className="ai-muted">Choose a service</small>
      <div className="ai-tiles ai-services" role="group" aria-label="Service">
        {TEMPLATES.map(([name, url]) => (
          <button
            type="button"
            key={name}
            className="ai-tile"
            aria-pressed={service === name}
            onClick={() => set({ name, baseUrl: url })}
          >
            <Badge name={name} />
            <b>{name}</b>
          </button>
        ))}
      </div>
      {open ? (
        <dl className="ai-info" aria-label="Saved API details">
          {(
            [
              ["Name", open.name],
              ["Service", TEMPLATES.find((t) => t[1] === open.baseUrl)?.[0] ?? "Custom"],
              ["Address", open.baseUrl],
              ["Model", open.model],
              [
                "Price per 1M tokens",
                open.inputPrice || open.outputPrice
                  ? `$${open.inputPrice} in · $${open.outputPrice} out`
                  : "Not set",
              ],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <dl className="ai-info" aria-label="Service details">
          <div>
            <dt>{service}</dt>
            <dd>{SERVICE_NOTES[service]}</dd>
          </div>
          {form.baseUrl && (
            <div>
              <dt>Address</dt>
              <dd>{form.baseUrl}</dd>
            </div>
          )}
        </dl>
      )}
      <PictureSearch />
      <Usage />
      <b>{form.id ? "Edit" : "Details"}</b>
      {field("Name", form.name, (name) => set({ name }))}
      {field("Base URL", form.baseUrl, (baseUrl) => set({ baseUrl }))}
      {field("Model ID (copy it from the service)", form.model, (model) => set({ model }))}
      <div className="ai-field">
        <label htmlFor="ai-key">
          {form.id ? "API key (type a new one to replace it)" : "API key"}
        </label>
        <span className="ai-key">
          <input
            id="ai-key"
            type={shown ? "text" : "password"}
            value={key}
            placeholder={
              form.id ? (shown ? saved || "No key saved" : "•••••••••••••••• saved") : ""
            }
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setKey(e.target.value)}
          />
          <button
            type="button"
            aria-label={shown ? "Hide the key" : "Show the key"}
            aria-pressed={shown}
            onClick={() => void eye()}
          >
            {shown ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
          {shown && saved && !key && (
            <button type="button" aria-label="Copy the key" onClick={() => void copy(saved)}>
              <Copy size={16} />
            </button>
          )}
        </span>
        {shown && saved && !key && <code className="ai-key-full">{saved}</code>}
      </div>
      {field(
        "Input price, $ per 1M tokens (optional)",
        form.inputPrice,
        (v) => set({ inputPrice: Number(v) || 0 }),
        "number",
      )}
      {field(
        "Output price, $ per 1M tokens (optional)",
        form.outputPrice,
        (v) => set({ outputPrice: Number(v) || 0 }),
        "number",
      )}
      {field(
        "Requests allowed per day",
        limits.dailyRequests,
        (v) => setLimits({ ...limits, dailyRequests: Number(v) || 0 }),
        "number",
      )}
      {field(
        "Cost limit per day ($)",
        limits.dailyCost,
        (v) => setLimits({ ...limits, dailyCost: Number(v) || 0 }),
        "number",
      )}
      <p className="ai-note">
        The key is encrypted on this device. Cost limits need prices unless the service reports
        cost. Also set a limit in your provider account.
      </p>
      {message && (
        <p className="ai-card ai-warn" role="alert">
          {message}
        </p>
      )}
      <button
        className="btn-primary"
        onClick={() => {
          saveUsage({
            ...usage(),
            dailyRequests: limits.dailyRequests,
            dailyCost: limits.dailyCost,
          });
          void save();
        }}
      >
        Save and use
      </button>
      {form.id && (
        <button
          className="btn-ghost"
          onClick={() =>
            setQuestion({
              title: "Delete this API and its key?",
              body: "You will need to enter the key again to use it.",
              action: "Delete",
              run: () => void remove(),
            })
          }
        >
          Delete this API and its key
        </button>
      )}
      <button
        className="btn-ghost"
        onClick={() => {
          saveUsage({
            ...usage(),
            dailyRequests: limits.dailyRequests,
            dailyCost: limits.dailyCost,
          });
          onDone();
        }}
      >
        Back
      </button>
      {question && <Confirm question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}
