/** Saved APIs, spending records and the OpenAI-compatible request. Keys are stored by the native app only. */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { AiReply } from "./protocol";
import { recordUse } from "./stats";

export interface Provider {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
  /** USD per million tokens; 0 when unknown. */
  inputPrice: number;
  outputPrice: number;
}

export const TEMPLATES: [string, string][] = [
  ["OpenRouter", "https://openrouter.ai/api/v1"],
  ["OpenAI", "https://api.openai.com/v1"],
  ["Hugging Face", "https://router.huggingface.co/v1"],
  ["Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai"],
  ["Anthropic", "https://api.anthropic.com/v1"],
  ["Groq", "https://api.groq.com/openai/v1"],
  ["Ollama on this PC", "http://localhost:11434/v1"],
  ["Custom", ""],
];

export interface Bridge {
  saveKey(id: string, baseUrl: string, key: string): Promise<void>;
  removeKey(id: string): Promise<void>;
  /** The saved key, for showing it to its owner. */
  revealKey(id: string): Promise<string>;
  chat(id: string, baseUrl: string, body: string): Promise<{ status: number; body: string }>;
}

interface NativeAi {
  saveKey(o: { id: string; baseUrl: string; key: string }): Promise<void>;
  removeKey(o: { id: string }): Promise<void>;
  revealKey(o: { id: string }): Promise<{ key: string }>;
  copy(o: { text: string }): Promise<void>;
  chat(o: { id: string; baseUrl: string; body: string }): Promise<{ status: number; body: string }>;
}
declare global {
  interface Window {
    vellumAi?: { invoke: (action: string, data: unknown) => Promise<unknown> };
  }
}
const plugin = registerPlugin<NativeAi>("VellumAi");

/** Null in a plain web browser, where keys cannot be stored safely. */
/** Copies with the system clipboard in the apps. False when there is no app to ask. */
export async function systemCopy(text: string): Promise<boolean> {
  try {
    if (window.vellumAi) {
      await window.vellumAi.invoke("copy", { text });
      return true;
    }
    if (!Capacitor.isNativePlatform()) return false;
    await plugin.copy({ text });
    return true;
  } catch {
    return false;
  }
}

export function bridge(): Bridge | null {
  const desktop = window.vellumAi;
  if (desktop)
    return {
      saveKey: async (id, baseUrl, key) => {
        await desktop.invoke("saveKey", { id, baseUrl, key });
      },
      removeKey: async (id) => {
        await desktop.invoke("removeKey", { id });
      },
      revealKey: async (id) => String((await desktop.invoke("revealKey", { id })) ?? ""),
      chat: (id, baseUrl, body) =>
        desktop.invoke("chat", { id, baseUrl, body }) as Promise<{ status: number; body: string }>,
    };
  if (!Capacitor.isNativePlatform()) return null;
  return {
    saveKey: (id, baseUrl, key) => plugin.saveKey({ id, baseUrl, key }),
    removeKey: (id) => plugin.removeKey({ id }),
    revealKey: async (id) => (await plugin.revealKey({ id })).key,
    chat: (id, baseUrl, body) => plugin.chat({ id, baseUrl, body }),
  };
}

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") as T;
  } catch {
    return fallback;
  }
}
export const loadProviders = () => read<Provider[]>("vellum:ai-providers", []);
export const saveProviders = (list: Provider[]) =>
  localStorage.setItem("vellum:ai-providers", JSON.stringify(list));

export function validUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      !u.username &&
      !u.password &&
      (u.protocol === "https:" ||
        (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)))
    );
  } catch {
    return false;
  }
}

export interface Usage {
  day: string;
  requests: number;
  cost: number;
  tokens: number;
  total: number;
  dailyRequests: number;
  dailyCost: number;
}
const today = () => new Date().toLocaleDateString("en-CA");
export function usage(): Usage {
  const u = read<Partial<Usage>>("vellum:ai-usage", {});
  const same = u.day === today();
  return {
    day: today(),
    requests: same ? (u.requests ?? 0) : 0,
    cost: same ? (u.cost ?? 0) : 0,
    tokens: same ? (u.tokens ?? 0) : 0,
    total: u.total ?? 0,
    dailyRequests: u.dailyRequests ?? 30,
    dailyCost: u.dailyCost ?? 0.25,
  };
}
export const saveUsage = (u: Usage) => localStorage.setItem("vellum:ai-usage", JSON.stringify(u));

export const MAX_REPLY_TOKENS = 4000;

export function requestBody(provider: Provider, system: string, user: string) {
  return JSON.stringify({
    model: provider.model,
    // OpenAI's newer models only accept the longer name.
    [provider.baseUrl.includes("api.openai.com") ? "max_completion_tokens" : "max_tokens"]:
      MAX_REPLY_TOKENS,
    // Low randomness keeps answers close to the notes. OpenAI's newer models refuse the setting.
    ...(provider.baseUrl.includes("api.openai.com") ? {} : { temperature: 0.1 }),
    // OpenRouter reports the real price of each request when asked.
    ...(provider.baseUrl.includes("openrouter.ai") ? { usage: { include: true } } : {}),
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
}

export const estimateCost = (p: Provider, body: string) =>
  ((body.length / 3.5) * p.inputPrice + MAX_REPLY_TOKENS * p.outputPrice) / 1e6;

export interface Answer extends AiReply {
  tokens: number;
  cost: number;
  /** False when neither the service nor your price settings give a price. */
  priced: boolean;
}

/** One request. Counts against the daily limits before sending. */
export async function askProvider(
  transport: Bridge,
  provider: Provider,
  body: string,
): Promise<Answer> {
  const u = usage();
  const estimate = estimateCost(provider, body);
  if (u.requests >= u.dailyRequests)
    throw new Error("Daily request limit reached. You can change it in AI settings.");
  if (estimate && u.cost + estimate > u.dailyCost)
    throw new Error("This could pass your daily cost limit. You can change it in AI settings.");
  saveUsage({ ...u, requests: u.requests + 1, cost: u.cost + estimate });
  const response = await transport.chat(provider.id, provider.baseUrl, body);
  let data: {
    error?: { message?: string };
    choices?: { finish_reason?: string; message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  };
  try {
    data = JSON.parse(response.body);
  } catch {
    data = {};
  }
  if (response.status < 200 || response.status >= 300)
    throw new Error(
      `The API refused the request (${response.status}). ${String(data.error?.message ?? "").slice(0, 300)}`,
    );
  const choice = data.choices?.[0];
  const text = choice?.message?.content ?? "";
  const input = data.usage?.prompt_tokens ?? Math.ceil(body.length / 4),
    output = data.usage?.completion_tokens ?? Math.ceil(text.length / 4);
  const reported = data.usage?.cost;
  const priced = typeof reported === "number" || !!(provider.inputPrice || provider.outputPrice);
  const cost = reported ?? (input * provider.inputPrice + output * provider.outputPrice) / 1e6;
  const now = usage();
  saveUsage({
    ...now,
    cost: Math.max(0, now.cost - estimate + cost),
    tokens: now.tokens + input + output,
    total: now.total + cost,
  });
  recordUse(provider, input + output, cost);
  return {
    text,
    truncated: choice?.finish_reason === "length",
    tokens: input + output,
    cost,
    priced,
  };
}
