import { memo, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Paperclip,
  Redo2,
  Undo2,
  ClipboardPaste,
  Copy,
  Download,
  MessageSquarePlus,
  MessagesSquare,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Pencil,
  Search,
  X,
  Zap,
  ArrowLeft,
} from "lucide-react";
import {
  chatPrompt,
  localTurn,
  outline,
  pastePrompt,
  readPaste,
  runTurn,
  type Context,
  type Turn,
} from "@/lib/ai/agent";
import {
  history,
  loadChats,
  memory,
  saveChats,
  type Chat,
  type Message,
  type Step,
} from "@/lib/ai/chats";
import { PRESETS } from "@/lib/ai/offline";
import {
  applyOperations,
  blockTitle,
  fingerprint,
  refs,
  type Changes as Change,
  type Operation,
} from "@/lib/ai/protocol";
import { historyRequest } from "@/lib/ai/intent";
import { SourcePicker } from "./SourcePicker";
import { bridge, loadProviders, usage } from "@/lib/ai/providers";
import { saveExport } from "@/lib/platform";
import type { BoardEdge, Tag, Task } from "@/types/board";
import { ChatList, Rename } from "./Chats";
import { FindBar } from "./FindBar";
import { titleFrom } from "@/lib/ai/title";
import { richBlocks } from "@/lib/ai/rich";
import { resolveImages, searchWords } from "@/lib/ai/images";
import { chosen as pickedChanges, mergeAnswers, splitAnswers } from "@/lib/ai/answers";
import { runTool, type ToolId } from "@/lib/ai/tools";
import { AiSettings } from "./AiSettings";
import { StatsCard, ToolsMenu } from "./Tools";
import { asksCleanUp, cleanUp, command } from "@/lib/ai/commands";
import { statistics } from "@/lib/ai/notes";
import { Steps } from "./Steps";
import {
  ANSWERS_LABEL,
  Changes,
  copy,
  CopyButton,
  drag,
  labels,
  Long,
  Note,
  Resizable,
} from "./Preview";
import { Confirm, type Question } from "./Confirm";
import "./ai-panel.css";

const money = (n: number) => `$${n.toFixed(n && n < 0.01 ? 5 : 3)}`;
const PASTE = "paste";
/** Animations and their pauses are skipped when the user asked for less motion. */
const still = () =>
  !window.matchMedia ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
  document.documentElement.dataset["reduceMotion"] === "true";

const stored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** The model's words, drawn the way a note would draw them. */
/** What replies worked out on the device are signed with. */
const TOOLS_NAME = "Vellum Tools";

/** Replaces each request for pictures with the pictures themselves. */
async function withImages(turn: Turn, onStep?: (step: string) => void): Promise<Turn> {
  const { operations, problems } = await resolveImages(turn.operations, onStep);
  return { ...turn, operations, message: [turn.message, ...problems].filter(Boolean).join("\n\n") };
}

/** A long message of the user's, which gets a box that can be dragged. */
const longText = (m: Message) =>
  (m.role === "you" || !!m.error) && (m.text.length > 300 || m.text.split("\n").length > 6);

const Reply = memo(({ text }: { text: string }) => {
  const [all, setAll] = useState(false);
  const long = text.length > 12_000;
  const [blocks, answers] = useMemo(() => {
    const shown = long && !all ? text.slice(0, 12_000) : text;
    const split = splitAnswers(shown);
    if (!split) return [richBlocks(shown), null];
    return [richBlocks(split[0].split("\n").slice(0, -1).join("\n")), richBlocks(split[1])];
  }, [text, long, all]);
  const body = (
    <>
      <Note blocks={blocks} />
      {answers && (
        <Resizable covered>
          {ANSWERS_LABEL}
          <Note blocks={answers} />
        </Resizable>
      )}
      {long && (
        <button type="button" className="ai-btn" onClick={() => setAll(!all)}>
          {all ? "Show less" : "Show the whole reply"}
        </button>
      )}
    </>
  );
  return text.length > 900 || text.split("\n").length > 18 ? (
    <Resizable className="ai-long">{body}</Resizable>
  ) : (
    body
  );
});
Reply.displayName = "Reply";

