import type { Note, ExportOptions } from './types';
import { writeVlm, resolveAsset } from './vlmBinary';
export type ExportFormat = 'vlm' | 'pdf' | 'docx' | 'md' | 'html' | 'txt';
export function downloadFile(bytes: BlobPart | Uint8Array, name: string, mime: string) {
  const b = bytes instanceof Uint8Array ? (bytes.slice().buffer as ArrayBuffer) : bytes;
  const url = URL.createObjectURL(new Blob([b], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
/** html2canvas predates CSS Color 4. Resolve modern computed colors only in its isolated clone. */
function normalizeCanvasColors(doc: Document) {
  const view = doc.defaultView;
  if (!view) return;
  const canvas = doc.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const rgb = (value: string) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return `rgba(${r},${g},${b},${a / 255})`;
  };
  const modern = /(?:color|oklch|oklab|lab|lch)\([^)]*\)/g;
  for (const element of Array.from(
    doc.querySelectorAll<HTMLElement | SVGElement>('html,body,body *'),
  )) {
    if (!element.style || ['SCRIPT', 'STYLE', 'META', 'LINK'].includes(element.tagName)) continue;
    const computed = view.getComputedStyle(element);
    for (const property of [
      'color',
      'background-color',
      'border-top-color',
      'border-right-color',
      'border-bottom-color',
      'border-left-color',
      'outline-color',
      'text-decoration-color',
      'fill',
      'stroke',
    ]) {
      const value = computed.getPropertyValue(property);
      if (value && modern.test(value))
        element.style.setProperty(property, value.replace(modern, rgb), 'important');
      modern.lastIndex = 0;
    }
    for (const property of ['background-image', 'box-shadow', 'text-shadow']) {
      const value = computed.getPropertyValue(property);
      if (value && modern.test(value))
        element.style.setProperty(property, value.replace(modern, rgb), 'important');
      modern.lastIndex = 0;
    }
  }
}
function exportClone(element: HTMLElement, options: ExportOptions) {
  const clone = element.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('[contenteditable]')
    .forEach((el) => el.removeAttribute('contenteditable'));
  clone
    .querySelectorAll(
      'button,select,.line-numbers,.code-bottom,.formula-bar,.table-footer,.chart-footer,.code-header',
    )
    .forEach((el) => el.remove());
  if (!options.images)
    clone.querySelectorAll('img').forEach((el) =>
      el.replaceWith(
        Object.assign(document.createElement('p'), {
          textContent: `[Image: ${el.alt || 'image'}]`,
        }),
      ),
    );
  clone
    .querySelectorAll('input')
    .forEach((el) => el.replaceWith(document.createTextNode(el.value)));
  clone.querySelectorAll('script,iframe,object,style').forEach((el) => el.remove());
  clone
    .querySelectorAll('*')
    .forEach((el) =>
      [...el.attributes]
        .filter((a) => a.name.startsWith('on'))
        .forEach((a) => el.removeAttribute(a.name)),
    );
  return clone;
}
export async function exportNote(
  note: Note,
  format: ExportFormat,
  options: ExportOptions,
  element: HTMLElement | null,
) {
  const safeName = note.title.replace(/[<>:"/\\|?*]/g, '-') || 'Untitled';
  const filtered = {
    ...note,
    assets: note.assets.filter((a) => (a.image ? options.images : options.attachments)),
    content: options.images
      ? note.content
      : note.content.replace(/!\[[^\]]*\]\([^)]+\)/g, '[Image omitted]'),
  };
  if (format === 'vlm') {
    downloadFile(await writeVlm(filtered), safeName + '.vlm', 'application/vnd.vellum');
    return;
  }
  if (format === 'md') {
    downloadFile(`# ${note.title}\n\n${filtered.content}`, safeName + '.md', 'text/markdown');
    return;
  }
  const clone = element
    ? exportClone(element, options)
    : Object.assign(document.createElement('div'), { textContent: filtered.content });
  if (format === 'txt') {
    downloadFile(
      note.title + '\n\n' + (clone.innerText || clone.textContent),
      safeName + '.txt',
      'text/plain',
    );
    return;
  }
  const themeStyles = options.theme ? getComputedStyle(document.documentElement) : null;
  const bg = themeStyles?.getPropertyValue('--paper').trim() || '#ffffff',
    fg = themeStyles?.getPropertyValue('--text').trim() || '#202722';
  const themeVars = options.theme
    ? [
        'paper',
        'surface',
        'soft',
        'text',
        'secondary',
        'muted',
        'border',
        'accent',
        'accent-soft',
        'graph-bg',
        'graph-grid',
        'graph-axis',
        'code-bg',
        'code-text',
      ]
        .map(
          (key) =>
            `--${key}:${getComputedStyle(document.documentElement).getPropertyValue('--' + key)};`,
        )
        .join('')
    : '--paper:#fff;--surface:#fff;--soft:#f5f5f5;--text:#202722;--secondary:#444;--muted:#777;--border:#ddd;--accent:#397f70;--accent-soft:#eff5ef;--graph-bg:#fff;--graph-grid:#ddd;--graph-axis:#999;--code-bg:#f5f5f5;--code-text:#333;';
  const styles = `:root,.pdf-export-root{${themeVars}}body{background:${bg};color:${fg};font:15px/1.7 Georgia,serif;max-width:900px;margin:48px auto;padding:0 30px}h1,h2,h3{line-height:1.3}h1{font-size:36px}pre{white-space:pre-wrap;background:${options.theme ? '#edf0e8' : '#f4f4f4'};color:#253f35;padding:20px;border-radius:8px;font:12px/1.7 monospace}img,svg{max-width:100%}table{border-collapse:collapse;width:100%;font:12px sans-serif}td,th{border:1px solid #d6dbd3;padding:8px}blockquote{border-left:3px solid #397f70;background:#eff5ef;padding:12px 20px}.data-block{display:inline-block;vertical-align:top;width:48%;margin:1%}.block-header{font:12px sans-serif;padding:8px}.chart-body{height:215px}.graph-card{max-width:400px}a{color:#397f70}`;
  let safeCustomCSS = '';
  if (options.theme) {
    try {
      safeCustomCSS = (await import('./cssSanitizer')).sanitizeCSS(
        localStorage.getItem('vellum-settings')
          ? JSON.parse(localStorage.getItem('vellum-settings')!).customCSS || ''
          : '',
      );
    } catch {}
  }
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${safeName.replace(/[<&]/g, '')}</title><style>${styles} ${safeCustomCSS}</style></head><body class="vellum-theme-scope"><h1>${note.title.replace(/[<&]/g, '')}</h1>${clone.innerHTML}</body></html>`;
  if (format === 'html') {
    downloadFile(html, safeName + '.html', 'text/html');
    return;
  }
  if (format === 'docx') {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun } = await import('docx');
    const paragraphs: InstanceType<typeof Paragraph>[] = [
      new Paragraph({ text: note.title, heading: HeadingLevel.TITLE }),
    ];
    if (element) {
      const render = (await import('html2canvas')).default;
      const originals = element.querySelectorAll('.chart-block,.graph-card');
      const copies = clone.querySelectorAll('.chart-block,.graph-card');
      for (let i = 0; i < originals.length; i++) {
        try {
          const canvas = await render(originals[i] as HTMLElement, {
            backgroundColor: bg,
            onclone: normalizeCanvasColors,
            scale: 1.5,
            logging: false,
          });
          const img = document.createElement('img');
          img.src = canvas.toDataURL('image/png');
          img.alt = 'Data visualization';
          img.dataset.graphic = 'true';
          img.width = 480;
          copies[i]?.replaceWith(img);
        } catch {
          /* text-only fallback when canvas is unavailable */
        }
      }
    }
    const blocks = Array.from(clone.querySelectorAll('h1,h2,h3,p,pre,blockquote,table,img'));
    for (const block of blocks) {
      if (block.closest('pre') && block.tagName !== 'PRE') continue;
      if (
        block.tagName === 'IMG' &&
        (options.images || (block as HTMLElement).dataset.graphic === 'true')
      ) {
        try {
          const img = block as HTMLImageElement;
          const bytes = new Uint8Array(await (await fetch(img.src)).arrayBuffer());
          const type = img.src.includes('image/jpeg') ? 'jpg' : 'png';
          paragraphs.push(
            new Paragraph({
              children: [
                new ImageRun({
                  data: bytes,
                  type,
                  transformation: {
                    width: 480,
                    height: Math.min(
                      500,
                      (480 * (img.naturalHeight || 300)) / (img.naturalWidth || 480),
                    ),
                  },
                }),
              ],
            }),
          );
        } catch {
          /* broken image omitted */
        }
        continue;
      }
      const text =
        block.tagName === 'TABLE'
          ? Array.from(block.querySelectorAll('tr'))
              .map((r) =>
                Array.from(r.querySelectorAll('td,th'))
                  .map((c) => c.textContent)
                  .join('  |  '),
              )
              .join('\n')
          : block.textContent || '';
      paragraphs.push(
        new Paragraph({
          heading:
            block.tagName === 'H1'
              ? HeadingLevel.HEADING_1
              : block.tagName === 'H2'
                ? HeadingLevel.HEADING_2
                : block.tagName === 'H3'
                  ? HeadingLevel.HEADING_3
                  : undefined,
          children: [
            new TextRun({
              text,
              font: block.tagName === 'PRE' ? 'Consolas' : undefined,
              size: block.tagName === 'PRE' ? 20 : 24,
            }),
          ],
        }),
      );
    }
    downloadFile(
      await Packer.toBlob(new Document({ sections: [{ children: paragraphs }] })),
      safeName + '.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    return;
  }
  if (format === 'pdf') {
    const [{ PDFDocument }, html2canvas] = await Promise.all([
      import('pdf-lib'),
      import('html2canvas').then((m) => m.default),
    ]);
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:-12000px;top:0;width:900px;padding:36px;background:${bg};color:${fg};font:15px/1.7 Georgia,serif;${themeVars}`;
    const scopedStyle = document.createElement('style');
    scopedStyle.textContent = styles.replace(/body\{/g, '.pdf-export-root{');
    host.className = 'pdf-export-root' + (options.theme ? ' vellum-theme-scope' : '');
    scopedStyle.textContent += safeCustomCSS;
    host.appendChild(scopedStyle);
    const heading = document.createElement('h1');
    heading.textContent = note.title;
    host.append(heading, clone);
    document.body.appendChild(host);
    try {
      const canvas = await html2canvas(host, {
        backgroundColor: bg,
        onclone: normalizeCanvasColors,
        scale: 1.5,
        useCORS: false,
        logging: false,
      });
      const pdf = await PDFDocument.create();
      const pageWidth = 595.28,
        pageHeight = 841.89,
        margin = 36,
        usableWidth = pageWidth - margin * 2;
      const sliceHeight = Math.floor(((pageHeight - margin * 2) * canvas.width) / usableWidth);
      for (let y = 0; y < canvas.height; y += sliceHeight) {
        const slice = document.createElement('canvas');
        slice.width = canvas.width;
        slice.height = Math.min(sliceHeight, canvas.height - y);
        slice
          .getContext('2d')!
          .drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
        const image = await pdf.embedPng(slice.toDataURL('image/png'));
        const page = pdf.addPage([pageWidth, pageHeight]);
        const h = (slice.height * usableWidth) / canvas.width;
        page.drawImage(image, {
          x: margin,
          y: pageHeight - margin - h,
          width: usableWidth,
          height: h,
        });
      }
      if (options.attachments)
        for (const a of note.assets.filter((a) => !a.image)) {
          const loaded = await resolveAsset(note, a);
          await pdf.attach(new Uint8Array(loaded.bytes), a.name, {
            mimeType: a.mime,
            description: 'Attached from Vellum',
          });
        }
      downloadFile(await pdf.save(), safeName + '.pdf', 'application/pdf');
    } finally {
      host.remove();
    }
  }
}
