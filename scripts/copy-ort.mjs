// Puts the AI search runtime next to the bundled model. Without a model, search uses keywords only.
import { cp, mkdir, rm, access } from "node:fs/promises";
await rm("public/ort", { recursive: true, force: true });
if (
  await access("public/models").then(
    () => true,
    () => false,
  )
) {
  await mkdir("public/ort", { recursive: true });
  for (const ext of ["mjs", "wasm"]) {
    const file = `ort-wasm-simd-threaded.jsep.${ext}`;
    await cp(`node_modules/@huggingface/transformers/dist/${file}`, `public/ort/${file}`);
  }
}
