/** Runs the embedding model away from the screen, so the app never stops responding. */
import { env, pipeline } from "@huggingface/transformers";

type Extractor = (
  texts: string[],
  options: { pooling: "cls"; normalize: boolean },
) => Promise<{ tolist(): number[][] }>;

let loading: Promise<Extractor> | null = null;

function load() {
  // Only files shipped inside the app: nothing is downloaded at run time.
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = "/models/";
  env.useBrowserCache = false;
  const wasm = env.backends.onnx.wasm!;
  wasm.wasmPaths = "/ort/";
  wasm.numThreads = 1;
  return pipeline("feature-extraction", "Xenova/bge-small-en-v1.5", {
    dtype: "q8",
  }) as unknown as Promise<Extractor>;
}

self.onmessage = async (event: MessageEvent<{ id: number; texts: string[] }>) => {
  const { id, texts } = event.data;
  try {
    loading ??= load();
    const run = await loading;
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += 8)
      vectors.push(
        ...(await run(texts.slice(i, i + 8), { pooling: "cls", normalize: true })).tolist(),
      );
    self.postMessage({ id, vectors });
  } catch (error) {
    loading = null;
    self.postMessage({ id, error: String(error) });
  }
};
