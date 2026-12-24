/** Short, exact commands that Vellum carries out itself: instant, free and nothing to guess. */
import type { Task } from "@/types/board";
import type { Context } from "./agent";
import { duplicates, type NotePatch } from "./notes";
import { replaceRequest } from "./offline";
import { toHex } from "./colors";
import type { Operation } from "./protocol";

export type CommandReply = { message: string; operations: Operation[] };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const say = (message: string): CommandReply => ({ message, operations: [] });
const name = (t: Task) => t.title || "Untitled";

const iso = (d: Date) => d.toLocaleDateString("en-CA");

function date(word: string): string {
  const day = new Date();
  if (word === "today") return iso(day);
  if (word === "tomorrow") day.setDate(day.getDate() + 1);
  else if (word === "next week") day.setDate(day.getDate() + 7);
  else return word;
  return iso(day);
}

/** Proposes moving copies and empty notes to Trash; merely similar notes are only listed. */
export function cleanUp(context: Context): CommandReply {
  const all = [...context.selected, ...context.others];
  const scope = context.selected.length > 1 ? context.selected : all;
  const ref = (t: Task) => `n${all.indexOf(t) + 1}`;
  const { pairs, empty } = duplicates(scope);
  const gone = new Set<Task>(empty);
  const lines: string[] = empty.map((t) => `• “${name(t)}” is empty`);
  for (const { a, b, same } of pairs) {
    if (gone.has(a) || gone.has(b)) continue;
    const size = (t: Task) => JSON.stringify(t.blocks).length;
    const [keep, drop] = size(a) >= size(b) ? [a, b] : [b, a];
    if (same >= 90) {
      gone.add(drop);
      lines.push(`• “${name(drop)}” repeats “${name(keep)}” (${same}% the same)`);
    } else
      lines.push(`• “${name(a)}” and “${name(b)}” are similar (${same}%): check these yourself`);
  }
  if (!lines.length)
    return say(`I compared ${scope.length} notes and found no repeated or empty ones.`);
  return {
    message: `I compared ${scope.length} notes.\n${lines.join("\n")}${
      gone.size ? "\n\nApply moves the copies and empty notes to Trash. You can restore them." : ""
    }`,
    operations: gone.size ? [{ op: "delete_note", notes: [...gone].map(ref) }] : [],
  };
}

