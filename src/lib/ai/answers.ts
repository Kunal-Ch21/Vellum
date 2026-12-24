import type { BlockSpec, Operation } from "./protocol";

/** Finds where the answers of a quiz begin, so they can be kept out of sight. */
const LINE =
  /^[ \t]*(?:#{1,6}[ \t]*)?(?:\*\*|__)?[ \t]*answers?(?:[ \t]+key)?[ \t]*:?[ \t]*(?:\*\*|__)?[ \t]*:?[ \t]*$/im;

export const isAnswersHeading = (line: string) => !line.includes("\n") && LINE.test(line);

/** The part before the answers (heading included) and the answers, or null if there are none. */
export function splitAnswers(text: string): [string, string] | null {
  const found = LINE.exec(text);
  if (!found) return null;
  const cut = found.index + found[0].length;
  const rest = text.slice(cut).trim();
  return rest ? [text.slice(0, cut).trim(), rest] : null;
}

/** Folds an "Answers" heading into the text block under it, so there is one block to drag open. */
export function mergeAnswers(operations: Operation[]): Operation[] {
  // The heading and its text may also arrive as two additions to the same place.
  const place = (op: Operation) => JSON.stringify({ ...op, blocks: undefined });
  const joined: Operation[] = [];
  for (const op of operations) {
    const before = joined.at(-1);
    const last = before && "blocks" in before ? before.blocks.at(-1) : undefined;
    if (
      before &&
      "blocks" in before &&
      "blocks" in op &&
      place(before) === place(op) &&
      last?.type === "heading" &&
      isAnswersHeading(last.text) &&
      op.blocks[0]?.type === "text"
    )
      joined[joined.length - 1] = { ...op, blocks: [...before.blocks, ...op.blocks] } as Operation;
    else joined.push(op);
  }
  return joined.map((op) => {
    if (!("blocks" in op)) return op;
    const blocks: BlockSpec[] = [];
    for (let i = 0; i < op.blocks.length; i++) {
      const spec = op.blocks[i]!;
      const next = op.blocks[i + 1];
      if (spec.type === "heading" && isAnswersHeading(spec.text) && next?.type === "text") {
        blocks.push({ ...next, text: `**Answers:**\n${next.text}` });
        i++;
      } else blocks.push(spec);
    }
    return { ...op, blocks };
  });
}

/** Leaves out what the user unticked. Keys are "change" or "change.block". */
export function chosen(operations: Operation[], skipped: string[] = []) {
  return operations.flatMap((op, i) => {
    if (skipped.includes(`${i}`)) return [];
    if (!("blocks" in op) || !op.blocks.length) return [{ op, i }];
    const blocks = op.blocks.filter((_, j) => !skipped.includes(`${i}.${j}`));
    return blocks.length ? [{ op: { ...op, blocks } as Operation, i }] : [];
  });
}
