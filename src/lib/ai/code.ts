/** Spots code that was typed into ordinary text. */
const CODE_LINE =
  /[;{}]\s*(\/\/.*)?$|^\s*(import\s+[\w.*{]|from\s+\S+\s+import|#include|package\s+[\w.]+;|public\s|private\s|protected\s|class\s+\w+|def\s+\w+\(|function\s+\w+|const\s+\w+\s*=|let\s+\w+\s*=|for\s*\(|while\s*\(|if\s*\(|else\b|return\b|print\(|printf\(|System\.|\/\/|\/\*|\*\/|@\w+$)/;

export const isCodeLine = (line: string) => CODE_LINE.test(line);

export function guessLanguage(code: string): string {
  if (/System\.out|public (static |final )?(class|void)|import java\./.test(code)) return "java";
  if (/#include\s*<(iostream|vector)|std::|cout\s*<</.test(code)) return "cpp";
  if (/#include|printf\(/.test(code)) return "c";
  if (/^\s*def \w+|print\(|^\s*import (numpy|pandas)|elif /m.test(code)) return "py";
  if (/\bconst |\blet |=>|console\./.test(code)) return "js";
  if (/\bSELECT\b.+\bFROM\b/is.test(code)) return "sql";
  return "text";
}

/** Splits text into prose and code runs, so code can move into real code blocks. */
export function separateCode(text: string): { code: boolean; text: string }[] {
  const out: { code: boolean; lines: string[] }[] = [];
  let depth = 0;
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const last = out.at(-1);
    const code =
      isCodeLine(line) ||
      (depth > 0 && !!last?.code) ||
      (!line.trim() && !!last?.code && isCodeLine(lines[i + 1] ?? ""));
    if (code) depth = Math.max(0, depth + line.split("{").length - line.split("}").length);
    if (last && last.code === code) last.lines.push(line);
    else out.push({ code, lines: [line] });
  });
  // A single code-looking line is more likely a sentence.
  return out
    .map((r) => ({
      code: r.code && r.lines.filter((l) => l.trim()).length > 1,
      text: r.lines.join("\n"),
    }))
    .reduce<{ code: boolean; text: string }[]>((list, r) => {
      const last = list.at(-1);
      if (last && last.code === r.code) last.text += `\n${r.text}`;
      else list.push(r);
      return list;
    }, [])
    .filter((r) => r.text.trim());
}