export function command(text: string, context: Context): CommandReply | null {
  const request = text
    .trim()
    .replace(/^(please|pls|can you|could you)\s+/i, "")
    .replace(/[.!?]+$/, "");
  if (request.length > 120 || request.includes("\n")) return null;
  const here = context.selected;
  const change = (patch: NotePatch, what: string): CommandReply =>
    here.length
      ? {
          message: `${what}. Check it, then apply.`,
          operations: [{ op: "note", notes: here.map((_, i) => `n${i + 1}`), ...patch }],
        }
      : say("Open or attach a note first with “+ Notes”.");
  let m: RegExpMatchArray | null;
  const tags = context.tags ?? [];
  const named = (word: string) =>
    tags.find((t) => t.name.toLowerCase() === word.replace(/^#/, "").toLowerCase());

  // Tags belong to the whole app, so these need no attached note.
  if (
    /\btags?\b/i.test(request) &&
    /\b(colou?r(s|ing|ed)?|recolou?r)\b/i.test(request) &&
    /^(fix|change|use|make|give|set|recolou?r|colou?r|update)\b/i.test(request)
  ) {
    if (!tags.length) return say("There are no tags yet. Add a tag to a note first.");
    const one = tags.filter((t) =>
      new RegExp(`\\b(tag ${escape(t.name)}|${escape(t.name)} tag)\\b`, "i").test(request),
    );
    const colour = [
      ...request
        .toLowerCase()
        .matchAll(/(?:\b(?:to|as|in)\s+|\btag\s+|^(?:make|set)\s.*\s)(#[0-9a-f]{3,6}|[a-z]+)$/g),
    ][0]?.[1];
    if (one.length === 1 && colour && toHex(colour))
      return {
        message: `Change the colour of “${one[0]!.name}” everywhere. Check it, then apply.`,
        operations: [{ op: "tag_color", tags: [{ name: one[0]!.name, color: colour }] }],
      };
    if (!one.length || one.length === tags.length)
      return {
        message: `Give ${tags.length === 1 ? "your tag a new colour" : `your ${tags.length} tags different colours`}. It changes every note that uses them. Check, then apply.`,
        operations: [{ op: "tag_color", all: true, tags: [] }],
      };
    return {
      message: "Give a new colour to that tag everywhere. Check it, then apply.",
      operations: [{ op: "tag_color", tags: one.map((t) => ({ name: t.name })) }],
    };
  }
  if (!/\b(from|in|on|off) (this|the) note$/i.test(request)) {
    m = request.match(
      /^(?:delete|remove) all (?:of )?(?:the |my )?tags(?: (?:everywhere|completely|from (?:all|every) notes?))?$/i,
    );
    if (m)
      return tags.length
        ? {
            message: `Delete all ${tags.length} tags from the app. Check it, then apply.`,
            operations: [{ op: "tag_delete", all: true, tags: [] }],
          }
        : say("There are no tags to delete.");
    m =
      request.match(/^delete (?:the )?tag #?(.+?)(?: (?:everywhere|completely))?$/i) ??
      request.match(
        /^(?:delete|remove) (?:the )?(?:tag #?(.+?)|#?(.+?) tag) (?:everywhere|completely|from (?:all|every) notes?|from the app)$/i,
      ) ??
      request.match(/^delete (?:the )?#?(.+?) tag$/i);
    if (m) {
      const word = (m[1] ?? m[2])!.trim();
      const found = named(word);
      return found
        ? {
            message: `Delete the tag “${found.name}” from the app and every note. Check it, then apply.`,
            operations: [{ op: "tag_delete", tags: [found.name] }],
          }
        : say(`There is no tag called “${word}”.`);
    }
  }
  if (here[0] && /^replace\b/i.test(request)) {
    const found = replaceRequest(text.trim(), here[0]);
    if (typeof found === "string") return say(found);
    if (found) return { message: "Check the replacement, then apply.", operations: [found] };
  }

  m = request.match(
    /^(?:(?:rename|retitle)(?: (?:this |the )?(?:note|title))?|(?:set|change) (?:the )?title(?: of (?:this|the) note)?) (?:to|as) ["“]?(.+?)["”]?$/i,
  );
  if (m) {
    if (here.length > 1) return say("Attach just one note to rename it.");
    return change({ title: m[1]! }, `Rename to “${m[1]}”`);
  }
  m =
    request.match(
      /^(?:set|change|make) (?:the )?(?:priority|difficulty) (?:to |as )?(low|medium|high|easy|normal|hard)$/i,
    ) ??
    request.match(
      /^(?:make|mark|set) (?:it|this|this note|the note) (?:as |to )?(low|medium|high) (?:priority|difficulty)$/i,
    );
  if (m) {
    const level =
      ({ easy: "low", normal: "medium", hard: "high" } as Record<string, string>)[
        m[1]!.toLowerCase()
      ] ?? m[1]!.toLowerCase();
    return change(
      { priority: level as NonNullable<NotePatch["priority"]> },
      `Set priority to ${level}`,
    );
  }
  m = request.match(
    /^(?:mark|set|move|change)(?: (?:it|this|this note|the note|the status|status))? (?:as|to) (done|complete|completed|to ?-?do|in ?-?progress)$/i,
  );
  if (m) {
    const word = m[1]!.toLowerCase();
    const status = /progress/.test(word)
      ? "inprogress"
      : /do ?$|^to/.test(word) && word !== "done"
        ? "todo"
        : "done";
    return change({ status }, `Set status to ${m[1]}`);
  }
  m = request.match(
    /^(add|remove|delete) (?:a |the )?tags? #?([\p{L}\p{N}_ ,#-]+?)(?: (?:to|from) (?:this|the) note)?$/iu,
  );
  if (m) {
    const tags = m[2]!
      .split(/,|\band\b/i)
      .map((t) => t.replace(/#/g, "").trim())
      .filter(Boolean);
    const add = m[1]!.toLowerCase() === "add";
    return change(
      add ? { addTags: tags } : { removeTags: tags },
      `${add ? "Add" : "Remove"} tag ${tags.join(", ")}`,
    );
  }
  m = request.match(
    /^(?:set )?(?:the )?due(?: date)?(?: (?:to|on|as))? (today|tomorrow|next week|\d{4}-\d{2}-\d{2})$/i,
  );
  if (m) {
    const due = date(m[1]!.toLowerCase());
    return change({ due }, `Set the due date to ${due}`);
  }

  const blocks = here.flatMap((t, n) =>
    t.blocks.map((b, i) => ({ b, ref: `n${n + 1}.b${i + 1}` })),
  );
  m = request.match(
    /^(check|tick|uncheck|untick) (?:all|everything)(?: (?:the )?(?:items|boxes|checklists?))?$/i,
  );
  if (m) {
    const checked = !/^un/i.test(m[1]!);
    const lists = blocks.filter((x) => x.b.type === "checklist");
    return lists.length
      ? {
          message: `${checked ? "Tick" : "Clear"} every checklist item. Check it, then apply.`,
          operations: lists.map((x) => ({
            op: "quick",
            do: "check",
            id: x.ref,
            items: "all",
            checked,
          })),
        }
      : say("There is no checklist in the attached note.");
  }
  m = request.match(
    /^sort (?:the )?(table|checklist)(?: by (.+?))?(?: (ascending|descending|asc|desc))?$/i,
  );
  if (m) {
    const kind = m[1]!.toLowerCase();
    const found = blocks.filter((x) => x.b.type === kind);
    const by = m[2]?.trim();
    const fits = found.filter(
      (x) =>
        !by ||
        (x.b.type === "table" &&
          x.b.columns.some((c) => c.name.toLowerCase() === by.toLowerCase())),
    );
    return fits.length
      ? {
          message: `Sort the ${kind}${by ? ` by ${by}` : ""}. Check it, then apply.`,
          operations: fits.map((x) => ({
            op: "quick",
            do: "sort",
            id: x.ref,
            ...(by ? { by } : {}),
            ...(/^desc/i.test(m![3] ?? "") ? { desc: true } : {}),
          })),
        }
      : say(
          found.length
            ? `No ${kind} has a column called “${by}”.`
            : `There is no ${kind} in the attached note.`,
        );
  }
  return null;
}

export const asksCleanUp = (text: string) =>
  /\b(duplicates?|repeated|repeating|redundant)\b/i.test(text) &&
  /\b(remove|delete|find|show|clean)/i.test(text);
