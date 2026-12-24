import { useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import type { Step } from "@/lib/ai/chats";
import { SYSTEM } from "@/lib/ai/agent";
import { CopyButton, Long, Resizable } from "./Preview";

/** What the assistant did, step by step, including exactly what was sent. */
export function Steps({ steps, running = false }: { steps: Step[]; running?: boolean }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState<number | "system" | null>(null);
  if (!steps.length) return null;
  const sends = steps.filter((s) => s.sent).length;
  const visible = running || open;
  return (
    <div className="ai-steps">
      {!running && (
        <button
          type="button"
          className="ai-link ai-steps-toggle"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          {steps.length} step{steps.length === 1 ? "" : "s"}
          {sends ? " · see what was sent" : " · nothing sent"}
        </button>
      )}
      {visible && (
        <ol>
          {steps.map((step, i) => (
            <li key={i} data-now={running && i === steps.length - 1}>
              <Check size={13} />
              <span>{step.label}</span>
              {step.blocks && (
                <div className="ai-sentmap">
                  {step.blocks.map((note, n) => (
                    <div key={n}>
                      <b>{note.note}</b>
                      <span>
                        {note.items.map((item, k) => (
                          <em
                            key={k}
                            data-full={item.full}
                            style={{ animationDelay: `${Math.min(k, 20) * 40}ms` }}
                          >
                            {item.name}
                          </em>
                        ))}
                      </span>
                    </div>
                  ))}
                  <small>Filled = sent in full. Outlined = only a short preview was sent.</small>
                </div>
              )}
              {step.sent && (
                <>
                  <button
                    type="button"
                    className="ai-link"
                    aria-expanded={shown === i}
                    onClick={() => setShown(shown === i ? null : i)}
                  >
                    {shown === i ? "Hide" : "Show what was sent"}
                  </button>
                  {shown === i && (
                    <div className="ai-sent">
                      <Resizable className="ai-raw">
                        <Long as="pre" text={step.sent} />
                      </Resizable>
                      <CopyButton text={step.sent} />
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {visible && sends > 0 && (
        <>
          <button
            type="button"
            className="ai-link"
            aria-expanded={shown === "system"}
            onClick={() => setShown(shown === "system" ? null : "system")}
          >
            {shown === "system" ? "Hide Vellum's instructions" : "Also sent: Vellum's instructions"}
          </button>
          {shown === "system" && (
            <Resizable className="ai-raw">
              <pre>{SYSTEM}</pre>
            </Resizable>
          )}
        </>
      )}
    </div>
  );
}
