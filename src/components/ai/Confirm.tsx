import { useEffect } from "react";

export interface Question {
  title: string;
  body: string;
  action: string;
  run: () => void;
}

export function Confirm({ question, onClose }: { question: Question; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="ai-confirm" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="alertdialog" aria-modal="true" aria-label={question.title}>
        <b>{question.title}</b>
        <p>{question.body}</p>
        <div>
          <button type="button" autoFocus onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="ai-danger"
            onClick={() => {
              question.run();
              onClose();
            }}
          >
            {question.action}
          </button>
        </div>
      </div>
    </div>
  );
}
