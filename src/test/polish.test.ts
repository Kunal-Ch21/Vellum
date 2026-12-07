/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect } from "vitest";
import { PALETTES } from "@/lib/palettes";
import { searchTask } from "@/lib/search";
import { DEFAULT_CONFIG, normalizeConfig } from "@/lib/board-helpers";
import { DEMO_BOARD } from "@/lib/demo-board";
import { nextNotePosition, moveNote } from "@/lib/notebook";
import { parseMarkdown } from "@/lib/markdown";
import { mergeImportedTasks } from "@/lib/import-merge";
import { noteMarkdown, noteHTML } from "@/lib/note-export";
const sample = () => ({
  ...structuredClone(DEMO_BOARD.tasks["welcome"]!),
  title: "Constellations and notebooks",
  blocks: [{ id: "text", type: "text" as const, text: "A field of possibilities" }],
});
describe("same-version polish", () => {
  it("offers 16 unique palettes, including Forest, Crimson and Midnight Blue", () => {
    expect(PALETTES).toHaveLength(16);
    expect(new Set(PALETTES.map((p) => p.id)).size).toBe(16);
    expect(PALETTES.map((p) => p.id)).toEqual(
      expect.arrayContaining(["forest", "crimson", "midnight-blue"]),
    );
  });
  it("matches partial titles and body words without noncontiguous fuzzy matching", () => {
    expect(searchTask(sample(), "constell")).not.toBeNull();
    expect(searchTask(sample(), "possib")).not.toBeNull();
    expect(searchTask(sample(), "constell possib")).not.toBeNull();
    expect(searchTask(sample(), "cstll")).toBeNull();
  });
  it("ranks exact matches above partial matches", () => {
    expect(searchTask(sample(), "notebooks")!.score).toBeGreaterThan(
      searchTask(sample(), "noteb")!.score,
    );
  });
  it("migrates the old Midnight mode to Dark with a Midnight Blue palette", () => {
    const c = normalizeConfig({ ...DEFAULT_CONFIG, theme: "midnight" });
    expect(c.theme).toBe("dark");
    expect(c.colorTheme).toBe("midnight-blue");
  });
  it("rejects invalid saved viewport values", () => {
    const c = normalizeConfig({
      ...DEFAULT_CONFIG,
      canvasViews: { good: { x: 30, y: 40, zoom: 1.2 }, bad: { x: Infinity, y: 0, zoom: 1 } },
    });
    expect(Object.keys(c.canvasViews!)).toEqual(["good"]);
  });
  it("places new notes away from existing canvas cards", () => {
    const b = structuredClone(DEMO_BOARD);
    const p = nextNotePosition(b);
    expect(Object.values(b.tasks).some((t) => t.pos?.x === p.x && t.pos?.y === p.y)).toBe(false);
  });
  it("clears deleted-folder provenance on an explicit move", () => {
    const t = sample(),
      b = {
        ...structuredClone(DEMO_BOARD),
        tasks: { [t.id]: { ...t, previousFolderId: "old" } },
        folders: [{ id: "new", name: "New" }],
      };
    expect(moveNote(b, t.id, "new").tasks[t.id]!.previousFolderId).toBeUndefined();
  });
  it("blocks unsafe markdown link schemes but preserves note and relative links", () => {
    expect(parseMarkdown("[bad](javascript:alert)")).not.toContain("href=");
    expect(parseMarkdown("[home](/)")).toContain('href="/"');
    expect(parseMarkdown("[Note](#note=abc)")).toContain('class="note-link"');
  });
  it("remaps stable-id note mentions during a colliding backup merge", () => {
    const b = structuredClone(DEMO_BOARD);
    b.tasks["welcome"]!.blocks = [{ id: "link", type: "text", text: "[Next](#note=weekend)" }];
    const result = mergeImportedTasks(DEMO_BOARD, b, DEFAULT_CONFIG).board;
    const block = result.tasks["welcome-import-2"]!.blocks[0]!;
    expect(block.type === "text" && block.text).toContain("#note=weekend-import-2");
  });
  it("escapes exported HTML and preserves text in Markdown", () => {
    const t = sample();
    t.title = "<script>unsafe</script>";
    expect(noteHTML(t)).not.toContain("<script>");
    expect(noteHTML(t)).toContain("&lt;script&gt;");
    expect(noteMarkdown(t)).toContain("possibilities");
  });
});
