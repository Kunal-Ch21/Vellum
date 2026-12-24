import { cloneElement, isValidElement, type ReactElement } from "react";
import { useEffect, useState } from "react";
import type { DiagramBlock } from "@/types/structured";
import { EditorSelect } from "./EditorSelect";
import {
  chooseQueueRange,
  queueState,
  setQueueType,
  priorityOrder,
  type QueueType,
} from "@/lib/queue";
export function StructureVariants({
  block: b,
  onChange,
}: {
  block: DiagramBlock;
  onChange: (b: DiagramBlock) => void;
}) {
  const q = queueState(b),
    [front, setFront] = useState(q.front),
    [rear, setRear] = useState(Math.max(0, q.rear)),
    [capacity, setCapacity] = useState(
      b.options.capacity ?? (b.kind === "queue" ? 150 : Math.max(8, b.values.length)),
    ),
    [error, setError] = useState("");
  useEffect(() => {
    setFront(q.front);
    setRear(Math.max(0, q.rear));
  }, [b.kind, q.front, q.rear]);
  useEffect(() => {
    setCapacity(b.options.capacity ?? (b.kind === "queue" ? 150 : Math.max(8, b.values.length)));
    setError("");
  }, [b.kind, b.options.capacity, b.values.length]);
  const apply = (fn: () => DiagramBlock) => {
    try {
      onChange(fn());
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cannot apply this setting.");
    }
  };
  const field = (label: string, content: React.ReactNode) => (
    <label className="visual-field">
      <span>{label}</span>
      {isValidElement(content) && content.type === EditorSelect
        ? cloneElement(content as ReactElement<{ "aria-label"?: string }>, { "aria-label": label })
        : content}
    </label>
  );
  const setOptions = (options: Partial<DiagramBlock["options"]>) =>
    apply(() => ({ ...b, options: { ...b.options, ...options } }));
  const choose = (
    label: string,
    value: string,
    options: { value: string; label: string }[],
    change: (value: string) => void,
  ) =>
    field(
      label,
      <EditorSelect value={value} onChange={(e) => change(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </EditorSelect>,
    );
  return (
    <section className="ds-variant-settings" aria-label="Structure type settings">
      <header>
        <strong>Type & behavior</strong>
        <small>Data stays in this draft until Apply.</small>
      </header>
      {b.kind === "queue" ? (
        <>
          {choose(
            "Queue type",
            q.type,
            [
              { value: "linear", label: "Linear queue · FIFO" },
              { value: "circular", label: "Circular queue · wrap around" },
              { value: "deque", label: "Deque · both ends" },
              { value: "priority", label: "Priority queue" },
            ],
            (v) => apply(() => setQueueType(b, v as QueueType, b.options.capacity ?? 150)),
          )}
          {q.type === "priority" &&
            choose(
              "Priority order",
              b.options.priorityOrder ?? "min",
              [
                { value: "min", label: "Minimum number first" },
                { value: "max", label: "Maximum number first" },
              ],
              (v) =>
                apply(() =>
                  priorityOrder({
                    ...b,
                    options: { ...b.options, priorityOrder: v as "min" | "max" },
                  }),
                ),
            )}
          <p className="ds-variant-hint">
            {q.type === "linear"
              ? "Enqueue advances Rear; dequeue advances Front without erasing the old cell."
              : q.type === "circular"
                ? "Front and Rear can wrap. Only active items are shown; capacity does not create blank cells."
                : q.type === "deque"
                  ? "Insert and remove at either end; indices wrap around."
                  : "Active items are sorted by priority. Equal priorities keep FIFO order."}
          </p>
          <div className="ds-pointer-fields">
            {field(
              "Front cell",
              <EditorSelect
                value={String(front)}
                disabled={!q.size}
                onChange={(e) => setFront(+e.target.value)}
              >
                {b.values.length ? (
                  b.values.map((v, i) => (
                    <option key={i} value={String(i)}>
                      [{i}] {v || "(empty cell)"}
                    </option>
                  ))
                ) : (
                  <option value="0">No cells</option>
                )}
              </EditorSelect>,
            )}
            {field(
              "Rear cell",
              <EditorSelect
                value={String(rear)}
                disabled={!q.size}
                onChange={(e) => setRear(+e.target.value)}
              >
                {b.values.length ? (
                  b.values.map((v, i) => (
                    <option key={i} value={String(i)}>
                      [{i}] {v || "(empty cell)"}
                    </option>
                  ))
                ) : (
                  <option value="0">No cells</option>
                )}
              </EditorSelect>,
            )}
          </div>
          <div className="visual-actions">
            <button
              type="button"
              className="btn-ghost"
              disabled={!q.size}
              onClick={() => apply(() => chooseQueueRange(b, front, rear))}
            >
              Set active range
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={q.empty}
              onClick={() => setOptions({ queueEmpty: true })}
            >
              Mark queue empty
            </button>
          </div>
          <small>
            {q.active.length} shown · {q.size - q.active.length} hidden outside the range. Hidden
            values are kept in the collapsed editor section. Increasing capacity creates no extra
            cells.
          </small>
        </>
      ) : b.kind === "array" ? (
        choose(
          "Array type",
          b.options.variant === "fixed" ? "fixed" : "standard",
          [
            { value: "standard", label: "Dynamic array" },
            { value: "fixed", label: "Fixed-capacity array" },
          ],
          (v) =>
            setOptions({
              variant: v as "standard" | "fixed",
              ...(v === "fixed" ? { capacity: Math.max(b.values.length, 8) } : {}),
            }),
        )
      ) : b.kind === "stack" ? (
        choose(
          "Stack type",
          b.options.variant === "bounded" ? "bounded" : "standard",
          [
            { value: "standard", label: "Standard stack" },
            { value: "bounded", label: "Bounded stack" },
          ],
          (v) =>
            setOptions({
              variant: v as "standard" | "bounded",
              ...(v === "bounded" ? { capacity: Math.max(b.values.length, 8) } : {}),
            }),
        )
      ) : b.kind === "matrix" ? (
        choose(
          "Matrix type",
          b.options.variant === "square" ? "square" : "standard",
          [
            { value: "standard", label: "Rectangular matrix" },
            { value: "square", label: "Square matrix" },
          ],
          (v) =>
            apply(() => {
              const n = Math.max(b.matrix.length, b.matrix[0]?.length ?? 0);
              return {
                ...b,
                options: { ...b.options, variant: v as "standard" | "square" },
                matrix:
                  v === "square"
                    ? Array.from({ length: n }, (_, r) =>
                        Array.from({ length: n }, (_, c) => b.matrix[r]?.[c] ?? "0"),
                      )
                    : b.matrix,
              };
            }),
        )
      ) : b.kind === "linked-list" ? (
        choose(
          "Linked list type",
          `${b.options.doubly ? "doubly" : "singly"}${b.options.circular ? "-circular" : ""}`,
          [
            { value: "singly", label: "Singly linked" },
            { value: "doubly", label: "Doubly linked" },
            { value: "singly-circular", label: "Circular singly linked" },
            { value: "doubly-circular", label: "Circular doubly linked" },
          ],
          (v) => setOptions({ doubly: v.startsWith("doubly"), circular: v.endsWith("-circular") }),
        )
      ) : b.kind === "tree" ? (
        choose(
          "Tree type",
          b.options.variant === "binary" ? "binary" : "standard",
          [
            { value: "standard", label: "General rooted tree" },
            { value: "binary", label: "Binary tree · at most two children" },
          ],
          (v) => setOptions({ variant: v as "standard" | "binary" }),
        )
      ) : b.kind === "graph" ? (
        choose(
          "Graph type",
          `${b.options.directed ? "directed" : "undirected"}${b.options.weights ? "-weighted" : ""}`,
          [
            { value: "directed", label: "Directed graph" },
            { value: "undirected", label: "Undirected graph" },
            { value: "directed-weighted", label: "Directed weighted graph" },
            { value: "undirected-weighted", label: "Undirected weighted graph" },
          ],
          (v) =>
            setOptions({ directed: v.startsWith("directed"), weights: v.endsWith("-weighted") }),
        )
      ) : b.kind === "hash-table" ? (
        <small>
          Choose the collision strategy in the Data tab: separate chaining, linear probing,
          quadratic probing, or double hashing.
        </small>
      ) : (
        <small>
          Choose Start, Process, Decision, Input / output, End, or Note blocks on the canvas.
        </small>
      )}
      {(b.kind === "queue" ||
        (b.kind === "array" && b.options.variant === "fixed") ||
        (b.kind === "stack" && b.options.variant === "bounded")) && (
        <div className="ds-capacity-row">
          {field(
            "Capacity",
            <input
              className="field"
              type="number"
              min={1}
              max={150}
              value={capacity}
              onChange={(e) => setCapacity(+e.target.value)}
            />,
          )}
          <button
            type="button"
            className="btn-ghost"
            onClick={() =>
              apply(() =>
                b.kind === "queue"
                  ? setQueueType(b, q.type, capacity)
                  : { ...b, options: { ...b.options, capacity } },
              )
            }
          >
            Set capacity
          </button>
        </div>
      )}
      {b.kind === "matrix" && b.options.variant === "square" && (
        <small>
          Rows and columns resize together. Changing to square pads missing cells with zero;
          existing cells stay unchanged.
        </small>
      )}
      {b.kind === "tree" && b.options.variant === "binary" && (
        <small>
          Each parent may have at most two children. Changing type never deletes extra children;
          incompatible drafts are rejected.
        </small>
      )}
      {error && (
        <p className="visual-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
