/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName, PDFArray, PDFDict, rgb } from "pdf-lib";
import { finishPdf } from "@/lib/pdf-finish";
const theme = {
  background: "#171717",
  foreground: "#eee",
  accent: "#6faaff",
  elevated: "#282828",
  border: "#444",
};
describe("PDF page composition", () => {
  it("adds a full-sheet underlay before original content on every page, including sparse final pages", async () => {
    const source = await PDFDocument.create();
    for (let i = 0; i < 3; i++)
      source
        .addPage([595, 842])
        .drawRectangle({ x: 80, y: 80, width: 20, height: 20, color: rgb(1, 0, 0) });
    const result = await PDFDocument.load(
      await finishPdf({ base64: await source.saveAsBase64() }, theme),
    );
    expect(result.getPageCount()).toBe(3);
    for (const page of result.getPages()) {
      const streams = page.node.Contents() as PDFArray;
      expect(streams.size()).toBeGreaterThanOrEqual(2);
      expect(page.getSize()).toEqual({ width: 595, height: 842 });
    }
  });
  it("adds actual external URI links and internal document destinations from Android layout coordinates", async () => {
    const source = await PDFDocument.create();
    source.addPage();
    source.addPage();
    const result = await PDFDocument.load(
      await finishPdf(
        {
          base64: await source.saveAsBase64(),
          links: [
            { page: 0, rect: [36, 720, 150, 735], href: "https://example.com" },
            { page: 0, rect: [36, 680, 150, 695], href: "#second" },
            { page: 0, rect: [36, 640, 150, 655], href: "javascript:alert(1)" },
          ],
          destinations: [{ page: 1, name: "second", x: 36, y: 800 }],
        },
        theme,
      ),
    );
    const annots = result.getPage(0).node.Annots()!;
    expect(annots.size()).toBe(2);
    const link = result.context.lookup(annots.get(0), PDFDict);
    expect(link.get(PDFName.of("Subtype"))).toEqual(PDFName.of("Link"));
    const destination = result.context.lookup(annots.get(1), PDFDict);
    expect(destination.has(PDFName.of("Dest"))).toBe(true);
  });
  it("rejects invalid background values rather than emitting unexpected drawing operators", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    await expect(
      finishPdf({ base64: await pdf.saveAsBase64() }, { ...theme, background: "bad" }),
    ).rejects.toThrow("Invalid PDF background");
  });
});
