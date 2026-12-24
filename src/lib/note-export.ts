import { structuredHtml, structuredText } from "./structured";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { packNote } from "./nlm-note";
import { storage } from "./storage";
import { packWorkspace } from "./vlm-package";
import { captureExportGraphics, type ExportGraphics } from "./export-graphics";
import type { ExportTheme } from "./export-theme";
import { DEFAULT_CONFIG } from "./board-helpers";
import { stripMarkdown } from "./board-helpers";
import type { Task } from "@/types/board";
import { saveExport } from "./platform";
import { parseMarkdown } from "./markdown";
export type NoteFormat = "docx" | "md" | "txt" | "html" | "json";
export const noteMarkdown = (t: Task) =>
  `# ${t.title}\n\n` +
  t.blocks
    .map((b) => {
      switch (b.type) {
        case "checklist":
        case "structure":
        case "algorithm":
          return structuredText(b);
        case "text":
          return b.text;
        case "heading":
          return "## " + b.text;
        case "code":
          return "```" + b.language + "\n" + b.code + "\n```";
        case "image":
          return b.images.map((i) => `![${i.caption}](${i.src})`).join("\n\n");
        case "table":
          return [
            b.columns.map((c) => c.name),
            b.columns.map(() => "---"),
            ...b.rows.map((r) => b.columns.map((c) => r.cells[c.id] ?? "")),
          ]
            .map(
              (row) =>
                "| " +
                row.map((v) => v.replaceAll("|", "\\|").replaceAll("\n", " ")).join(" | ") +
                " |",
            )
            .join("\n");
        case "chart":
          return `### ${b.title || "Chart"}\n\nChart type: ${b.kind}. Source table: ${t.blocks.find((x) => x.id === b.tableId && x.type === "table")?.id ?? "none"}. See the source table in this document for data.`;
        case "graph":
          return (
            `### ${b.title || "Graph"}\n\n` +
            b.series.map((s) => `${s.expr}${s.visible ? "" : " (hidden)"}`).join("\n\n")
          );
      }
    })
    .join("\n\n");
const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
/** The line drawn round each block when "outlines" is ticked. Lines inside content are separate. */
export const outlineCSS = (color: string) =>
  `.vellum-block{border:1px solid ${color};border-radius:8px;padding:8pt 10pt;margin:8pt 0}.vellum-block>*:first-child{margin-top:0}.vellum-block>*:last-child{margin-bottom:0}`;
export const noteHTML = (t: Task, graphics?: ExportGraphics, outlines = false) =>
  `<article><h1>${esc(t.title)}</h1>` +
  t.blocks
    .map((b) => {
      const html = blockHTML(t, b, graphics);
      return outlines ? `<div class="vellum-block">${html}</div>` : html;
    })
    .join("") +
  "</article>";
