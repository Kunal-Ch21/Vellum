import { expect, it } from "vitest";
import { stripMarkdown } from "@/lib/board-helpers";
import { parseMarkdown } from "@/lib/markdown";

it("draws bullets without eating them as italics", () => {
  const html = parseMarkdown("* one\n- **two**\n  - three");
  expect(html.match(/display:list-item/g)).toHaveLength(3);
  expect(html).toContain("<strong>two</strong>");
  expect(html).not.toContain("<em>");
});

it("keeps escaped symbols as plain text", () => {
  expect(parseMarkdown("\\~\\~a\\~\\~ \\_\\_b\\_\\_ \\*c\\*")).toBe("~~a~~ __b__ *c*");
  expect(parseMarkdown("\\- not a bullet")).toBe("- not a bullet");
  expect(parseMarkdown("`a\\*b`")).toBe("<code>a\\*b</code>");
});
it("hides the backslash in previews", () => {
  expect(stripMarkdown("\\~\\~kept\\~\\~ **b**")).toBe("~~kept~~ b");
});