export function AiPanel({
  onOpenNote,
  notes,
  edges,
  current,
  canvas,
  onApply,
  onClose,
  tags,
  folders,
  onUndo,
  onRedo,
  onRestore,
  canUndoBoard,
  canRedoBoard,
}: {
  /** Shows a note that was attached to a message. */
  onOpenNote: (note: Task) => void;
  onUndo: () => void;
  onRedo: () => void;
  /** Brings back deleted blocks; returns how many. */
  onRestore: (noteIds: string[], type?: string) => number;
  canUndoBoard: boolean;
  canRedoBoard: boolean;
  notes: Task[];
  tags: Tag[];
  folders: { id: string; name: string }[];
  edges: BoardEdge[];
  /** The open note, or the notes selected on the canvas. */
  current: string[];
  canvas: boolean;
  /** Applies everything in one step and returns how to take it back. */
  onApply: (changes: Change) => () => void;
  onClose: () => void;
}) {
  const [providers, setProviders] = useState(loadProviders);
  const [chosen, setChosen] = useState(() => stored("vellum:ai-chosen") ?? "");
  const [chats, setChats] = useState(loadChats);
  const [view, setView] = useState<"chat" | "chats" | "settings" | "notes" | "source" | "tools">(
    "chat",
  );
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState("");
  const [live, setLive] = useState<Step[]>([]);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [filter, setFilter] = useState("");
  const run = useRef(0);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState("");
  const [note, setNote] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const [tall, setTall] = useState(false);
  const [search, setSearch] = useState("");
  const [marked, setMarked] = useState<string[] | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  // Set by "New chat": nothing may switch back to an older chat after it.
  const fresh = useRef(false);
  /** Block ids ticked per note; a note without an entry is sent whole. */
  const [only, setOnly] = useState<Record<string, string[]>>({});
  const [openNote, setOpenNote] = useState("");
  const [closing, setClosing] = useState(false);
  const [finding, setFinding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const [applying, setApplying] = useState<{ index: number; done: number } | null>(null);
  const latest = useRef<(index: number, m: Message) => void>(() => {});
  /** Let the panel slide away before it is removed. */
  const leave = () => {
    if (still()) return onClose();
    setClosing(true);
    setTimeout(onClose, 180);
  };
  const end = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  // Undo keeps the previous blocks in memory only (they may hold large images).
  const undo = useRef(new Map<string, { back: () => void; after: Record<string, string> }>());

  // There is no "offline" source: without an API, requests go to the user's own AI.
  const provider =
    chosen === PASTE ? null : (providers.find((p) => p.id === chosen) ?? providers[0] ?? null);
  const pasting = !provider;
  const attached = (picked ?? current).flatMap((id) => notes.find((t) => t.id === id) ?? []);
  const primary = attached[0]?.id ?? "";
  const [chatId, setChatId] = useState<string | null>(null);
  const chat = chats.find((c) => c.id === chatId) ?? null;
  const today = usage();

  useEffect(() => {
    const root = document.documentElement;
    root.dataset["ai"] = "open";
    const width = stored("vellum:ai-width");
    if (width) root.style.setProperty("--ai-width", `${width}px`);
    return () => {
      run.current++;
      delete root.dataset["ai"];
    };
  }, []);
  // Opening another note returns to "this note" and its latest chat.
  const opened = current.join();
  useEffect(() => {
    if (!canvas) setPicked(null);
  }, [opened, canvas]);
  const home = current[0] ?? "";
  const lastHome = useRef<string | null>(null);
  useEffect(() => {
    if (lastHome.current === home) return;
    lastHome.current = home;
    // On the canvas, selecting a note is how you give it to a new chat.
    if (canvas && fresh.current) return;
    fresh.current = false;
    run.current++;
    setBusy("");
    setChatId((id) => {
      const all = loadChats();
      if (canvas && all.find((c) => c.id === id)?.notes?.includes(home)) return id;
      return (
        all.filter((c) => c.noteId === home).sort((a, b) => b.updated - a.updated)[0]?.id ?? null
      );
    });
  }, [home, canvas]);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [chat?.messages.length, busy, view]);

  const store = (change: (list: Chat[]) => Chat[]) => {
    const next = change(loadChats());
    saveChats(next);
    setChats(next);
  };
  const push = (id: string, message: Message) =>
    store((list) =>
      list.map((c) =>
        c.id === id ? { ...c, updated: Date.now(), messages: [...c.messages, message] } : c,
      ),
    );
  const patch = (id: string, index: number, change: Partial<Message>) =>
    store((list) =>
      list.map((c) =>
        c.id === id
          ? { ...c, messages: c.messages.map((m, i) => (i === index ? { ...m, ...change } : m)) }
          : c,
      ),
    );
  const fail = (id: string, error: unknown, steps: Step[] = [], from = TOOLS_NAME) =>
    push(id, {
      role: "ai",
      from,
      error: true,
      ...(steps.length ? { steps } : {}),
      text: error instanceof Error ? error.message : String(error),
    });

  const contextFor = (
    shared: { selected: string[]; others: string[]; only?: Record<string, string[]> },
    talk: string,
  ): Context => {
    const find = (id: string) => notes.find((t) => t.id === id);
    const selected = shared.selected.map((id) => {
      const note = find(id);
      if (!note) throw new Error("A note used by this chat is no longer available here.");
      const ticked = shared.only?.[id];
      return ticked ? { ...note, blocks: note.blocks.filter((b) => ticked.includes(b.id)) } : note;
    });
    return {
      manual: shared.selected.some((id) => shared.only?.[id]),
      selected,
      others: shared.others.flatMap((id) => find(id) ?? []),
      edges,
      memory: memory(loadChats(), shared.selected),
      history: talk,
      tags,
      folders,
    };
  };

  const ticked = () => {
    const entries = attached.flatMap((t) => (only[t.id] ? [[t.id, only[t.id]!] as const] : []));
    return entries.length ? { only: Object.fromEntries(entries) } : {};
  };
  const sharedNow = () => ({
    selected: attached.map((t) => t.id),
    others: notes.filter((t) => !attached.some((a) => a.id === t.id)).map((t) => t.id),
    ...ticked(),
  });
  const files = () =>
    attached.map((t) => ({
      id: t.id,
      title: t.title || "Untitled",
      detail: only[t.id]
        ? `${only[t.id]!.length} of ${t.blocks.length} blocks`
        : `whole note · ${t.blocks.length} block${t.blocks.length === 1 ? "" : "s"}`,
    }));

  const reply = (
    id: string,
    turn: Turn,
    context: Context,
    asked: string,
    share: NonNullable<Message["shared"]>,
    steps: Step[] = [],
    /** Who answered: an API's own name, or the tools on this device. */
    from = TOOLS_NAME,
  ) => {
    const spent = turn.tokens
      ? ` · ${turn.tokens.toLocaleString()} tokens · ${turn.priced ? money(turn.cost) : "price unknown"}`
      : "";
    // The model's suggestion replaces the first, rougher name once.
    // Only a chat's first answer may name it; a name already there is kept.
    if (turn.title)
      store((list) =>
        list.map((c) =>
          c.id === id && !c.named && !c.messages.some((m) => m.role === "ai" && !m.prompt)
            ? { ...c, title: turn.title!, named: true }
            : c,
        ),
      );
    const operations = mergeAnswers(turn.operations);
    push(id, {
      role: "ai",
      from,
      text: turn.message,
      info: turn.info + spent,
      map: turn.map,
      editable: turn.editable,
      // Compared with the whole note when applying, even if only some blocks were sent.
      base: Object.fromEntries(
        notes.filter((t) => t.id in turn.base).map((t) => [t.id, fingerprint(t)]),
      ),
      shared: share,
      ...(steps.length ? { steps } : {}),
      ...(turn.prompt ? { prompt: turn.prompt, request: asked } : {}),
      ...(operations.length
        ? {
            operations,
            labels: labels(
              operations,
              [...context.selected, ...context.others],
              turn.map,
              context.selected.length > 1,
            ),
            status: "pending" as const,
          }
        : {}),
    });
  };

  /** `external` writes a prompt for the user's own AI and returns it. */
  const open = (text: string) => {
    const existing = chat;
    const id = existing?.id ?? crypto.randomUUID();
    if (!existing) {
      store((list) => [
        {
          id,
          noteId: primary,
          noteTitle: attached[0]?.title || (attached.length ? "Untitled" : "Canvas"),
          notes: attached.map((t) => t.id),
          title: titleFrom(text, attached[0]?.title),
          updated: Date.now(),
          messages: [],
        },
        ...list,
      ]);
      setChatId(id);
    }
    return id;
  };

  /** "undo", "redo" and "restore the deleted image" work on the device, whatever the source. */
  const stepBack = (text: string) => {
    const wanted = historyRequest(text);
    if (!wanted) return false;
    const id = open(text);
    push(id, { role: "you", text });
    let answer = "";
    if (wanted.kind === "restore") {
      const count = onRestore(
        attached.map((t) => t.id),
        wanted.type,
      );
      answer = count
        ? `Restored ${count} deleted ${wanted.type ?? "block"}${count === 1 ? "" : "s"}.`
        : `I found no deleted ${wanted.type ?? "block"} to restore. Vellum keeps deletions from this session only; a whole deleted note is in Trash.`;
    } else if (wanted.kind === "undo" ? canUndoBoard : canRedoBoard) {
      (wanted.kind === "undo" ? onUndo : onRedo)();
      answer =
        wanted.kind === "undo"
          ? "Undid the last change. Type redo to put it back."
          : "Redid the change.";
    } else answer = `There is nothing to ${wanted.kind} yet.`;
    push(id, { role: "ai", text: answer, info: "Done on your device" });
    setRequest("");
    return true;
  };

  /** Copies or saves the system prompt; the user then asks their own AI. */
  const promptOut = async (how: "copy" | "md" | "txt") => {
    try {
      const share = sharedNow();
      const context = contextFor(share, "");
      const made = chatPrompt(context, canvas || !context.selected.length);
      const text = made.prompt!;
      if (how === "copy") {
        if (!(await copy(text))) throw new Error("Could not copy. Use the .txt button instead.");
      } else
        await saveExport(
          new Blob([text], { type: how === "md" ? "text/markdown" : "text/plain" }),
          `vellum-ai-prompt.${how}`,
        );
      reply(open("Copy-paste with my AI"), made, context, "", share);
      setNote(
        how === "copy"
          ? "System prompt copied. Paste it into your AI and ask there. Then press Paste reply."
          : "System prompt saved. Give the file to your AI, then press Paste reply.",
      );
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    }
  };

  /** A tool from the Tools page. */
  const tool = (id: ToolId, name: string) => {
    if (busy) return;
    const share = sharedNow();
    const context = contextFor(share, "");
    const chatId = open(name);
    push(chatId, { role: "you", text: name, files: files() });
    reply(chatId, localTurn(context, runTool(id, context), name), context, name, share);
    setView("chat");
  };

  /** The picture tool: added to the first attached note, or to a new one. */
  const pictures = async (query: string, count: number) => {
    if (busy) return;
    const share = sharedNow();
    const context = contextFor(share, "");
    const name = `Find pictures: ${query}`;
    const chatId = open(name);
    push(chatId, { role: "you", text: name, files: files() });
    setView("chat");
    setBusy("Finding pictures…");
    const blocks = [{ type: "image" as const, search: query, count }];
    const operation: Operation = context.selected.length
      ? { op: "add", note: "n1", position: "end", blocks }
      : { op: "new_note", title: searchWords(query), blocks };
    const local = localTurn(context, { message: "", operations: [operation] }, name);
    const found = await withImages(local);
    setBusy("");
    reply(
      chatId,
      {
        ...found,
        message: found.message || "Check the pictures, then press Apply.",
        info: "Searched online with safe search",
      },
      context,
      name,
      share,
    );
  };

  /** Statistics and clean-up come from the notes themselves, not from any model. */
  const report = (text: string) => {
    const id = open(text);
    push(id, { role: "you", text, files: files() });
    const stats = statistics(attached.length ? attached : notes, edges);
    push(id, {
      role: "ai",
      text: attached.length ? "" : "No note attached, so this covers every note.",
      stats,
      info: "Counted on your device · nothing sent",
    });
  };

  const send = async (value = request, onDevice = false) => {
    const text = value.trim();
    if (!text || busy) return;
    setNote("");
    // The apps refuse requests above 200,000 characters; say so before trying.
    if (!onDevice && provider && text.length > 120_000)
      return setNote(
        `That message is too long to send (${text.length.toLocaleString("en")} characters). Put it in a note and ask about the note.`,
      );
    if (stepBack(text)) return;
    const empty = attached.find((t) => only[t.id]?.length === 0);
    if (empty)
      return setNote(
        `No blocks of “${empty.title || "Untitled"}” are ticked. Tick at least one in “+ Notes”, or remove the note.`,
      );
    const turn = ++run.current;
    const talk = history(chat?.messages ?? []);
    if (/^(show )?(note )?(statistics|stats)$/i.test(text)) {
      setRequest("");
      return report(text);
    }
    const share = sharedNow();
    const id = open(text);
    push(id, { role: "you", text, files: files() });
    setRequest("");
    setBusy("Working…");
    let source = TOOLS_NAME;
    setLive([]);
    // Let the message appear before any heavy work starts.
    await new Promise((done) => setTimeout(done, 30));
    const steps: Step[] = [];
    // Steps appear one after another, slowly enough to follow.
    const pause = still() ? 0 : 450;
    let shown = 0;
    let pace = Promise.resolve();
    const step = (label: string, sent?: string, blocks?: Step["blocks"]) => {
      steps.push({
        label,
        ...(sent ? { sent: sent.slice(0, 12_000) } : {}),
        ...(blocks ? { blocks } : {}),
      });
      pace = pace.then(async () => {
        if (turn !== run.current) return;
        setLive(steps.slice(0, ++shown));
        if (pause) await new Promise((done) => setTimeout(done, pause));
      });
    };
    try {
      const context = contextFor(share, talk);
      // Exact commands are carried out here, whichever AI is chosen.
      const done = onDevice
        ? null
        : (command(text, context) ?? (pasting && asksCleanUp(text) ? cleanUp(context) : null));
      if (!done && !onDevice)
        source = provider ? `${provider.name} · ${provider.model}` : "Manual AI";
      let result: Turn;
      if (done) {
        step("Understood as an exact command (nothing is sent)");
        result = localTurn(context, done, text);
        if (done.operations.length) step("Prepared the changes for you to check");
      } else if (onDevice && asksCleanUp(text)) {
        step("Comparing your notes on this device");
        result = localTurn(context, cleanUp(context), text);
      } else if (pasting && !onDevice) {
        step(
          "Writing a prompt for your own AI (nothing is sent)",
          undefined,
          outline(context, "all", text),
        );
        result = pastePrompt(context, text);
        // Put it on the clipboard at once, so it only has to be pasted.
        if (await copy(result.prompt!)) {
          result = {
            ...result,
            message:
              "Prompt copied to your clipboard. Paste it into your AI, then press Paste reply.",
          };
          step("Copied the prompt to your clipboard");
        }
      } else
        result = await runTurn({
          context,
          request: text,
          provider: onDevice ? null : provider,
          transport: bridge(),
          onStep: step,
        });
      if (
        result.operations.some((o) => "blocks" in o && o.blocks.some((b) => b.type === "image"))
      ) {
        setBusy("Finding pictures…");
        result = await withImages(result, step);
      }
      await pace;
      if (turn !== run.current) return;
      reply(id, result, context, text, share, steps, source);
    } catch (error) {
      fail(id, error, steps, source);
    }
    if (turn === run.current) setBusy("");
  };

  // The last prompt of this chat is the one a pasted reply answers.
  const asked = chat?.messages.reduce<Message | undefined>((f, m) => (m.prompt ? m : f), undefined);
  const paste = async (text: string) => {
    const id = open("Pasted reply");
    // The pasted reply stays in the chat as a record of what was done.
    push(id, { role: "you", text: text.slice(0, 100_000) });
    try {
      // Without a copied prompt, the ids are read against the notes attached now.
      const share = asked?.shared ?? sharedNow();
      const context = contextFor(share, "");
      const changed = context.selected.some(
        (t) =>
          asked?.base?.[t.id] &&
          asked.base[t.id] !== fingerprint(notes.find((n) => n.id === t.id)!),
      );
      const map = asked?.map ?? refs([...context.selected, ...context.others]);
      const editable =
        asked?.editable ??
        Object.keys(map).filter(
          (ref) =>
            Number(ref.slice(1).split(".")[0]) <= context.selected.length && ref.includes("."),
        );
      const result = readPaste(context, asked?.request ?? "", text, editable, map);
      if (changed && result.operations.length)
        result.message +=
          " (The note has changed since the prompt was copied, so check the preview.)";
      reply(id, await withImages(result), context, asked?.request ?? "", share, [], "Manual AI");
      return true;
    } catch (error) {
      fail(id, error);
      return false;
    }
  };

  /** Ticks through the changes before making them, so each one can be seen. */
  const applySlowly = (index: number, m: Message) => {
    const total = pickedChanges(m.operations ?? [], m.skipped).length;
    if (still() || !total) return apply(index, m);
    if (applying) return;
    const each = Math.min(380, 1800 / total);
    let done = 0;
    setApplying({ index, done });
    const next = () => {
      setApplying({ index, done: ++done });
      if (done < total) return void setTimeout(next, each);
      setTimeout(() => {
        setApplying(null);
        latest.current(index, m);
      }, each);
    };
    setTimeout(next, each);
  };

  const apply = (index: number, m: Message) => {
    if (!chat || !m.operations) return;
    const wanted = pickedChanges(m.operations, m.skipped).map((c) => c.op);
    if (!wanted.length) return;
    const result = applyOperations(notes, edges, wanted, m.map ?? {}, m.editable ?? []);
    if (!result.ok) return fail(chat.id, result.reason);
    const changed = result.changes.edits.map((e) => e.id);
    if (changed.some((id) => m.base?.[id] !== fingerprint(notes.find((t) => t.id === id)!))) {
      patch(chat.id, index, { status: "kept" });
      return fail(chat.id, "The note changed since this reply. Please ask again.");
    }
    // Light up what changed, once it has been drawn.
    const before = new Map(notes.flatMap((t) => t.blocks.map((b) => [b.id, JSON.stringify(b)])));
    const lit = [
      ...result.changes.edits.flatMap((e) =>
        e.blocks
          .filter((b) => before.get(b.id) !== JSON.stringify(b))
          .map((b) => `[data-block-id="${CSS.escape(b.id)}"]`),
      ),
      ...[
        ...(result.changes.meta ?? []).map((n) => n.id),
        ...(result.changes.places ?? []).flatMap((p) => p.ids),
      ].map((id) => `.react-flow__node[data-id="${CSS.escape(id)}"] > *`),
    ];
    const back = onApply(result.changes);
    if (lit.length && !still())
      setTimeout(() => {
        for (const found of document.querySelectorAll(lit.join(","))) {
          found.classList.add("ai-flash");
          setTimeout(() => found.classList.remove("ai-flash"), 1800);
        }
      }, 250);
    undo.current.set(`${chat.id}:${index}`, {
      back,
      after: Object.fromEntries(
        result.changes.edits.map((e) => [
          e.id,
          fingerprint({ id: e.id, blocks: e.blocks } as Task),
        ]),
      ),
    });
    patch(chat.id, index, { status: "applied", did: result.did });
  };

  const canUndo = (key: string) => {
    const entry = undo.current.get(key);
    return (
      !!entry &&
      Object.entries(entry.after).every(([id, print]) => {
        const note = notes.find((t) => t.id === id);
        return !note || fingerprint(note) === print;
      })
    );
  };

  useEffect(() => {
    setFinding(false);
    setRenaming(false);
  }, [chatId]);

  // Ctrl+F searches the chat while the pointer or the cursor is in the panel.
  useEffect(() => {
    const find = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "f") return;
      const root = panel.current;
      if (!root || !(root.matches(":hover") || root.contains(document.activeElement))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (view === "chats")
        return root.querySelector<HTMLInputElement>(".ai-search input")?.focus();
      if (!chat) return;
      setView("chat");
      setFinding(true);
      // Pressing it again selects what was typed.
      root.querySelector<HTMLInputElement>(".ai-findbar input")?.select();
    };
    window.addEventListener("keydown", find, true);
    return () => window.removeEventListener("keydown", find, true);
  }, [view, chat?.id]);

  const showNote = (file: { id?: string; title: string }) => {
    // Older messages only kept the title.
    const note = notes.find((t) =>
      file.id ? t.id === file.id : (t.title || "Untitled") === file.title,
    );
    if (!note) return setNote(`“${file.title}” is no longer among your notes.`);
    onOpenNote(note);
  };

  const newChat = () => {
    run.current++;
    setBusy("");
    fresh.current = true;
    setOnly({});
    setChatId(null);
    setPicked(null);
    setRequest("");
    setPasted("");
    setPasteOpen(false);
    setNote("");
    setView("chat");
  };

  const found = [...chats]
    .sort((a, b) => b.updated - a.updated)
    .filter((c) => {
      const words = search.trim().toLowerCase();
      return (
        !words ||
        [c.title, c.noteTitle, ...c.messages.map((m) => m.text)].some((t) =>
          t?.toLowerCase().includes(words),
        )
      );
    });
  const removeChats = (ids: string[]) => {
    store((list) => list.filter((c) => !ids.includes(c.id)));
    if (chatId && ids.includes(chatId)) setChatId(null);
    setMarked(null);
  };
  const askRemove = (ids: string[], title: string) =>
    setQuestion({
      title,
      body: "Your notes are not changed. This cannot be undone.",
      action: "Delete",
      run: () => removeChats(ids),
    });
  const rename = (id: string, title: string) =>
    store((list) => list.map((c) => (c.id === id ? { ...c, title, named: true } : c)));
  const noteTables = (ids: string[]) =>
    ids.flatMap(
      (id) =>
        notes.find((t) => t.id === id)?.blocks.flatMap((b) => (b.type === "table" ? [b] : [])) ??
        [],
    );
  const blockAt = (map: Record<string, string>, ref: string) =>
    notes.find((t) => t.id === map[ref.split(".")[0]!])?.blocks.find((b) => b.id === map[ref]);

  const presets = [
    ...(attached.length > 1 ? PRESETS.many : attached.length ? PRESETS.note : []),
    ...(canvas || !attached.length || attached.length > 1 ? PRESETS.canvas : []),
  ];
  const toggle = (id: string) => {
    const now = attached.map((t) => t.id);
    setPicked(now.includes(id) ? now.filter((x) => x !== id) : [...now, id]);
  };

  const resize = (e: React.PointerEvent) => {
    const box = panel.current!.getBoundingClientRect();
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const root = document.documentElement;
    drag(e, (dx, dy) => {
      if (mobile) {
        const height = Math.min(window.innerHeight - 90, Math.max(240, box.height - dy));
        root.style.setProperty("--ai-height", `${height}px`);
      } else {
        const width = Math.round(Math.min(window.innerWidth * 0.6, Math.max(300, box.width - dx)));
        root.style.setProperty("--ai-width", `${width}px`);
        try {
          localStorage.setItem("vellum:ai-width", String(width));
        } catch {
          /* the width still applies now */
        }
      }
    });
  };

  latest.current = apply;

  return createPortal(
    <aside className={`ai-panel${closing ? " is-closing" : ""}`} aria-label="AI Mode" ref={panel}>
      <div
        className="ai-edge"
        role="separator"
        aria-label="Resize AI panel"
        onPointerDown={resize}
      />
      <header>
        <strong>
          <Sparkles size={17} /> AI Mode
        </strong>
        <span>
          <button
            title="Undo"
            aria-label="Undo last change"
            disabled={!canUndoBoard}
            onClick={onUndo}
          >
            <Undo2 size={16} />
          </button>
          <button title="Redo" aria-label="Redo change" disabled={!canRedoBoard} onClick={onRedo}>
            <Redo2 size={16} />
          </button>
          <button title="New chat" aria-label="New chat" onClick={newChat}>
            <MessageSquarePlus size={17} />
          </button>
          <button
            title="All chats"
            aria-label="All chats"
            aria-pressed={view === "chats"}
            onClick={() => setView(view === "chats" ? "chat" : "chats")}
          >
            <MessagesSquare size={17} />
            <i>{chats.length}</i>
          </button>
          <button
            title="API settings"
            aria-label="API settings"
            aria-pressed={view === "settings"}
            onClick={() => setView(view === "settings" ? "chat" : "settings")}
          >
            <Settings size={17} />
          </button>
          <button aria-label="Close AI Mode" onClick={leave}>
            <X size={17} />
          </button>
        </span>
      </header>

      {view === "settings" && (
        <div className="ai-body">
          <AiSettings
            providers={providers}
            onChange={(list, id) => {
              setProviders(list);
              setChosen(id);
              localStorage.setItem("vellum:ai-chosen", id);
            }}
            onDone={() => setView("chat")}
          />
        </div>
      )}

      {view === "notes" && (
        <div className="ai-body">
          <input
            aria-label="Search notes"
            placeholder="Search notes…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
          <div className="ai-line">
            <button className="ai-link" onClick={() => setPicked(notes.map((t) => t.id))}>
              Select all
            </button>
            <button className="ai-link" onClick={() => setPicked([])}>
              Clear
            </button>
            <button className="btn-primary" onClick={() => setView("chat")}>
              Done ({attached.length})
            </button>
          </div>
          {notes
            .filter((t) => (t.title || "Untitled").toLowerCase().includes(filter.toLowerCase()))
            .map((t) => (
              <div key={t.id} className="ai-note-pick">
                <label className="ai-pick">
                  <input
                    type="checkbox"
                    checked={attached.some((a) => a.id === t.id)}
                    onChange={() => toggle(t.id)}
                  />
                  <span>{t.title || "Untitled"}</span>
                </label>
                {attached.some((a) => a.id === t.id) && t.blocks.length > 0 && (
                  <button
                    type="button"
                    className="ai-link"
                    aria-expanded={openNote === t.id}
                    onClick={() => setOpenNote(openNote === t.id ? "" : t.id)}
                  >
                    {only[t.id] ? `${only[t.id]!.length}/${t.blocks.length} blocks` : "All blocks"}
                    {openNote === t.id ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                )}
                {openNote === t.id && attached.some((a) => a.id === t.id) && (
                  <div className="ai-blocks">
                    {t.blocks.map((b, i) => (
                      <label key={b.id} className="ai-pick">
                        <input
                          type="checkbox"
                          checked={only[t.id]?.includes(b.id) ?? true}
                          onChange={() =>
                            setOnly((all) => {
                              const now = all[t.id] ?? t.blocks.map((x) => x.id);
                              const next = now.includes(b.id)
                                ? now.filter((x) => x !== b.id)
                                : [...now, b.id];
                              const rest = { ...all };
                              if (t.blocks.every((x) => next.includes(x.id))) delete rest[t.id];
                              else rest[t.id] = next;
                              return rest;
                            })
                          }
                        />
                        <span>
                          {i + 1}. {blockTitle(b)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
          <p className="ai-muted">
            The AI can read the ticked notes. With none ticked it sees only note titles and short
            summaries, which is enough to organise the canvas.
          </p>
        </div>
      )}

      {view === "tools" && (
        <ToolsMenu
          scope={
            attached.length === 1
              ? `“${attached[0]!.title || "Untitled"}”`
              : attached.length
                ? `${attached.length} notes`
                : "all notes"
          }
          presets={presets}
          onRun={(preset) => {
            setView("chat");
            void send(preset, true);
          }}
          onTool={tool}
          onStats={() => {
            setView("chat");
            report("Statistics");
          }}
          onPictures={(query, count) => void pictures(query, count)}
          onReplace={() => {
            setView("chat");
            setRequest('replace "" with ""');
          }}
          onBack={() => setView("chat")}
        />
      )}

      {view === "source" && (
        <SourcePicker
          providers={providers}
          value={pasting ? PASTE : (provider?.id ?? "")}
          onPick={(id) => {
            setChosen(id);
            localStorage.setItem("vellum:ai-chosen", id);
            setView("chat");
          }}
          onAdd={() => setView("settings")}
          onBack={() => setView("chat")}
        />
      )}

      {view === "chats" && (
        <ChatList
          chats={found}
          total={chats.length}
          active={chatId}
          search={search}
          onSearch={setSearch}
          marked={marked}
          onMarked={setMarked}
          onOpen={(id) => {
            fresh.current = false;
            setChatId(id);
            setView("chat");
          }}
          onNew={newChat}
          onRename={rename}
          onPin={(id) =>
            store((list) => list.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)))
          }
          onRemove={askRemove}
        />
      )}

      {view === "chat" && (
        <>
          {chat && (
            <div className="ai-chatname">
              {renaming ? (
                <Rename
                  name={chat.title}
                  onCancel={() => setRenaming(false)}
                  onSave={(name) => {
                    rename(chat.id, name);
                    setRenaming(false);
                  }}
                />
              ) : (
                <>
                  <b>{chat.title}</b>
                  <button
                    type="button"
                    className="ai-back"
                    aria-label="Back to all chats"
                    title="All chats"
                    onClick={() => setView("chats")}
                  >
                    <ArrowLeft size={14} /> Chats
                  </button>
                  <button
                    type="button"
                    aria-label="Rename this chat"
                    title="Rename"
                    onClick={() => setRenaming(true)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label="Find in this chat"
                    title="Find in chat"
                    aria-pressed={finding}
                    onClick={() => setFinding(!finding)}
                  >
                    <Search size={15} />
                  </button>
                </>
              )}
            </div>
          )}
          {finding && chat && (
            <FindBar root={log} version={chat.messages} onClose={() => setFinding(false)} />
          )}
          <div className="ai-body" aria-live="polite" ref={log} tabIndex={-1}>
            {!chat && (
              <div className="ai-empty">
                <Sparkles size={26} />
                <b>
                  {attached.length === 1
                    ? `Ask about “${attached[0]!.title || "Untitled"}”`
                    : attached.length
                      ? `Ask about ${attached.length} notes`
                      : "Organise the canvas, or choose notes"}
                </b>
                <small>Type below, or start with one of these.</small>
                <div className="ai-starts">
                  {(attached.length
                    ? [
                        ["Summarize", "The main points"],
                        ["Quiz me (10 questions)", "Test yourself"],
                        ["Make a table", "Organise the facts"],
                        ["Key points", "What to remember"],
                      ]
                    : [
                        ["Arrange the canvas by topic", "Group related notes"],
                        ["Connect related notes", "Draw the links"],
                      ]
                  ).map(([name, about]) => (
                    <button key={name} onClick={() => void send(name, true)}>
                      <b>{name}</b>
                      <span>{about}</span>
                    </button>
                  ))}
                  <button onClick={() => setView("tools")}>
                    <b>⚡ All tools</b>
                    <span>Runs on your device</span>
                  </button>
                </div>
              </div>
            )}
            {chat?.messages.map((m, index) => (
              <div key={index} className={`ai-msg ai-${m.role}`} data-error={m.error}>
                {m.role === "ai" && (
                  <span className="ai-who">
                    <i>
                      <Sparkles size={12} />
                    </i>
                    {m.from ?? (/device|offline/i.test(m.info ?? "") ? TOOLS_NAME : "AI")}
                  </span>
                )}
                {m.text &&
                  (m.role === "ai" && !m.error ? (
                    <Reply text={m.text} />
                  ) : longText(m) ? (
                    <Resizable className="ai-long" tools={!m.error && <CopyButton text={m.text} />}>
                      <Long text={m.text} />
                    </Resizable>
                  ) : (
                    <p>{m.text}</p>
                  ))}
                {m.files && m.files.length > 0 && (
                  <div className="ai-files">
                    {m.files.map((f, i) => (
                      <button
                        type="button"
                        key={i}
                        title="Open this note"
                        onClick={() => showNote(f)}
                      >
                        <Paperclip size={12} />
                        <b>{f.title}</b>
                        <small>{f.detail}</small>
                      </button>
                    ))}
                  </div>
                )}
                {m.text && !m.error && !m.prompt && !longText(m) && <CopyButton text={m.text} />}
                {m.prompt && (
                  <>
                    <CopyButton big text={m.prompt} label="Copy full prompt" />
                    <Resizable className="ai-raw">
                      <Long as="pre" text={m.prompt} />
                    </Resizable>
                  </>
                )}
                {m.operations && (
                  <>
                    <Changes
                      operations={m.operations}
                      names={m.labels ?? []}
                      blockName={(ref) => `block ${ref.split(".")[1]?.slice(1) ?? ref}`}
                      existing={noteTables(m.shared?.selected ?? [])}
                      done={m.status === "applied"}
                      skipped={m.skipped}
                      {...(m.status === "pending"
                        ? {
                            onToggle: (key: string) =>
                              patch(chat.id, index, {
                                skipped: m.skipped?.includes(key)
                                  ? m.skipped.filter((k) => k !== key)
                                  : [...(m.skipped ?? []), key],
                              }),
                          }
                        : {})}
                      source={(ref) => blockAt(m.map ?? {}, ref)}
                    />
                    {m.status === "pending" && (
                      <div className="ai-actions">
                        <button
                          className="btn-primary"
                          disabled={!!applying || !pickedChanges(m.operations, m.skipped).length}
                          onClick={() => applySlowly(index, m)}
                        >
                          {applying?.index === index ? "Applying…" : "Apply"}
                        </button>
                        <button
                          className="btn-ghost"
                          onClick={() => patch(chat.id, index, { status: "kept" })}
                        >
                          Discard
                        </button>
                      </div>
                    )}
                    {applying?.index === index && (
                      <ol className="ai-applying" role="status">
                        {pickedChanges(m.operations, m.skipped).map(({ i: at }, i) => (
                          <li key={i} data-done={i < applying.done}>
                            {(m.labels?.[at] ?? "Change").replace(/^[^\p{L}\p{N}“"]+\s*/u, "")}
                          </li>
                        ))}
                      </ol>
                    )}
                    {m.status === "applied" && (
                      <div className="ai-status">
                        ✓ Applied
                        {canUndo(`${chat.id}:${index}`) && (
                          <button
                            className="ai-link"
                            onClick={() => {
                              undo.current.get(`${chat.id}:${index}`)!.back();
                              patch(chat.id, index, { status: "undone" });
                            }}
                          >
                            Undo
                          </button>
                        )}
                      </div>
                    )}
                    {(m.status === "kept" || m.status === "undone") && (
                      <div className="ai-status ai-status-off">
                        {m.status === "kept" ? "✕ Discarded" : "↺ Undone"}
                        <button className="ai-link" onClick={() => apply(index, m)}>
                          Apply
                        </button>
                      </div>
                    )}
                  </>
                )}
                {m.stats && <StatsCard stats={m.stats} />}
                {m.steps && <Steps steps={m.steps} />}
                {m.info && <small className="ai-muted">{m.info}</small>}
              </div>
            ))}
            {busy && (
              <div className="ai-msg ai-ai" role="status">
                <Steps steps={live} running />
                <span className="ai-dots" /> {busy}
              </div>
            )}
            <div ref={end} />
          </div>
          <footer>
            <div className="ai-chips">
              <button className="ai-add" onClick={() => setView("notes")}>
                + Notes
              </button>
              {attached.map((t) => (
                <button key={t.id} title="Remove from this request" onClick={() => toggle(t.id)}>
                  {t.title || "Untitled"}
                  {only[t.id] ? ` · ${only[t.id]!.length}/${t.blocks.length}` : ""} ×
                </button>
              ))}
            </div>
            {!provider && (
              <div className="ai-own" role="group" aria-label="Manual AI">
                <small>Manual AI: works with ChatGPT, Claude and others</small>
                <div>
                  <button onClick={() => void promptOut("copy")}>
                    <Copy size={14} /> Copy system prompt
                  </button>
                  <button aria-label="Download prompt as .md" onClick={() => void promptOut("md")}>
                    <Download size={14} /> .md
                  </button>
                  <button
                    aria-label="Download prompt as .txt"
                    onClick={() => void promptOut("txt")}
                  >
                    <Download size={14} /> .txt
                  </button>
                  <button aria-expanded={pasteOpen} onClick={() => setPasteOpen(!pasteOpen)}>
                    <ClipboardPaste size={14} /> Paste reply
                  </button>
                </div>
                {pasteOpen && (
                  <>
                    <textarea
                      autoFocus
                      aria-label="Reply from your AI"
                      placeholder="Paste your AI's reply here (Ctrl+V, or long-press on a phone)"
                      rows={4}
                      value={pasted}
                      onChange={(e) => setPasted(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                    <button
                      className="ai-use"
                      disabled={!pasted.trim()}
                      onClick={() => {
                        setNote("");
                        void paste(pasted).then((ok) => {
                          if (!ok) return;
                          setPasted("");
                          setPasteOpen(false);
                        });
                      }}
                    >
                      Use this reply
                    </button>
                  </>
                )}
                {note && <small role="status">{note}</small>}
              </div>
            )}
            <div className="ai-line">
              <button
                className="ai-source"
                aria-label="AI source"
                onClick={() => setView("source")}
              >
                <Sparkles size={14} />
                <span>{provider ? `${provider.name} · ${provider.model}` : "Manual AI"}</span>
                <ChevronUp size={14} />
              </button>
              <button className="ai-tools" onClick={() => setView("tools")}>
                <Zap size={14} /> Tools
              </button>
              {providers.length === 0 && (
                <button className="ai-link" onClick={() => setView("settings")}>
                  Add API key
                </button>
              )}
            </div>
            <div className="ai-compose">
              <textarea
                ref={box}
                data-long={request.length > 4000}
                aria-label="Request for AI"
                placeholder="Ask, or tell AI what to change…"
                rows={2}
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
              />
              {busy ? (
                <button
                  aria-label="Stop"
                  onClick={() => {
                    run.current++;
                    setBusy("");
                  }}
                >
                  <Square size={15} />
                </button>
              ) : (
                <button aria-label="Send" disabled={!request.trim()} onClick={() => void send()}>
                  <ArrowUp size={18} />
                </button>
              )}
            </div>
            <small className="ai-muted">
              {provider
                ? `Today ${money(today.cost)} · ${today.requests}/${today.dailyRequests} requests · ${today.tokens.toLocaleString()} tokens · all time ${money(today.total)}${
                    provider.inputPrice ||
                    provider.outputPrice ||
                    provider.baseUrl.includes("openrouter")
                      ? ""
                      : " · add prices in settings to see cost"
                  }`
                : "Vellum writes the prompt. You choose which AI receives it."}
            </small>
          </footer>
        </>
      )}
      {question && <Confirm question={question} onClose={() => setQuestion(null)} />}
    </aside>,
    document.body,
  );
}
