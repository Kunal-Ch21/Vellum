/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Task } from "@/types/board";
import type { ExportTheme } from "./export-theme";
import { captureExportGraphics } from "./export-graphics";
import { cellKey, computeTable } from "./table-formula";
import { highlightCode } from "./markdown";
import { finishPdfOffThread, type PdfRenderResult } from "./pdf-finish";
import { saveAndroidPdf, type AndroidPdfPlugin } from "./android-pdf";
import { noteHTML, outlineCSS } from "./note-export";
export type PdfRequest = { html: string; fileName: string };
export type PdfResult = { cancelled?: boolean };
export type PdfSaveRequest = { fileName: string; base64: string };
declare global {
  interface Window {
    vellumPdf?: {
      render: (request: PdfRequest) => Promise<PdfRenderResult>;
      save: (request: PdfSaveRequest) => Promise<PdfResult>;
    };
  }
}
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
export async function buildPdfRequest(
  tasks: Task[],
  theme?: ExportTheme,
  outlines = false,
): Promise<PdfRequest> {
  if (!tasks.length) throw Error("Select at least one note.");
  const title = tasks.length === 1 ? tasks[0]!.title : "Vellum notes";
  const fileName =
    (title.replace(/[<>:"/\\|?*\p{Cc}]/gu, "_").slice(0, 90) || "Vellum notes") + ".pdf";
  const graphics = await captureExportGraphics(tasks, theme);
  const body = tasks.map((t) => noteHTML(t, graphics, outlines)).join("\n");
  // Treat imported content as data, even inside the isolated conversion renderer.
  const doc = new DOMParser().parseFromString(body, "text/html");
  doc.querySelectorAll("article").forEach((article, index) => {
    article.id = "vellum-note-" + index;
    const codeBlocks = tasks[index]!.blocks.filter((b) => b.type === "code");
    // Only standalone code blocks create pre elements in noteHTML.
    article.querySelectorAll("pre code").forEach((code, i) => {
      const block = codeBlocks[i];
      if (block) code.innerHTML = highlightCode(block.code, block.language);
    });
    const tables = tasks[index]!.blocks.filter((b) => b.type === "table");
    article.querySelectorAll("table").forEach((table, tableIndex) => {
      const block = tables[tableIndex];
      if (!block) return;
      const calc = computeTable(block);
      table.querySelectorAll("tbody tr").forEach((row, rowIndex) =>
        row.querySelectorAll("td").forEach((cell, colIndex) => {
          const column = block.columns[colIndex]!,
            r = block.rows[rowIndex]!;
          const value = calc.get(cellKey(r.id, column.id))?.display ?? r.cells[column.id] ?? "";
          cell.textContent =
            column.type === "check" ? (r.cells[column.id] === "true" ? "☑" : "☐") : value;
          if (column.type === "image" && /^data:image\//i.test(value)) {
            const image = doc.createElement("img");
            image.src = value;
            image.alt = "Table image";
            cell.replaceChildren(image);
          }
        }),
      );
    });
  });
  doc.querySelectorAll("script,iframe,object,embed,form,link,meta,base").forEach((e) => e.remove());
  doc.querySelectorAll("*").forEach((e) => {
    for (const attr of [...e.attributes])
      if (attr.name.startsWith("on") || attr.name === "srcdoc") e.removeAttribute(attr.name);
    if (e.hasAttribute("href") && !/^(https?:|mailto:|tel:|#)/i.test(e.getAttribute("href")!))
      e.removeAttribute("href");
    if (
      e.hasAttribute("src") &&
      !/^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(e.getAttribute("src")!)
    )
      e.removeAttribute("src");
  });
  doc.querySelectorAll<HTMLAnchorElement>('a[href^="#note="]').forEach((a) => {
    let id: string;
    try {
      id = decodeURIComponent(a.getAttribute("href")!.slice(6));
    } catch {
      return;
    }
    const index = tasks.findIndex((t) => t.id === id);
    if (index >= 0) a.setAttribute("href", "#vellum-note-" + index);
  });
  const t = theme ?? {
    background: "#fff",
    foreground: "#17202a",
    accent: "#254ca0",
    elevated: "#f3f4f6",
    border: "#c9cdd2",
  };
  const syntax = t.syntax ?? {
    background: t.elevated,
    foreground: t.foreground,
    comment: "#637080",
    string: "#21834c",
    keyword: t.accent,
    number: "#c5354a",
    function: "#996000",
    type: "#277c9e",
  };
  const syntaxCSS = Object.entries(syntax)
    .map(([k, v]) => `--syntax-${k}:${v};`)
    .join("");
  return {
    fileName,
    html: `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:;"><title>${escape(title)}</title><style>
 @page{size:A4;margin:16mm;}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}:root{${syntaxCSS}}html,body{margin:0;padding:0;width:100%;min-width:0;background:transparent!important;}article{width:100%;min-width:0;overflow-wrap:anywhere;}body{font:11pt/1.55 system-ui,Arial,sans-serif;color:${t.foreground};}article+article{break-before:page;}h1{font-size:25pt;line-height:1.18;overflow-wrap:anywhere;border-bottom:1px solid ${t.border};padding-bottom:14pt;}h2,h3,h4{break-after:avoid;line-height:1.25;color:inherit;}img,svg{max-width:100%;height:auto;}figure{margin:12pt 0;break-inside:avoid;}figcaption{font-size:9pt;}table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9pt;}th,td{border:1px solid ${t.border};padding:5pt;overflow-wrap:anywhere;}thead{display:table-header-group;}tr{break-inside:avoid;}th{background:${t.elevated};}pre{background:var(--syntax-background);color:var(--syntax-foreground);padding:9pt;white-space:pre-wrap;overflow-wrap:anywhere;}a{color:${t.accent};text-decoration:underline;}code{font-family:monospace;font-size:9pt;}p{orphans:2;widows:2;}blockquote{border-left:3px solid ${t.accent};padding-left:12pt;margin-left:0;color:inherit;}code:not(pre code){background:${t.elevated};padding:1pt 3pt;border-radius:3pt;} .tok-comment{color:var(--syntax-comment)}:is(.tok-string,.tok-regexp,.tok-addition){color:var(--syntax-string)}:is(.tok-keyword,.tok-selector-tag,.tok-tag,.tok-meta){color:var(--syntax-keyword);font-weight:600}:is(.tok-number,.tok-attr,.tok-deletion){color:var(--syntax-number)}:is(.tok-fn,.tok-title,.tok-section){color:var(--syntax-function)}:is(.tok-type,.tok-variable,.tok-symbol,.tok-selector-class,.tok-selector-id){color:var(--syntax-type)}:is(.tok-strong,.tok-section){font-weight:700}.tok-emphasis{font-style:italic}${outlines ? outlineCSS(t.border) : ""}

 </style></head><body>${doc.body.innerHTML}</body></html>`,
  };
}
export async function savePdf(
  tasks: Task[],
  theme?: ExportTheme,
  onStage?: (stage: string) => void,
  outlines = false,
): Promise<PdfResult> {
  onStage?.("Preparing content…");
  await new Promise<void>((r) => setTimeout(r, 0));
  const request = await buildPdfRequest(tasks, theme, outlines);
  if (!window.vellumPdf && Capacitor.getPlatform() === "android") {
    return saveAndroidPdf(registerPlugin<AndroidPdfPlugin>("VellumPdf"), request, theme, onStage);
  }
  const bridge =
    window.vellumPdf ??
    (Capacitor.isNativePlatform()
      ? (() => {
          const plugin = registerPlugin<{
            renderPdf: (r: PdfRequest) => Promise<PdfRenderResult>;
            savePdf: (r: PdfSaveRequest) => Promise<PdfResult>;
          }>("VellumPdf");
          return {
            render: (r: PdfRequest) => plugin.renderPdf(r),
            save: (r: PdfSaveRequest) => plugin.savePdf(r),
          };
        })()
      : undefined);
  if (!bridge)
    throw Error(
      "Direct PDF saving is available in the Android and Windows apps. Use HTML export in the website.",
    );
  onStage?.("Rendering PDF pages…");
  const rendered = await bridge.render(request);
  request.html = "";
  onStage?.("Applying colors and links…");
  const base64 = await finishPdfOffThread(rendered, theme);
  onStage?.("Choose where to save…");
  return bridge.save({ fileName: request.fileName, base64 });
}
