import { parseChecklist, parseDiagram } from "./structured";
/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { Task } from "@/types/board";
export const noteText = (note: Task) =>
  JSON.stringify({ format: "vellum-note", version: 1, note }, null, 2) + "\n";
/** Read without flattening or projecting blocks: formulas, data URIs and file links stay intact. */
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object";
export function parseNote(text: string): Task {
  const value = JSON.parse(text);
  const n = value?.format === "vellum-note" && value.version === 1 ? value.note : null;
  if (
    !n ||
    typeof n.id !== "string" ||
    !n.id ||
    ["__proto__", "constructor", "prototype"].includes(n.id) ||
    typeof n.title !== "string" ||
    !Array.isArray(n.blocks) ||
    !Array.isArray(n.tags) ||
    !["todo", "inprogress", "done"].includes(n.status) ||
    !["low", "medium", "high"].includes(n.priority) ||
    typeof n.due !== "string" ||
    typeof n.deleted !== "boolean" ||
    !(n.deletedAt === null || typeof n.deletedAt === "number")
  )
    throw Error("Not a valid .nlm rich note.");
  for (const tag of n.tags)
    if (!tag || typeof tag.name !== "string" || typeof tag.color !== "string")
      throw Error("Invalid note tags.");
  const ids = new Set<string>();
  for (const b of n.blocks) {
    if (!b || typeof b.id !== "string" || !b.id || ids.has(b.id))
      throw Error("Invalid or duplicate block identity.");
    ids.add(b.id);
    switch (b.type) {
      case "checklist":
        parseChecklist(b, b.id);
        break;
      case "structure":
      case "algorithm":
        parseDiagram(b, b.id);
        break;
      case "text":
      case "heading":
        if (typeof b.text !== "string") throw Error("Invalid text block.");
        break;
      case "code":
        if (typeof b.code !== "string" || typeof b.language !== "string")
          throw Error("Invalid code block.");
        break;
      case "image":
        if (
          !Array.isArray(b.images) ||
          b.images.some((i: unknown) => !isRecord(i) || typeof i["src"] !== "string")
        )
          throw Error("Invalid images.");
        break;
      case "table":
        if (
          !Array.isArray(b.columns) ||
          !Array.isArray(b.rows) ||
          b.columns.some((c: unknown) => !isRecord(c) || typeof c["id"] !== "string") ||
          b.rows.some((r: unknown) => !isRecord(r) || typeof r["cells"] !== "object" || !r["cells"])
        )
          throw Error("Invalid table data.");
        break;
      case "chart":
        break;
      case "graph":
        if (
          !Array.isArray(b.series) ||
          b.series.some((s: unknown) => !isRecord(s) || typeof s["expr"] !== "string")
        )
          throw Error("Invalid graph data.");
        break;
      default:
        throw Error(
          "Unsupported note block. Use a compatible Vellum version; this file has not been changed.",
        );
    }
  }
  return n;
}
export function packNote(note: Task) {
  return new Blob([noteText(note)], { type: "application/vnd.vellum.note" });
}
