/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  saveAndroidPdf,
  PDF_CHUNK_BYTES,
  PDF_MAX_BYTES,
  type AndroidPdfPlugin,
} from "@/lib/android-pdf";
it("uses bounded file chunks and sends only token/name to the picker", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  const source = await pdf.save();
  let saved = new Uint8Array(0);
  const picker = vi.fn(async () => ({ cancelled: false }));
  const plugin: AndroidPdfPlugin = {
    renderPdf: vi.fn(async () => ({ token: "render", byteLength: source.length })),
    readPdfChunk: vi.fn(async ({ offset, length }) => ({
      base64: btoa(String.fromCharCode(...source.subarray(offset, offset + length))),
    })),
    beginPdfSave: vi.fn(async () => ({ token: "save" })),
    appendPdfChunk: vi.fn(async ({ offset, base64 }) => {
      const chunk = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      expect(chunk.length).toBeLessThanOrEqual(PDF_CHUNK_BYTES);
      expect(offset).toBe(saved.length);
      const next = new Uint8Array(saved.length + chunk.length);
      next.set(saved);
      next.set(chunk, saved.length);
      saved = next;
      return { offset: saved.length };
    }),
    sealPdf: vi.fn(async () => {}),
    savePreparedPdf: picker,
    releasePdf: vi.fn(async () => {}),
  };
  const request = { html: "<h1>Note</h1>", fileName: "note.pdf" };
  await saveAndroidPdf(plugin, request);
  expect(request.html).toBe("");
  expect(picker).toHaveBeenCalledWith({ token: "save", fileName: "note.pdf" });
  expect((await PDFDocument.load(saved)).getPageCount()).toBe(1);
  expect(plugin.releasePdf).toHaveBeenCalledWith({ token: "render" });
  expect(plugin.releasePdf).toHaveBeenCalledWith({ token: "save" });
});
it("releases an oversized render before opening a picker", async () => {
  const releasePdf = vi.fn(async () => {});
  const plugin = {
    renderPdf: async () => ({ token: "huge", byteLength: PDF_MAX_BYTES + 1 }),
    releasePdf,
  } as unknown as AndroidPdfPlugin;
  await expect(saveAndroidPdf(plugin, { html: "test", fileName: "note.pdf" })).rejects.toThrow(
    /too large/,
  );
  expect(releasePdf).toHaveBeenCalledWith({ token: "huge" });
});
