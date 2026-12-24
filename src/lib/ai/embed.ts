/** Small neural embedding model (bge-small, 34 MB) bundled with the app. Runs on the device,
 *  in a background worker. */
let worker: Worker | null = null;
let next = 0;
const waiting = new Map<number, (vectors: number[][] | null) => void>();

/** Only the start of a long text is compared; the model reads no further anyway. */
const MOST_CHARS = 2000;
const MOST_TEXTS = 240;

const usable = () =>
  typeof window !== "undefined" && typeof Worker !== "undefined" && import.meta.env.MODE !== "test";

function stop() {
  worker?.terminate();
  worker = null;
  for (const done of waiting.values()) done(null);
  waiting.clear();
}

function start() {
  const made = new Worker(new URL("./embed.worker.ts", import.meta.url), { type: "module" });
  made.onmessage = (event: MessageEvent<{ id: number; vectors?: number[][]; error?: string }>) => {
    const { id, vectors, error } = event.data;
    if (error) console.warn("Meaning search unavailable; using keyword search only.", error);
    waiting.get(id)?.(vectors ?? null);
    waiting.delete(id);
  };
  made.onerror = stop;
  return made;
}

/** One unit vector per text, or null if the model cannot run here. */
export async function vectors(texts: string[]): Promise<number[][] | null> {
  if (!usable() || !texts.length || texts.length > MOST_TEXTS) return null;
  try {
    worker ??= start();
    const id = ++next;
    return await new Promise((done) => {
      // A slow device falls back to keyword search instead of waiting for ever.
      const timer = setTimeout(stop, 25_000);
      waiting.set(id, (result) => {
        clearTimeout(timer);
        done(result);
      });
      worker!.postMessage({ id, texts: texts.map((t) => t.slice(0, MOST_CHARS)) });
    });
  } catch (error) {
    console.warn("Meaning search unavailable; using keyword search only.", error);
    stop();
    return null;
  }
}

export const dot = (a: number[], b: number[]) => a.reduce((n, x, i) => n + x * b[i]!, 0);

/** Cosine similarity of each text to the query, or null if the model cannot run here. */
export async function similarity(query: string, texts: string[]): Promise<number[] | null> {
  const all = await vectors([query, ...texts]);
  return all ? all.slice(1).map((v) => dot(all[0]!, v)) : null;
}
