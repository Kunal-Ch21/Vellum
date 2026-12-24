/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { PdfRequest, PdfResult } from "./pdf-export";
import { finishPdfOffThread, type PdfRenderResult } from "./pdf-finish";
import type { ExportTheme } from "./export-theme";
export const PDF_CHUNK_BYTES = 192 * 1024;
export const PDF_MAX_BYTES = 64 * 1024 * 1024;
export interface AndroidPdfPlugin {
  renderPdf: (
    request: PdfRequest,
  ) => Promise<Omit<PdfRenderResult, "base64" | "bytes"> & { token: string; byteLength: number }>;
  readPdfChunk: (request: {
    token: string;
    offset: number;
    length: number;
  }) => Promise<{ base64: string }>;
  beginPdfSave: (request: { byteLength: number }) => Promise<{ token: string }>;
  appendPdfChunk: (request: {
    token: string;
    offset: number;
    base64: string;
  }) => Promise<{ offset: number }>;
  sealPdf: (request: { token: string; byteLength: number }) => Promise<void>;
  savePreparedPdf: (request: { token: string; fileName: string }) => Promise<PdfResult>;
  releasePdf: (request: { token: string }) => Promise<void>;
}
function encodeChunk(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192)
    text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
/** Bounded IPC chunks: no complete base64 PDF crosses the WebView bridge or
 * becomes part of Android's saved Activity/SAF-picker state. */
export async function saveAndroidPdf(
  plugin: AndroidPdfPlugin,
  request: PdfRequest,
  theme?: ExportTheme,
  onStage?: (stage: string) => void,
): Promise<PdfResult> {
  let sourceToken: string | undefined, saveToken: string | undefined;
  try {
    onStage?.("Rendering PDF pages…");
    const rendered = await plugin.renderPdf(request);
    sourceToken = rendered.token;
    request.html = "";
    if (
      !Number.isSafeInteger(rendered.byteLength) ||
      rendered.byteLength < 5 ||
      rendered.byteLength > PDF_MAX_BYTES
    )
      throw Error("This PDF is too large for one mobile export. Export fewer notes at once.");
    let source: Uint8Array | null = new Uint8Array(rendered.byteLength);
    for (let offset = 0; offset < source.length; offset += PDF_CHUNK_BYTES) {
      const length = Math.min(PDF_CHUNK_BYTES, source.length - offset);
      const chunk = await plugin.readPdfChunk({ token: sourceToken, offset, length });
      const text = atob(chunk.base64);
      if (text.length !== length) throw Error("PDF transfer was incomplete. Please retry.");
      for (let i = 0; i < length; i++) source[offset + i] = text.charCodeAt(i);
    }
    await plugin.releasePdf({ token: sourceToken });
    sourceToken = undefined;
    onStage?.("Applying colors and links…");
    let bytes: Uint8Array | null = await finishPdfOffThread(
      { bytes: source, links: rendered.links ?? [], destinations: rendered.destinations ?? [] },
      theme,
      true,
    );
    source = null; // Its buffer was transferred to the worker; that worker is now terminated.
    if (bytes.length > PDF_MAX_BYTES)
      throw Error("This PDF is too large for one mobile export. Export fewer notes at once.");
    const length = bytes.length;
    saveToken = (await plugin.beginPdfSave({ byteLength: length })).token;
    for (let offset = 0; offset < length; offset += PDF_CHUNK_BYTES) {
      const end = Math.min(length, offset + PDF_CHUNK_BYTES);
      const reply = await plugin.appendPdfChunk({
        token: saveToken,
        offset,
        base64: encodeChunk(bytes.subarray(offset, end)),
      });
      if (reply.offset !== end) throw Error("PDF file preparation was interrupted. Please retry.");
      onStage?.(`Preparing file… ${Math.round((end / length) * 100)}%`);
    }
    bytes = null;
    await plugin.sealPdf({ token: saveToken, byteLength: length });
    onStage?.("Choose where to save…");
    // This call is deliberately tiny: Capacitor persists it while SAF is open.
    return await plugin.savePreparedPdf({ token: saveToken, fileName: request.fileName });
  } finally {
    if (sourceToken) await plugin.releasePdf({ token: sourceToken }).catch(() => {});
    if (saveToken) await plugin.releasePdf({ token: saveToken }).catch(() => {});
  }
}
