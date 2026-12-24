/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import python from "highlight.js/lib/languages/python";
import xml from "highlight.js/lib/languages/xml";
import css from "highlight.js/lib/languages/css";
import json from "highlight.js/lib/languages/json";
import yaml from "highlight.js/lib/languages/yaml";
import sql from "highlight.js/lib/languages/sql";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import java from "highlight.js/lib/languages/java";
import go from "highlight.js/lib/languages/go";
import rust from "highlight.js/lib/languages/rust";
import php from "highlight.js/lib/languages/php";
import ruby from "highlight.js/lib/languages/ruby";
import swift from "highlight.js/lib/languages/swift";
import kotlin from "highlight.js/lib/languages/kotlin";
import markdown from "highlight.js/lib/languages/markdown";

hljs.registerLanguage("js", javascript);
hljs.registerLanguage("ts", typescript);
hljs.registerLanguage("jsx", javascript);
hljs.registerLanguage("tsx", typescript);
hljs.registerLanguage("py", python);
hljs.registerLanguage("html", xml);
hljs.registerLanguage("css", css);
hljs.registerLanguage("json", json);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("sql", sql);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("c", c);
hljs.registerLanguage("cpp", cpp);
hljs.registerLanguage("cs", csharp);
hljs.registerLanguage("java", java);
hljs.registerLanguage("go", go);
hljs.registerLanguage("rust", rust);
hljs.registerLanguage("php", php);
hljs.registerLanguage("ruby", ruby);
hljs.registerLanguage("swift", swift);
hljs.registerLanguage("kotlin", kotlin);
hljs.registerLanguage("markdown", markdown);

export const SUPPORTED_LANGS = ["text", ...hljs.listLanguages()];
export const CODE_LANGUAGES = [
  { value: "text", label: "Plain text" },
  { value: "js", label: "JavaScript" },
  { value: "ts", label: "TypeScript" },
  { value: "jsx", label: "JSX" },
  { value: "tsx", label: "TSX" },
  { value: "py", label: "Python" },
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "json", label: "JSON" },
  { value: "yaml", label: "YAML" },
  { value: "sql", label: "SQL" },
  { value: "bash", label: "Bash / Shell" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" },
  { value: "cs", label: "C#" },
  { value: "java", label: "Java" },
  { value: "go", label: "Go" },
  { value: "rust", label: "Rust" },
  { value: "php", label: "PHP" },
  { value: "ruby", label: "Ruby" },
  { value: "swift", label: "Swift" },
  { value: "kotlin", label: "Kotlin" },
  { value: "markdown", label: "Markdown" },
];

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Explicit grammars preserve source text and never guess the selected language. */
export const highlightCode = (code: string, lang: string): string => {
  const aliases: Record<string, string> = {
    javascript: "js",
    typescript: "ts",
    python: "py",
    shell: "bash",
    sh: "bash",
    plaintext: "text",
  };
  const requested = lang.trim().toLowerCase();
  const language = aliases[requested] ?? requested;
  if (language === "text" || !hljs.getLanguage(language)) return escapeHtml(code);
  const result = hljs.highlight(code, { language, ignoreIllegals: true }).value;
  // Retain the board's shared token names for standalone code blocks.
  return result.replace(/class="([^"]+)"/g, (_match, scopes: string) => {
    const names = scopes.split(" ").map((scope) => scope.replace(/^hljs-/, ""));
    let token = names[0] ?? "";
    if (names.includes("title") && names.includes("function_")) token = "fn";
    else if (names.includes("title") && names.includes("class_")) token = "type";
    else if (token === "built_in") token = "fn";
    else if (token === "literal") token = "keyword";
    else if (token === "attribute") token = "attr";
    return `class="tok-${token}"`;
  });
};

/**
 * Chat-style markdown -> HTML.
 * Color spans and inline code are protected before other formatting is parsed.
 * Code blocks are explicit typed blocks, never inferred from text fences.
 */
