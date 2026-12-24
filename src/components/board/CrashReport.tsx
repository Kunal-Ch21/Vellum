import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { trail } from "@/lib/diagnostics";
import { Modal } from "./Modal";

export type Crash = {
  at: string;
  reason: string;
  exitCode: number;
  meaning: string;
  version: string;
  system: string;
  memory: string;
  engine?: string;
  dumps?: string;
  trail: string[];
};

declare global {
  interface Window {
    vellumCrash?: { take: () => Promise<Omit<Crash, "trail"> | null> };
  }
}

const text = (c: Crash) =>
  [
    "Vellum crash report",
    `Time: ${c.at}`,
    `Version: ${c.version}`,
    `System: ${c.system}`,
    `Memory: ${c.memory}`,
    "",
    "What happened",
    "The part of Vellum that draws the screen stopped, and was reopened.",
    `Reason: ${c.reason} (exit code ${c.exitCode})`,
    c.meaning,
    "",
    "What the app engine wrote",
    c.engine || "(nothing)",
    `Crash dump folder: ${c.dumps ?? "not available"}`,
    "",
    "Recent actions before the crash (oldest first)",
    ...c.trail,
  ].join("\n");

/** After a crash, shows what happened in a form that can be copied and sent. */
export function CrashReport() {
  const [report, setReport] = useState("");
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    // Read the actions before new ones push them out.
    const before = trail();
    void window.vellumCrash?.take().then((c) => c && setReport(text({ ...c, trail: before })));
  }, []);
  if (!report) return null;
  return createPortal(
    <Modal
      title="Vellum stopped unexpectedly"
      onClose={() => setReport("")}
      baseWidth={720}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={() => setReport("")}>
            Close
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              field.current?.select();
              void navigator.clipboard
                .writeText(report)
                .catch(() => document.execCommand("copy"))
                .then(() => setCopied(true));
            }}
          >
            {copied ? "Copied" : "Copy details"}
          </button>
        </>
      }
    >
      <p className="mb-2 text-sm">
        Your saved notes were not cleared, but the last unsaved edits may be missing. These details
        do not include anything you typed. Read them over before sharing.
      </p>
      <textarea
        ref={field}
        readOnly
        aria-label="Crash details"
        value={report}
        rows={18}
        className="field w-full font-mono text-xs"
      />
    </Modal>,
    document.body,
  );
}
