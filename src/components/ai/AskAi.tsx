import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Copy } from "lucide-react";
import { EditorSelect } from "@/components/blocks/EditorSelect";
import { Modal } from "@/components/board/Modal";
import { BlockStackView } from "@/components/blocks/BlockStack";
import { NoteLinksContext } from "@/components/blocks/NoteTextField";
import { pastePrompt, readPaste, runTurn, type Context, type Turn } from "@/lib/ai/agent";
import { resolveImages } from "@/lib/ai/images";
import { applyOperations, type Operation } from "@/lib/ai/protocol";
import { bridge, loadProviders, systemCopy } from "@/lib/ai/providers";
import { richBlocks } from "@/lib/ai/rich";
import type { Block, Task } from "@/types/board";

const OWN = "own";
/** The app's clipboard, or the browser's outside the apps. */
const copy = async (text: string) =>
  (await systemCopy(text)) ||
  (navigator.clipboard?.writeText(text).then(
    () => true,
    () => false,
  ) ??
    false);
/** No model at all: the words typed are searched for. */
const PICTURES = "pictures";
const IDEAS = [
  "Summarise this note",
  "Turn the points into a table",
  "Explain this simply",
  "Make 5 quiz questions",
];

/** One request made from inside a note. The answer is added where it was asked; no chat is kept. */
export function AskAi({
  blocks,
  onInsert,
  onClose,
}: {
  blocks: Block[];
  onInsert: (blocks: Block[]) => void;
  onClose: () => void;
}) {
  const notes = useContext(NoteLinksContext);
  const home =
    notes.find((t) => t.blocks.some((b) => blocks.some((x) => x.id === b.id))) ??
    ({ id: "ask", title: "This note", blocks: [], tags: [] } as unknown as Task);
  const [providers] = useState(loadProviders);
  const [chosen, setChosen] = useState(() => {
    const saved = localStorage.getItem("vellum:ai-chosen");
    return providers.some((p) => p.id === saved) ? saved! : (providers[0]?.id ?? OWN);
  });
  const [count, setCount] = useState(3);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  // After the menu that opened this has handed focus back.
  useEffect(() => {
    const timer = window.setTimeout(() => box.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, []);
  const [query, setQuery] = useState("");
  const [also, setAlso] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [pasted, setPasted] = useState("");
  const [answer, setAnswer] = useState<Block[] | null>(null);
  const run = useRef(0);
  const provider = providers.find((p) => p.id === chosen) ?? null;

  const context = (): Context => ({
    selected: [{ ...home, blocks }, ...notes.filter((t) => also.includes(t.id))],
    others: [],
    edges: [],
    memory: [],
    history: "",
  });
  const request = () =>
    `${query.trim()}\n\n(This was asked inside note n1, where new blocks are wanted. Answer with "add" operations on note n1 only and change nothing else.)`;

  const show = async (turn: Turn, at: number) => {
    const { operations, problems } = await resolveImages(turn.operations, setStatus);
    if (at !== run.current) return;
    const added = operations.flatMap((op) =>
      op.op === "add"
        ? [{ op: "add", note: "n1", position: "end", blocks: op.blocks } as Operation]
        : [],
    );
    const selected = context().selected;
    const result = added.length ? applyOperations(selected, [], added, turn.map, []) : null;
    if (result && !result.ok) throw new Error(result.reason);
    const old = new Set(blocks.map((b) => b.id));
    const fresh = result?.ok
      ? (result.changes.edits.find((e) => e.id === home.id)?.blocks.filter((b) => !old.has(b.id)) ??
        [])
      : richBlocks(turn.message);
    setAnswer(fresh);
    setStatus(
      [...problems, fresh.length ? "" : "The reply had nothing to add."].filter(Boolean).join(" "),
    );
  };

  const attempt = async (work: (at: number) => Promise<void>) => {
    const at = ++run.current;
    setBusy(true);
    setAnswer(null);
    setStatus("Working…");
    try {
      await work(at);
    } catch (error) {
      if (at === run.current) setStatus(error instanceof Error ? error.message : String(error));
    }
    if (at === run.current) setBusy(false);
  };
  const ask = () => {
    if (!query.trim() || busy) return;
    if (chosen === PICTURES) {
      const operations: Operation[] = [
        {
          op: "add",
          note: "n1",
          position: "end",
          blocks: [{ type: "image", search: query.trim(), count }],
        },
      ];
      const map = pastePrompt(context(), query).map;
      void attempt((at) => show({ message: "", operations, map } as unknown as Turn, at));
      return;
    }
    if (!provider) {
      const made = pastePrompt(context(), request()).prompt!;
      setPrompt(made);
      void copy(made).then((ok) =>
        setStatus(
          ok
            ? "Prompt copied. Paste it into your AI, then paste its reply below."
            : "Copy the prompt below into your AI.",
        ),
      );
      return;
    }
    void attempt(async (at) =>
      show(
        await runTurn({
          context: context(),
          request: request(),
          provider,
          transport: bridge(),
          onStep: (step) => at === run.current && setStatus(step),
        }),
        at,
      ),
    );
  };
  const usePasted = () =>
    void attempt(async (at) => {
      const made = pastePrompt(context(), request());
      await show(readPaste(context(), request(), pasted, made.editable, made.map), at);
    });

  const close = () => {
    run.current++;
    onClose();
  };
  const others = notes.filter(
    (t) =>
      !t.deleted &&
      t.id !== home.id &&
      (t.title || "Untitled").toLowerCase().includes(find.toLowerCase()),
  );

  const pictures = chosen === PICTURES;
  const action = busy
    ? "Working…"
    : answer
      ? "Try again"
      : pictures
        ? "Find pictures"
        : provider
          ? "Ask"
          : "Copy prompt";

  return createPortal(
    <Modal
      title="Ask AI"
      onClose={close}
      baseWidth={600}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={close}>
            {answer ? "Discard" : "Cancel"}
          </button>
          {chosen === OWN && prompt ? null : (
            <button
              type="button"
              className={answer?.length ? "btn-ghost" : "btn-primary"}
              disabled={busy || !query.trim()}
              onClick={ask}
            >
              {action}
            </button>
          )}
          {answer?.length ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onInsert(answer);
                close();
              }}
            >
              Insert into note
            </button>
          ) : null}
        </>
      }
    >
      <div className="ask-ai" onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}>
        <div className="ask-box">
          <textarea
            ref={box}
            rows={3}
            aria-label="What should AI do here?"
            placeholder={
              pictures ? "Pictures of what? For example: blue whale" : "What should AI do here?"
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPrompt("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask();
              }
            }}
          />
          <div className="ask-row">
            <EditorSelect
              className="ask-select"
              aria-label="Answer with"
              value={chosen}
              onChange={(e) => {
                setChosen(e.target.value);
                setPrompt("");
              }}
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {`${p.name} · ${p.model}`}
                </option>
              ))}
              <option value={OWN}>Manual AI (copy and paste)</option>
              <option value={PICTURES}>Find pictures (no AI)</option>
            </EditorSelect>
            {pictures ? (
              <EditorSelect
                className="ask-select"
                aria-label="How many pictures"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "picture" : "pictures"}
                  </option>
                ))}
              </EditorSelect>
            ) : (
              <button
                type="button"
                className="ask-sources"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                Sources: this note{also.length ? ` + ${also.length}` : ""} <ChevronDown size={14} />
              </button>
            )}
          </div>
          {open && !pictures && (
            <div className="ask-list" role="group" aria-label="Sources">
              <input
                aria-label="Search notes"
                placeholder="Search notes to add"
                value={find}
                onChange={(e) => setFind(e.target.value)}
              />
              <div>
                <label>
                  <input type="checkbox" checked disabled />
                  <span>{home.title || "This note"} (this note)</span>
                </label>
                {others.slice(0, 100).map((t) => (
                  <label key={t.id}>
                    <input
                      type="checkbox"
                      checked={also.includes(t.id)}
                      onChange={() =>
                        setAlso(
                          also.includes(t.id) ? also.filter((id) => id !== t.id) : [...also, t.id],
                        )
                      }
                    />
                    <span>{t.title || "Untitled"}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
        {!query && !answer && !pictures && (
          <div className="ask-ideas">
            {IDEAS.map((idea) => (
              <button
                type="button"
                key={idea}
                onClick={() => {
                  setQuery(idea);
                  box.current?.focus();
                }}
              >
                {idea}
              </button>
            ))}
          </div>
        )}
        {chosen === OWN && prompt && (
          <>
            <div className="ask-prompt">
              <div>
                <b>Prompt for your AI</b>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    void copy(prompt).then((ok) =>
                      setStatus(
                        ok ? "Prompt copied." : "Could not copy. Select the text and copy it.",
                      ),
                    )
                  }
                >
                  <Copy size={14} /> Copy prompt
                </button>
              </div>
              <textarea readOnly rows={3} aria-label="Prompt to copy" value={prompt} />
            </div>
            <textarea
              rows={3}
              aria-label="Reply from your AI"
              placeholder="Paste the reply here"
              className="field"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
            />
            <button
              type="button"
              className="btn-ghost"
              disabled={!pasted.trim() || busy}
              onClick={usePasted}
            >
              Show the reply
            </button>
          </>
        )}
        {status && <p role="status">{status}</p>}
        {answer && answer.length > 0 && (
          <div className="ask-answer">
            <BlockStackView blocks={answer} all={[...blocks, ...answer]} />
          </div>
        )}
      </div>
    </Modal>,
    document.body,
  );
}
