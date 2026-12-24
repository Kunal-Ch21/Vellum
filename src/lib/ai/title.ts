/** A short chat name from the first request, used until a model suggests a better one. */
export function titleFrom(request: string, note = ""): string {
  let text = request
    .split("\n")[0]!
    .trim()
    .replace(/^(hey|hi|hello|ok|okay|so|now|also)\b[, ]*/i, "")
    .replace(
      /^(please|pls|can you|could you|would you|i want you to|i want to|i need to|help me)\b[, ]*/i,
      "",
    )
    .replace(/\b(please|pls)\b/gi, "")
    .replace(/[.?!,:;]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  const words = text.split(" ");
  if (words.length > 6)
    text = words
      .slice(0, 6)
      .join(" ")
      .replace(/( (and|or|the|a|an|to|of|in|with))+$/i, "")
      .trim();
  if (text.split(" ").length < 3 && note) text = `${text} · ${note}`;
  text = text.slice(0, 48) || note || "New chat";
  return text.charAt(0).toUpperCase() + text.slice(1);
}