export const parseMarkdown = (text: string): string => {
  if (!text) return "";

  const blocks: string[] = [];
  const stash = (html: string) => {
    blocks.push(html);
    return `\u0000BLOCK${blocks.length - 1}\u0000`;
  };

  let result = text;

  // A backslash keeps the next symbol as plain text: \~\~ shows ~~. Inside code it stays.
  result = result.replace(
    /(`[^`\n]+`)|\\([\\`*_~[\](){}<>#+\-.!|])/g,
    (match, code: string | undefined, symbol: string) => (code ? match : stash(escapeHtml(symbol))),
  );

  // Colored text: ```{#ff0000} ... ``` (including legacy named colors).
  result = result.replace(
    /(?<!`)```\{(#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?|#[0-9A-Fa-f]{4}(?:[0-9A-Fa-f]{4})?|[a-zA-Z]+)\}\n?([\s\S]*?)```(?!`)/g,
    (_m, color: string, content: string) =>
      stash(`<span style="color:${color}">${escapeHtml(content.trim())}</span>`),
  );

  // Keep multi-backtick delimiters literal; single-backtick code must not
  // accidentally consume part of a triple fence or an unfinished color span.
  result = result.replace(/`{2,}/g, (ticks) => stash(ticks));

  // Inline code
  result = result.replace(/`([^`\n]+)`/g, (_m, code: string) =>
    stash(`<code>${escapeHtml(code)}</code>`),
  );

  result = escapeHtml(result);

  // Links
  result = result.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, url: string) => {
    // A quote in the address must not end the attribute and start another.
    url = url.replace(/"/g, "&quot;");
    if (url.startsWith("#note=")) return `<a href="${url}" class="note-link">↗ ${label}</a>`;
    if (!/^(https?:|mailto:|tel:|#|\/(?!\/)|\.\.?\/)/i.test(url)) return label;
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bullets: "- item" or "* item". Marked before italics, which would eat the "*".
  result = result.replace(
    /^([ \t]*)[-*•][ \t]+(?=\S)/gm,
    (_m, indent: string) => `\u0001${Math.min(3, Math.floor(indent.length / 2))}\u0001`,
  );

  // Bold, italic, strike
  result = result.replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>");
  result = result.replace(/__([^_]+?)__/g, "<strong>$1</strong>");
  result = result.replace(/\*([^*]+?)\*/g, "<em>$1</em>");
  result = result.replace(/(^|[^\w])_([^_]+?)_(?=[^\w]|$)/g, "$1<em>$2</em>");
  result = result.replace(/~~([^~]+?)~~/g, "<del>$1</del>");

  // Headings: # to ####
  const SIZES = ["1.75rem", "1.4rem", "1.15rem", "1rem"];
  result = result.replace(/^(#{1,4})\s+(.+)$/gm, (_m, hashes: string, body: string) => {
    const lvl = hashes.length;
    return `<h${lvl} style="font-size:${SIZES[lvl - 1]};font-weight:800;line-height:1.25;margin:0.35em 0">${body}</h${lvl}>`;
  });

  // Blockquote
  result = result.replace(/^&gt;\s?(.*)$/gm, "<blockquote>$1</blockquote>");

  result = result.replace(/\n/g, "<br>");
  result = result.replace(/<br>(?=<blockquote>|<h[1-4])/g, "");
  result = result.replace(/(<\/h[1-4]>)<br>/g, "$1");

  result = result.replace(
    // eslint-disable-next-line no-control-regex
    /\u0001(\d)\u0001(.*?)(<br>|(?=<h[1-4]|<blockquote)|$)/g,
    (_m, depth: string, body: string) =>
      `<span style="display:list-item;list-style:${depth === "0" ? "disc" : "circle"} outside;margin-left:${1.4 * (Number(depth) + 1)}em">${body}</span>`,
  );

  // Restore protected color spans, literal backticks and inline code.
  // eslint-disable-next-line no-control-regex
  const restore = (s: string): string =>
    s.replace(/\u0000BLOCK(\d+)\u0000/g, (_m, i: string) => restore(blocks[Number(i)] ?? ""));
  result = restore(result);
  return result;
};
