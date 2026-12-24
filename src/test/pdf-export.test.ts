/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/export-graphics", () => ({ captureExportGraphics: async () => new Map() }));
vi.mock("@/lib/pdf-finish", () => ({
  finishPdfOffThread: async (r: { base64: string }) => r.base64,
}));
import { buildPdfRequest, savePdf } from "@/lib/pdf-export";
import type { Task } from "@/types/board";
const task: Task = {
  id: "pdf",
  title: "Unicode తెలుగు / Note",
  status: "todo",
  priority: "medium",
  due: "",
  tags: [],
  deleted: false,
  deletedAt: null,
  blocks: [
    { id: "text", type: "text", text: "A paragraph with **bold** and తెలుగు." },
    { id: "code", type: "code", language: "text", code: "<script>not executable</script>" },
  ],
};
afterEach(() => {
  delete window.vellumPdf;
  vi.restoreAllMocks();
});
describe("direct PDF documents", () => {
  it("embeds rich text and Unicode into a standalone paginated document", async () => {
    const request = await buildPdfRequest([task]);
    expect(request.fileName).toBe("Unicode తెలుగు _ Note.pdf");
    expect(request.html).toContain("తెలుగు");
    expect(request.html).toContain("<strong>bold</strong>");
    expect(request.html).toContain("&lt;script&gt;");
    expect(request.html).toContain("size:A4");
    expect(request.html).toContain("default-src 'none'");
  });
  it("retains selected-language syntax tokens, custom text colors and safe links", async () => {
    const request = await buildPdfRequest(
      [
        {
          ...task,
          blocks: [
            {
              id: "code",
              type: "code",
              language: "python",
              code: 'import pandas as pd\nname = "green"\ncount = 42',
            },
            { id: "text", type: "text", text: "[Docs](https://example.com)\n```{#f04090}Pink```" },
          ],
        },
      ],
      {
        background: "#171717",
        foreground: "#eeeeee",
        accent: "#55aaff",
        elevated: "#282828",
        border: "#444444",
        syntax: { keyword: "#55aaff", string: "#44dd77", number: "#ff6677" },
      },
    );
    expect(request.html).toContain('class="tok-keyword"');
    expect(request.html).toContain('class="tok-string"');
    expect(request.html).toContain("--syntax-string:#44dd77");
    expect(request.html).toContain('href="https://example.com"');
    expect(request.html).toContain("color:#f04090");
    expect(request.html).toContain("background:transparent!important");
  });
  it("rejects an empty selection", async () => {
    await expect(buildPdfRequest([])).rejects.toThrow("Select at least one note");
  });
  it("uses the narrow direct save bridge and returns cancellation without printing", async () => {
    const save = vi.fn().mockResolvedValue({ cancelled: true });
    window.vellumPdf = { render: vi.fn().mockResolvedValue({ base64: "pdf" }), save };
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    expect(await savePdf([task])).toEqual({ cancelled: true });
    expect(save).toHaveBeenCalledOnce();
    expect(print).not.toHaveBeenCalled();
  });
  it("propagates a save failure so the UI can explain it", async () => {
    window.vellumPdf = {
      render: vi.fn().mockResolvedValue({ base64: "pdf" }),
      save: vi.fn().mockRejectedValue(Error("Destination unavailable")),
    };
    await expect(savePdf([task])).rejects.toThrow("Destination unavailable");
  });
  it("does not fall back to an unsupported print dialog in a browser", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    await expect(savePdf([task])).rejects.toThrow("Android and Windows");
    expect(print).not.toHaveBeenCalled();
  });
});
