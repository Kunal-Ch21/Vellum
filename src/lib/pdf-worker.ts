/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { finishPdf } from "./pdf-finish";
self.onmessage = async (event) => {
  try {
    if (event.data.binary) {
      const bytes = await finishPdf(event.data.rendered, event.data.theme, true);
      (self as unknown as Worker).postMessage({ bytes: bytes.buffer }, [
        bytes.buffer as ArrayBuffer,
      ]);
    } else {
      const base64 = await finishPdf(event.data.rendered, event.data.theme);
      self.postMessage({ base64 });
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "PDF processing failed." });
  }
};