function blockHTML(t: Task, b: Task["blocks"][number], graphics?: ExportGraphics) {
  if (b.type === "checklist" || b.type === "structure" || b.type === "algorithm")
    return structuredHtml(b);
  if (b.type === "text") return parseMarkdown(b.text);
  if (b.type === "heading") return `<h2>${esc(b.text)}</h2>`;
  if (b.type === "code") return `<pre><code>${esc(b.code)}</code></pre>`;
  if (b.type === "image")
    return b.images
      .filter((i) => /^data:image\//.test(i.src))
      .map(
        (i) =>
          `<figure><img src="${esc(i.src)}" alt="${esc(i.caption)}"><figcaption>${esc(i.caption)}</figcaption></figure>`,
      )
      .join("");
  if (b.type === "table")
    return `<h3>${esc(b.name)}</h3><table><thead><tr>${b.columns.map((c) => `<th>${esc(c.name)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => "<tr>" + b.columns.map((c) => `<td>${esc(r.cells[c.id] ?? "")}</td>`).join("") + "</tr>").join("")}</tbody></table>`;
  const image = graphics?.get(t.id + ":" + b.id);
  if (image)
    return `<figure><h3>${esc(b.title)}</h3><img src="${image}" alt="${esc(b.title || b.type)}"></figure>`;
  return `<pre>${esc(b.type === "graph" ? b.title + "\n" + b.series.map((s) => s.expr).join("\n") : `${b.title} (${b.kind}) — see source table data`)}</pre>`;
}
export async function exportNotes(
  tasks: Task[],
  format: NoteFormat,
  theme?: ExportTheme,
  outlines = false,
) {
  const name =
    (tasks.length === 1 ? tasks[0]!.title : "Vellum notes")
      .replace(/[<>:"/\\|?*\p{Cc}]/gu, "_")
      .slice(0, 90) || "Vellum notes";
  const graphics =
    format === "docx" || format === "html"
      ? await captureExportGraphics(tasks, theme)
      : new Map<string, string>();
  let blob: Blob;
  if (format === "docx") {
    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      HeadingLevel,
      Table,
      TableRow,
      TableCell,
      ImageRun,
    } = await import("docx");
    const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];
    for (const [idx, t] of tasks.entries()) {
      children.push(
        new Paragraph({ text: t.title, heading: HeadingLevel.TITLE, pageBreakBefore: idx > 0 }),
      );
      for (const b of t.blocks) {
        const first = children.length;
        if (b.type === "table") {
          children.push(new Paragraph({ text: b.name, heading: HeadingLevel.HEADING_2 }));
          children.push(
            new Table({
              rows: [
                new TableRow({
                  children: b.columns.map(
                    (c) =>
                      new TableCell({
                        children: [
                          new Paragraph({ children: [new TextRun({ text: c.name, bold: true })] }),
                        ],
                      }),
                  ),
                }),
                ...b.rows.map(
                  (r) =>
                    new TableRow({
                      children: b.columns.map(
                        (c) => new TableCell({ children: [new Paragraph(r.cells[c.id] ?? "")] }),
                      ),
                    }),
                ),
              ],
            }),
          );
        } else if (b.type === "image") {
          for (const image of b.images) {
            try {
              if (!/^data:image\/(png|jpeg|jpg);base64,/.test(image.src))
                throw Error("Unsupported image");
              const bytes = Uint8Array.from(atob(image.src.split(",")[1]!), (c) => c.charCodeAt(0));
              const bitmap = await createImageBitmap(new Blob([bytes]));
              const width = Math.min(550, bitmap.width);
              children.push(
                new Paragraph({
                  children: [
                    new ImageRun({
                      type: image.src.includes("image/png") ? "png" : "jpg",
                      data: bytes,
                      transformation: { width, height: (width * bitmap.height) / bitmap.width },
                    }),
                  ],
                }),
              );
              bitmap.close();
            } catch {
              children.push(
                new Paragraph("[Image — use PDF/HTML or .vlm backup for the original image]"),
              );
            }
            if (image.caption) children.push(new Paragraph(image.caption));
          }
        } else if (
          (b.type === "chart" ||
            b.type === "graph" ||
            b.type === "structure" ||
            b.type === "algorithm") &&
          graphics.has(t.id + ":" + b.id)
        ) {
          const data = graphics.get(t.id + ":" + b.id)!;
          const image = new Image();
          image.src = data;
          await image.decode();
          const width = 550,
            height = Math.round((width * image.naturalHeight) / image.naturalWidth);
          children.push(
            new Paragraph({ text: b.title, heading: HeadingLevel.HEADING_2 }),
            new Paragraph({
              children: [
                new ImageRun({
                  type: "png",
                  data: Uint8Array.from(atob(data.split(",")[1]!), (c) => c.charCodeAt(0)),
                  transformation: { width, height },
                }),
              ],
            }),
          );
        } else if (b.type === "heading")
          children.push(new Paragraph({ text: b.text, heading: HeadingLevel.HEADING_2 }));
        else {
          const text =
            b.type === "checklist" || b.type === "structure" || b.type === "algorithm"
              ? structuredText(b)
              : b.type === "text"
                ? b.text
                : b.type === "code"
                  ? b.code
                  : b.type === "graph"
                    ? b.title + "\n" + b.series.map((s) => s.expr).join("\n")
                    : `${b.title} (${b.kind}) — chart data is preserved in the source table; use PDF for the visual chart.`;
          for (const line of (b.type === "text"
            ? text.replace(/\\([\\`*_~[\](){}<>#+\-.!|])/g, "$1")
            : text
          ).split("\n"))
            children.push(
              new Paragraph({
                children: [
                  new TextRun({
                    text: line,
                    ...(b.type === "code" ? { font: "Courier New" } : {}),
                  }),
                ],
              }),
            );
        }
        if (outlines && children.length > first) {
          const inside = children.splice(first);
          children.push(
            new Table({
              width: { size: 100, type: "pct" },
              margins: { top: 100, bottom: 100, left: 140, right: 140 },
              rows: [new TableRow({ children: [new TableCell({ children: inside })] })],
            }),
            new Paragraph(""),
          );
        }
      }
    }
    blob = await Packer.toBlob(
      new Document({
        sections: [{ children }],
        ...(theme
          ? {
              background: { color: theme.background.slice(1) },
              styles: {
                default: { document: { run: { color: theme.foreground.slice(1) } } },
                paragraphStyles: [
                  {
                    id: "Title",
                    name: "Title",
                    basedOn: "Normal",
                    run: { color: theme.accent.slice(1) },
                  },
                  {
                    id: "Heading2",
                    name: "Heading 2",
                    basedOn: "Normal",
                    run: { color: theme.accent.slice(1) },
                  },
                ],
              },
            }
          : {}),
      }),
    );
  } else if (format === "json")
    blob =
      tasks.length === 1
        ? packNote(tasks[0]!)
        : packWorkspace({
            format: "vellum-workspace",
            version: "v6",
            exportDate: new Date().toISOString(),
            board: {
              tasks: Object.fromEntries(tasks.map((t) => [t.id, t])),
              columnOrder: ["todo", "inprogress", "done"],
              columns: {
                todo: tasks.filter((t) => t.status === "todo").map((t) => t.id),
                inprogress: tasks.filter((t) => t.status === "inprogress").map((t) => t.id),
                done: tasks.filter((t) => t.status === "done").map((t) => t.id),
              },
              folders: [...new Set(tasks.map((t) => t.folderId).filter(Boolean))].map((id) => ({
                id: id!,
                name:
                  storage.loadBoard()?.folders?.find((f) => f.id === id)?.name ?? "Imported folder",
              })),
              edges: [],
            },
            config: DEFAULT_CONFIG,
          });
  else if (format === "html")
    blob = new Blob(
      [
        '<!doctype html><html><head><meta charset="utf-8"><title>' +
          esc(name) +
          "</title><style>body{max-width:850px;margin:40px auto;padding:24px;font:16px/1.7 system-ui;color:#20242a}article+article{break-before:page;border-top:1px solid #ccc}img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:8px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f4f6;padding:15px}a{color:#254ca0}</style></head><body>" +
          (theme
            ? `<style>body{background:${theme.background};color:${theme.foreground};${theme.backgroundImage ? `background-image:${theme.backgroundImage};background-size:cover;background-position:center;` : ""}}pre,th{background:${theme.elevated}}td,th,article+article{border-color:${theme.border}}a,h1,h2,h3{color:${theme.accent}}</style>`
            : "") +
          (outlines ? `<style>${outlineCSS(theme?.border ?? "#c9cdd2")}</style>` : "") +
          tasks.map((t) => noteHTML(t, graphics, outlines)).join("\n") +
          "</body></html>",
      ],
      { type: "text/html" },
    );
  else
    blob = new Blob(
      [
        tasks
          .map((t) => (format === "txt" ? stripMarkdown(noteMarkdown(t)) : noteMarkdown(t)))
          .join("\n\n---\n\n"),
      ],
      { type: format === "md" ? "text/markdown" : "text/plain" },
    );
  await saveExport(
    blob,
    name + "." + (format === "json" ? (tasks.length === 1 ? "nlm" : "vlm") : format),
  );
}
