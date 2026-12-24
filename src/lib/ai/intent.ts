/** Requests about Vellum's own history are handled on the device, never by a model. */
export type HistoryRequest = { kind: "undo" | "redo" } | { kind: "restore"; type?: string };

const TYPES: [RegExp, string][] = [
  [/\bimages?|pictures?|photos?|screenshots?\b/i, "image"],
  [/\btables?\b/i, "table"],
  [/\bcharts?\b/i, "chart"],
  [/\bcode\b/i, "code"],
  [/\bchecklists?\b/i, "checklist"],
  [/\bheadings?\b/i, "heading"],
  [/\bgraphs?\b/i, "graph"],
  [/\b(algorithm|flowchart)s?\b/i, "algorithm"],
  [/\b(structure|diagram)s?\b/i, "structure"],
];

export function historyRequest(text: string): HistoryRequest | null {
  const request = text
    .trim()
    .toLowerCase()
    .replace(/^(please|pls|ok|can you|could you|i meant)\s+/g, "")
    .replace(/[?.!]+$/, "");
  if (request.length > 90) return null;
  const restore =
    /^(undo|restore|recover|undelete|bring back|get back)\b.*\b(delet\w*|remov\w*)\b/.test(
      request,
    ) || /^(restore|recover|undelete|bring back|get back)\b/.test(request);
  if (restore) {
    const type = TYPES.find(([pattern]) => pattern.test(request))?.[1];
    return { kind: "restore", ...(type ? { type } : {}) };
  }
  const step =
    /^(undo|redo)(\s+(it|that|this|again|(the\s+)?(last|previous)(\s+(change|action|edit|one))?))?$/.exec(
      request,
    );
  return step ? { kind: step[1] as "undo" | "redo" } : null;
}
