/** Ready-made actions worked out on the device: exact, instant and free. */
import { blocksToText } from "@/lib/blocks";
import type { Block, Task } from "@/types/board";
import type { Context } from "./agent";
import { cleanUp, type CommandReply } from "./commands";
import type { Operation } from "./protocol";

export const TOOLS = [
  {
    id: "outline",
    group: "Look through",
    name: "Outline",
    about: "Headings and blocks at a glance",
  },
  { id: "words", group: "Look through", name: "Top words", about: "The words used most" },
  {
    id: "todo",
    group: "Look through",
    name: "Open tasks",
    about: "Unticked items and unfinished notes",
  },
  { id: "due", group: "Look through", name: "Due dates", about: "Overdue and coming up" },
  { id: "tags", group: "Look through", name: "Tag overview", about: "Which notes use each tag" },
  {
    id: "links",
    group: "Look through",
    name: "Collect links",
    about: "Every web address in one list",
  },
  {
    id: "twins",
    group: "Look through",
    name: "Repeated notes",
    about: "Find copies and empty notes",
  },
  {
    id: "spacing",
    group: "Tidy up",
    name: "Tidy spacing",
    about: "Remove stray spaces and blank lines",
  },
  {
    id: "lines",
    group: "Tidy up",
    name: "Remove repeated lines",
    about: "Keep the first of each line",
  },
  { id: "sink", group: "Tidy up", name: "Done items to bottom", about: "Ticked items move down" },
  { id: "sort", group: "Tidy up", name: "Sort checklists", about: "Items from A to Z" },
  { id: "untick", group: "Tidy up", name: "Clear all ticks", about: "Start a checklist again" },
  {
    id: "name",
    group: "Tidy up",
    name: "Name untitled notes",
    about: "Use the first line as the title",
  },
  {
    id: "colors",
    group: "Tidy up",
    name: "Colour the tags",
    about: "A different colour for every tag",
  },
] as const;
export type ToolId = (typeof TOOLS)[number]["id"];

const say = (message: string): CommandReply => ({ message, operations: [] });
const name = (t: Task) => (t.title || "Untitled").replace(/[|\n]/g, " ");
const lines = (t: Task) => blocksToText(t.blocks);

const COMMON = new Set(
  "the a an and or of to in is are was were be been it its this that these those for on with as at by from but not if then than so we you they he she i my your our their can will would should could has have had do does did what which who how when where why there here into about over also more most some any each other one two use used using".split(
    " ",
  ),
);

