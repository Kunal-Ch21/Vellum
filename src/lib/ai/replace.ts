/** Find and replace inside a block's visible words; ids, kinds and pictures are never touched. */
import type { Block } from "@/types/board";

export interface Replacement {
  find: string;
  with: string;
  matchCase?: boolean;
  wholeWord?: boolean;
}

const WORDS = new Set(["text", "code", "title", "name", "label", "value", "key"]);

export function matcher({ find, matchCase, wholeWord }: Replacement) {
  const body = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    wholeWord ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body,
    matchCase ? "gu" : "giu",
  );
}

export function replaceInBlock(block: Block, change: Replacement): { block: Block; count: number } {
  if (block.type === "image") return { block, count: 0 };
  const expression = matcher(change);
  let count = 0;
  const swap = (text: string) =>
    text.replace(expression, () => {
      count++;
      return change.with;
    });
  const walk = (value: unknown, words: boolean): unknown => {
    if (typeof value === "string") return words ? swap(value) : value;
    if (Array.isArray(value)) return value.map((item) => walk(item, words));
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        // Table cells and the values of a structure are words whatever their key is.
        // Looks and settings hold colours and modes, which are not words.
        key === "appearance" || key === "options"
          ? item
          : walk(
              item,
              key === "cells" || key === "values" || key === "matrix" || words || WORDS.has(key),
            ),
      ]),
    );
  };
  // A `cells` or `values` object carries words in every property, but nested ids stay as they are.
  const next = walk(block, false) as Block;
  return { block: count ? ({ ...next, id: block.id, type: block.type } as Block) : block, count };
}
