import { describe, expect, it } from "vitest";
import { chosen, isAnswersHeading, mergeAnswers, splitAnswers } from "./answers";
import type { Operation } from "./protocol";

describe("quiz answers", () => {
  it("recognises the usual headings", () => {
    for (const line of ["Answers", "## Answers", "**Answer key:**", "Answer:"])
      expect(isAnswersHeading(line)).toBe(true);
    expect(isAnswersHeading("Answers to common questions")).toBe(false);
  });

  const quiz: Operation[] = [
    {
      op: "add",
      blocks: [
        { type: "heading", text: "Answers" },
        { type: "text", text: "1. Yes" },
      ],
    },
    { op: "delete", id: "n1.b1" },
  ];

  it("puts the answers heading into the text block", () => {
    expect(mergeAnswers(quiz)[0]).toEqual({
      op: "add",
      blocks: [{ type: "text", text: "**Answers:**\n1. Yes" }],
    });
  });

  it("leaves out what was unticked", () => {
    expect(chosen(quiz, ["0.0", "1"])).toEqual([
      { i: 0, op: { op: "add", blocks: [{ type: "text", text: "1. Yes" }] } },
    ]);
    expect(chosen(quiz, ["0.0", "0.1", "1"])).toEqual([]);
  });

  it("splits a reply before the answers", () => {
    expect(splitAnswers("1. Why?\n\n## Answers\n1. Because")).toEqual([
      "1. Why?\n\n## Answers",
      "1. Because",
    ]);
    expect(splitAnswers("No quiz here.")).toBeNull();
    expect(splitAnswers("## Answers")).toBeNull();
  });
});

it("joins an answers heading and its text sent as two additions", () => {
  const add = (block: object) => ({ op: "add", blocks: [block] }) as never;
  const merged = mergeAnswers([
    add({ type: "heading", text: "Answers" }),
    add({ type: "text", text: "1. a" }),
  ]);
  expect(merged).toEqual([{ op: "add", blocks: [{ type: "text", text: "**Answers:**\n1. a" }] }]);
});