export function runTool(
  id: ToolId,
  context: Context,
  today = new Date().toLocaleDateString("en-CA"),
): CommandReply {
  const all = [...context.selected, ...context.others];
  const scope = context.selected.length ? context.selected : all;
  const ref = (t: Task) => `n${all.indexOf(t) + 1}`;
  const several = scope.length > 1;
  const attachedOnly = () =>
    context.selected.length
      ? null
      : say("Attach a note with “+ Notes” first, so I know what to change.");
  /** A new version of each attached block, where something differs. */
  const rewrite = (
    change: (block: Block) => Operation | null,
    done: string,
    none: string,
  ): CommandReply => {
    const operations = context.selected.flatMap((t, n) =>
      t.blocks.flatMap((block, i) => {
        const op = change(block);
        return op && op.op === "update" ? [{ ...op, id: `n${n + 1}.b${i + 1}` }] : [];
      }),
    );
    return operations.length ? { message: `${done} Check it, then apply.`, operations } : say(none);
  };
  const text = (block: Block & { type: "text" }, value: string): Operation | null =>
    value === block.text ? null : { op: "update", id: "", blocks: [{ type: "text", text: value }] };
  const list = (
    block: Block & { type: "checklist" },
    items: { text: string; checked: boolean }[],
  ): Operation | null =>
    JSON.stringify(items) ===
    JSON.stringify(block.items.map((i) => ({ text: i.text, checked: i.checked })))
      ? null
      : {
          op: "update",
          id: "",
          blocks: [{ type: "checklist", title: block.title, items, mode: block.mode }],
        };
  const pairs = (block: Block & { type: "checklist" }) =>
    block.items.map((i) => ({ text: i.text, checked: i.checked }));

  switch (id) {
    case "outline":
      return say(
        scope
          .slice(0, 40)
          .map((t) => {
            const rows = t.blocks.flatMap((b) => {
              if (b.type === "heading") return b.text ? [`• **${b.text}**`] : [];
              if (b.type === "text")
                return b.text
                  .split("\n")
                  .flatMap((l) =>
                    /^#{1,4}\s/.test(l) ? [`• **${l.replace(/^#+\s*/, "")}**`] : [],
                  );
              const label =
                "title" in b && b.title
                  ? `: ${b.title}`
                  : b.type === "table" && b.name
                    ? `: ${b.name}`
                    : "";
              return [`    ◦ ${b.type}${label}`];
            });
            return `## ${name(t)}\n${rows.join("\n") || "Plain text, no headings."}`;
          })
          .join("\n\n") || "There are no notes yet.",
      );
    case "words": {
      const count = new Map<string, number>();
      for (const t of scope)
        for (const word of lines(t)
          .toLowerCase()
          .match(/\p{L}[\p{L}\p{N}]{2,}/gu) ?? [])
          if (!COMMON.has(word)) count.set(word, (count.get(word) ?? 0) + 1);
      const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 15);
      return say(
        top.length
          ? `Words used most:\n\n| Word | Times |\n|---|---|\n${top.map(([w, n]) => `| ${w} | ${n} |`).join("\n")}`
          : "There are no words to count yet.",
      );
    }
    case "todo": {
      const items = scope.flatMap((t) =>
        t.blocks.flatMap((b) =>
          b.type === "checklist"
            ? b.items
                .filter((i) => !i.checked && i.text.trim())
                .map((i) => `- [ ] ${i.text}${several ? ` · ${name(t)}` : ""}`)
            : [],
        ),
      );
      const open = several
        ? scope
            .filter((t) => t.status !== "done")
            .map((t) => `• ${name(t)} (${t.priority} priority)`)
        : [];
      return say(
        [
          items.length
            ? `**Unticked items (${items.length})**\n${items.slice(0, 100).join("\n")}`
            : "No unticked checklist items.",
          open.length ? `**Notes not done (${open.length})**\n${open.slice(0, 60).join("\n")}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
      );
    }
    case "due": {
      const dated = scope
        .filter((t) => t.due && t.status !== "done")
        .sort((a, b) => a.due.localeCompare(b.due));
      return say(
        dated.length
          ? `| Note | Due | |\n|---|---|---|\n${dated
              .map(
                (t) =>
                  `| ${name(t)} | ${t.due} | ${t.due < today ? "Overdue" : t.due === today ? "Today" : "Coming up"} |`,
              )
              .join("\n")}`
          : "No unfinished notes have a due date.",
      );
    }
    case "tags": {
      const used = new Map<string, string[]>();
      for (const t of all)
        for (const tag of t.tags) used.set(tag.name, [...(used.get(tag.name) ?? []), name(t)]);
      for (const tag of context.tags ?? []) if (!used.has(tag.name)) used.set(tag.name, []);
      return say(
        used.size
          ? `| Tag | Notes | Used in |\n|---|---|---|\n${[...used]
              .sort((a, b) => b[1].length - a[1].length)
              .map(
                ([tag, notes]) =>
                  `| ${tag} | ${notes.length} | ${notes.slice(0, 5).join(", ") || "nowhere"} |`,
              )
              .join("\n")}`
          : "There are no tags yet.",
      );
    }
    case "links": {
      const found = new Map<string, string>();
      for (const t of scope)
        for (const url of lines(t).match(/https?:\/\/[^\s<>()"'`|]+/g) ?? [])
          found.set(url.replace(/[.,;:]+$/, ""), name(t));
      return say(
        found.size
          ? [...found]
              .map(([url, note]) => `• [${url}](${url})${several ? ` · ${note}` : ""}`)
              .join("\n")
          : "I found no web addresses.",
      );
    }
    case "twins":
      return cleanUp(context);
    case "spacing":
      return (
        attachedOnly() ??
        rewrite(
          (b) =>
            b.type === "text"
              ? text(
                  b,
                  b.text
                    .replace(/[ \t]+$/gm, "")
                    .replace(/(\S)[ \t]{2,}/g, "$1 ")
                    .replace(/\n{3,}/g, "\n\n")
                    .trim(),
                )
              : null,
          "Tidied the spacing.",
          "The spacing is already tidy.",
        )
      );
    case "lines":
      return (
        attachedOnly() ??
        rewrite(
          (b) => {
            const seen = new Set<string>();
            const fresh = (value: string) => {
              const key = value.trim().toLowerCase();
              if (!key) return true;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            };
            if (b.type === "text" && !b.text.includes("```"))
              return text(b, b.text.split("\n").filter(fresh).join("\n"));
            if (b.type === "checklist")
              return list(
                b,
                pairs(b).filter((i) => fresh(i.text)),
              );
            return null;
          },
          "Removed repeated lines.",
          "No line is repeated inside a block.",
        )
      );
    case "sink":
    case "sort":
    case "untick": {
      const change = (b: Block) => {
        if (b.type !== "checklist") return null;
        const items = pairs(b);
        if (id === "sink") items.sort((a, c) => Number(a.checked) - Number(c.checked));
        if (id === "sort")
          items.sort((a, c) => a.text.localeCompare(c.text, undefined, { numeric: true }));
        return list(b, id === "untick" ? items.map((i) => ({ ...i, checked: false })) : items);
      };
      return (
        attachedOnly() ??
        rewrite(change, "Updated the checklists.", "No checklist needs this change.")
      );
    }
    case "name": {
      const operations = scope.flatMap((t): Operation[] => {
        if (t.title.trim()) return [];
        const written = t.blocks
          .map((b) => (b.type === "text" || b.type === "heading" ? b.text : ""))
          .join("\n");
        const first = (written.trim() ? written : lines(t))
          .split("\n")
          .map((l) => l.replace(/^[#>*\-\s\d.)[\]]+/, "").trim())
          .find(Boolean);
        return first ? [{ op: "note", notes: [ref(t)], title: first.slice(0, 60) }] : [];
      });
      return operations.length
        ? {
            message: `Name ${operations.length} untitled note${operations.length === 1 ? "" : "s"}. Check, then apply.`,
            operations,
          }
        : say("Every note with text already has a title.");
    }
    case "colors":
      return context.tags?.length
        ? {
            message: "Give every tag a different colour. Check it, then apply.",
            operations: [{ op: "tag_color", all: true, tags: [] }],
          }
        : say("There are no tags yet. Add a tag to a note first.");
  }
}
