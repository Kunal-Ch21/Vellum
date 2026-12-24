/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { PDFArray as PdfArray } from "pdf-lib";
import type { ExportTheme } from "./export-theme";
export type PdfLink = { page: number; rect: number[]; href: string };
export type PdfDestination = { name: string; page: number; x: number; y: number };
export type PdfRenderResult = {
  base64?: string;
  bytes?: Uint8Array;
  links?: PdfLink[];
  destinations?: PdfDestination[];
};
/** A real full-page underlay, independent of HTML content bounds and printer margins.
 * Existing text, vectors and Chromium link annotations remain editable/selectable.
 */
export function finishPdf(
  rendered: PdfRenderResult,
  theme?: ExportTheme,
  binary?: false,
): Promise<string>;
export function finishPdf(
  rendered: PdfRenderResult,
  theme: ExportTheme | undefined,
  binary: true,
): Promise<Uint8Array>;
export async function finishPdf(
  rendered: PdfRenderResult,
  theme?: ExportTheme,
  binary = false,
): Promise<string | Uint8Array> {
  const { PDFDocument, PDFName, PDFString, rgb } = await import("pdf-lib");
  const source = rendered.bytes ?? rendered.base64;
  if (!source) throw Error("PDF data is missing.");
  const pdf = await PDFDocument.load(source);
  const color = theme?.background ?? "#ffffff";
  if (!/^#[a-f\d]{6}$/i.test(color) && !/^#[a-f\d]{3}$/i.test(color))
    throw Error("Invalid PDF background color.");
  const hex =
    color.length === 4
      ? color
          .slice(1)
          .split("")
          .map((c) => c + c)
          .join("")
      : color.slice(1);
  const fill = rgb(
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
  );
  let image;
  const wallpaper = theme?.backgroundImage?.match(
    /^url\(["']?(data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)["']?\)$/i,
  )?.[1];
  if (wallpaper) {
    if (/^data:image\/png;/i.test(wallpaper)) image = await pdf.embedPng(wallpaper);
    else if (/^data:image\/jpe?g;/i.test(wallpaper)) image = await pdf.embedJpg(wallpaper);
    else throw Error("Wallpaper must be converted to PNG before PDF composition.");
  }
  let pageIndex = 0;
  for (const page of pdf.getPages()) {
    if (++pageIndex % 3 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
    page.node.normalize();
    const before = (page.node.Contents() as PdfArray | undefined)?.size() ?? 0;
    const { width, height } = page.getSize();
    page.drawRectangle({ x: 0, y: 0, width, height, color: fill });
    if (image) {
      const s = Math.max(width / image.width, height / image.height);
      page.drawImage(image, {
        x: (width - image.width * s) / 2,
        y: (height - image.height * s) / 2,
        width: image.width * s,
        height: image.height * s,
      });
    }
    // Drawing adds a fresh content stream to a loaded page; move it before all
    // original streams so backgrounds never obscure text, code or links.
    const contents = page.node.Contents() as PdfArray;
    const newStreams = [];
    while (contents.size() > before) {
      newStreams.push(contents.get(before));
      contents.remove(before);
    }
    newStreams.forEach((ref, i) => contents.insert(i, ref));
  }
  // Link annotations from Android's Canvas compositor are added explicitly;
  // Chromium's native PDF links are left untouched.
  const pages = pdf.getPages();
  for (const link of rendered.links ?? []) {
    const page = pages[link.page];
    if (!page || link.rect.length !== 4 || !link.rect.every(Number.isFinite)) continue;
    const fields: Record<string, unknown> = {
      Type: "Annot",
      Subtype: "Link",
      Rect: link.rect,
      Border: [0, 0, 0],
    };
    if (/^(https?:|mailto:|tel:)/i.test(link.href))
      fields["A"] = { Type: "Action", S: "URI", URI: PDFString.of(link.href) };
    else if (link.href.startsWith("#")) {
      const target = rendered.destinations?.find((d) => d.name === link.href.slice(1));
      if (!target || !pages[target.page]) continue;
      fields["Dest"] = [pages[target.page]!.ref, PDFName.of("XYZ"), target.x, target.y, null];
    } else continue;
    page.node.addAnnot(pdf.context.register(pdf.context.obj(fields as never)));
  }
  return binary ? pdf.save({ objectsPerTick: 15 }) : pdf.saveAsBase64({ objectsPerTick: 15 });
}

/** Keep PDF parsing/compression off the WebView main thread. */
export function finishPdfOffThread(
  rendered: PdfRenderResult,
  theme?: ExportTheme,
  binary?: false,
): Promise<string>;
export function finishPdfOffThread(
  rendered: PdfRenderResult,
  theme: ExportTheme | undefined,
  binary: true,
): Promise<Uint8Array>;
export async function finishPdfOffThread(
  rendered: PdfRenderResult,
  theme?: ExportTheme,
  binary = false,
): Promise<string | Uint8Array> {
  let prepared = theme;
  const source = theme?.backgroundImage?.match(
    /^url\(["']?(data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)["']?\)$/i,
  )?.[1];
  if (source) {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    prepared = { ...theme!, backgroundImage: `url("${canvas.toDataURL("image/png")}")` };
  }
  if (typeof Worker === "undefined")
    return binary ? finishPdf(rendered, prepared, true) : finishPdf(rendered, prepared);
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./pdf-worker.ts", import.meta.url), { type: "module" });
    const timer = setTimeout(() => {
      worker.terminate();
      reject(Error("PDF composition timed out. Try exporting fewer notes."));
    }, 180000);
    const end = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    worker.onmessage = (e) => {
      end();
      if (e.data.error) reject(Error(e.data.error));
      else resolve(binary ? new Uint8Array(e.data.bytes) : e.data.base64);
    };
    worker.onerror = () => {
      end();
      reject(Error("PDF processing could not start. Please reopen Vellum and retry."));
    };
    const transfer = rendered.bytes ? [rendered.bytes.buffer as ArrayBuffer] : [];
    worker.postMessage({ rendered, theme: prepared, binary }, transfer);
  });
}
