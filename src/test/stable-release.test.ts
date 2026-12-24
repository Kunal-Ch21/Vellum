/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { VERSION } from "@/lib/version";
import { parseNote } from "@/lib/nlm-note";
import { describe, it, expect } from "vitest";
import { helpMarkdown } from "@/components/board/HelpModal";
import { FUNCTION_DOCS } from "@/lib/mathexpr";
import { DEFAULT_CONFIG } from "@/lib/board-helpers";
import { WELCOME_QUOTES, launchQuote } from "@/lib/editor-preferences";
describe("1.6 stable documentation and launch welcome", () => {
  it("exports every function and all Help topics independently of UI search/accordion state", () => {
    const guide = helpMarkdown(DEFAULT_CONFIG);
    for (const f of FUNCTION_DOCS) expect(guide).toContain("#### " + f.sig);
    for (const heading of [
      "Notes, folders & Canvas",
      "On desktop",
      "On mobile",
      "Notes & content blocks",
      "Tables, charts & graphs",
      "Settings, files & updates",
      "Text formatting",
      "Good to know",
      "Printing notes",
      "Your keyboard shortcuts",
      "Native files and AI interoperability",
    ])
      expect(guide).toContain("## " + heading);
    expect(guide).toContain("Vellum " + VERSION);
    expect(guide).toContain('"format":"vellum-note"');
    expect(guide).not.toContain("Preview installers");
    const example = guide.match(/```json\n([\s\S]*?)\n```/)?.[1];
    expect(example).toBeTruthy();
    expect(parseNote(example!).title).toBe("An AI-assisted note");
  });
  it("documents actual shortcut customizations but includes no personal note data", () => {
    const cfg = { ...DEFAULT_CONFIG, shortcuts: { ...DEFAULT_CONFIG.shortcuts, newTask: "Alt+9" } };
    const guide = helpMarkdown(cfg);
    expect(guide).toContain("Alt+9");
    expect(guide).toContain("not your personal notes");
  });
  it("has multiple distinct original welcomes and only advances once per document", () => {
    expect(WELCOME_QUOTES.length).toBeGreaterThan(4);
    expect(new Set(WELCOME_QUOTES.map((q) => q[1] + q[2])).size).toBe(WELCOME_QUOTES.length);
    expect(launchQuote()).toEqual(launchQuote());
  });
});
