/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, expect, it } from "vitest";
import { normalizeBlocks } from "@/lib/blocks";
import { isValidDueDate } from "@/lib/dates";
import { CODE_LANGUAGES, highlightCode, parseMarkdown } from "@/lib/markdown";
import { searchTask } from "@/lib/search";
import { taskMatches } from "@/lib/board-helpers";
import type { Task } from "@/types/board";

describe("task editor content helpers", () => {
  it("filters tasks by their selected status", () => {
    const task: Task = {
      id: "in-progress",
      title: "Review migration",
      blocks: [],
      priority: "medium",
      tags: [],
      due: "",
      status: "inprogress",
      deleted: false,
      deletedAt: null,
    };

    expect(taskMatches(task, { search: "", priority: "", tags: [], status: "inprogress" })).toBe(
      true,
    );
    expect(taskMatches(task, { search: "", priority: "", tags: [], status: "done" })).toBe(false);
  });

  it("validates real calendar dates in YYYY-MM-DD format", () => {
    expect(isValidDueDate("2024-02-29")).toBe(true);
    expect(isValidDueDate("2023-02-29")).toBe(false);
    expect(isValidDueDate("2024-13-01")).toBe(false);
  });

  it("preserves triple-backtick text instead of converting it into a code block", () => {
    const text = "Before\n```python\nprint('hi')\n```\nAfter";
    const blocks = normalizeBlocks([{ id: "legacy", type: "text", text }]);
    expect(blocks).toEqual([{ id: "legacy", type: "text", text }]);
    expect(normalizeBlocks(JSON.parse(JSON.stringify(blocks)))).toEqual(blocks);
    expect(normalizeBlocks([], text)).toEqual([{ id: expect.any(String), type: "text", text }]);
  });

  it.each(["``` text ```", "```py\nprint(42)\n```", "````text````", "```unfinished"])(
    "does not render multi-backtick text as code: %s",
    (text) => {
      const element = document.createElement("div");
      element.innerHTML = parseMarkdown(text);
      expect(element.querySelector("pre, code")).toBeNull();
      expect(element.innerHTML.replace(/<br>/g, "\n")).toBe(text);
    },
  );

  it.each(["#f00", "#f008", "#ff5555", "#ff555580"])(
    "keeps %s color spans in text through normalization and rendering",
    (color) => {
      const text = `Before \`\`\`{${color}} colored text \`\`\` after`;
      const blocks = normalizeBlocks([{ id: "color", type: "text", text }]);
      expect(blocks).toEqual([{ id: "color", type: "text", text }]);
      expect(parseMarkdown(text)).toBe(
        `Before <span style="color:${color}">colored text</span> after`,
      );
    },
  );

  it("preserves multiline colors and safely escapes the colored content", () => {
    const text = "```{#ff5555}\nfirst  line\n<script>alert(1)</script>\n```";
    const [block] = normalizeBlocks([{ id: "color", type: "text", text }]);
    expect(block).toEqual({ id: "color", type: "text", text });
    const element = document.createElement("div");
    element.innerHTML = parseMarkdown(text);
    expect(element.textContent).toBe("first  line\n<script>alert(1)</script>");
    expect(element.querySelector("script, pre, code")).toBeNull();
  });

  it("keeps invalid and unfinished colors literal without interpreting them as code", () => {
    for (const text of [
      "```{#12345} text ```",
      "```{#ff5555} text",
      '```{#f00;"onclick=evil} text ```',
    ]) {
      const element = document.createElement("div");
      element.innerHTML = parseMarkdown(text);
      expect(element.textContent).toBe(text);
      expect(element.querySelector("span, pre, code")).toBeNull();
    }
  });

  it("keeps single-backtick code and dedicated code blocks working", () => {
    expect(parseMarkdown("Use `print(42)` here")).toBe("Use <code>print(42)</code> here");
    const code = {
      id: "code",
      type: "code",
      language: "py",
      code: "print(42)\n```{#f00} literal ```",
    };
    expect(normalizeBlocks([code])).toEqual([code]);
    const element = document.createElement("div");
    element.innerHTML = highlightCode(code.code, code.language);
    expect(element.textContent).toBe(code.code);
    expect(element.querySelector("[style]")).toBeNull();
  });

  it("highlights language syntax and Python built-in functions", () => {
    const highlighted = highlightCode("def greet(name):\n    print(name)", "python");
    expect(highlighted).toContain('<span class="tok-keyword">def</span>');
    expect(highlighted).toContain('<span class="tok-fn">greet</span>');
    expect(highlighted).toContain('<span class="tok-fn">print</span>');
  });

  it("colors SQL keywords regardless of case without coloring words inside comments or strings", () => {
    const highlighted = highlightCode(
      "SELECT COUNT(*) FROM users WHERE id = 42; -- SELECT\nselect 'FROM'",
      "sql",
    );
    expect(highlighted).toContain('<span class="tok-keyword">SELECT</span>');
    expect(highlighted).toContain('<span class="tok-keyword">select</span>');
    expect(highlighted).toContain('<span class="tok-fn">COUNT</span>');
    expect(highlighted).toContain('<span class="tok-comment">-- SELECT</span>');
    expect(highlighted).toContain('<span class="tok-string">&#x27;FROM&#x27;</span>');
  });

  it.each(CODE_LANGUAGES.filter(({ value }) => value !== "text"))(
    "preserves source safely for $label",
    ({ value }) => {
      const source =
        value === "markdown"
          ? '# Heading\n**bold** <tag> & "value"'
          : 'SELECT test <tag> & "value"\n  foo(42)';
      const element = document.createElement("div");
      element.innerHTML = highlightCode(source, value);
      expect(element.textContent).toBe(source);
      expect(element.querySelector("tag")).toBeNull();
      expect(element.querySelector("span")).not.toBeNull();
    },
  );

  it("leaves plain text and unsupported languages uncolored", () => {
    expect(highlightCode("print(42) <div>", "text")).toBe("print(42) &lt;div&gt;");
    expect(highlightCode("SELECT", "not-a-language")).toBe("SELECT");
  });

  it("matches complete search words instead of unrelated substrings", () => {
    const task: Task = {
      id: "one",
      title: "e-time",
      blocks: [],
      priority: "medium",
      tags: [],
      due: "",
      status: "todo",
      deleted: false,
      deletedAt: null,
    };
    expect(searchTask(task, "hello")).toBeNull();
    expect(searchTask(task, "et")).toBeNull();
    expect(searchTask(task, "e-time")).not.toBeNull();
  });
});
