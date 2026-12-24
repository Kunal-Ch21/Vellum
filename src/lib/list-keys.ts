/** Enter carries a bulleted or numbered list on; on an empty item it ends the list.
 *  Tab and Shift+Tab move an item in and out. Returns null to leave the key alone. */
export function listKey(
  text: string,
  start: number,
  end: number,
  key: { key: string; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean },
): { text: string; at: number } | null {
  if (start !== end || key.ctrlKey || key.metaKey || key.altKey) return null;
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const stop = text.indexOf("\n", start);
  const line = text.slice(from, stop < 0 ? text.length : stop);
  const item = /^([ \t]*)([-*•]|\d{1,3}\.)([ \t]+)/.exec(line);
  if (!item || start < from + item[0].length) return null;
  const [marked, indent, mark] = item as unknown as [string, string, string];
  if (key.key === "Tab") {
    if (!key.shiftKey)
      return { text: `${text.slice(0, from)}  ${text.slice(from)}`, at: start + 2 };
    const cut = Math.min(2, indent.length);
    return cut ? { text: text.slice(0, from) + text.slice(from + cut), at: start - cut } : null;
  }
  if (key.key !== "Enter" || key.shiftKey) return null;
  if (!line.slice(marked.length).trim())
    return { text: text.slice(0, from) + text.slice(from + line.length), at: from };
  const next = /\d/.test(mark) ? `${parseInt(mark, 10) + 1}.` : mark;
  const added = `\n${indent}${next} `;
  return { text: text.slice(0, start) + added + text.slice(start), at: start + added.length };
}
