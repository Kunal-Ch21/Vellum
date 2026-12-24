import { queueState } from "@/lib/queue";
import type { DiagramBlock } from "@/types/structured";
export function DiagramStatus({ block: b }: { block: DiagramBlock }) {
  const empty = "∅",
    first = b.values?.[0] ?? empty,
    last = b.values?.at(-1) ?? empty,
    count = b.values?.length ?? 0;
  let items: { label: string; value: string; tone: string }[] = [],
    hint = "";
  if (b.kind === "queue") {
    const q = queueState(b);
    items = [
      {
        label: "FRONT · dequeue",
        value: q.empty ? empty : `[${q.front}] ${b.values[q.front]}`,
        tone: "front",
      },
      {
        label: "REAR · enqueue",
        value: q.empty ? empty : `[${q.rear}] ${b.values[q.rear]}`,
        tone: "rear",
      },
    ];
    hint =
      q.active.length === 1
        ? "One item: front and rear point to the same cell."
        : `${q.type === "priority" ? "Priority" : q.type === "deque" ? "Deque" : q.type === "circular" ? "Circular FIFO" : "FIFO"} · ${q.active.length} active items. Values outside Front–Rear are hidden, not deleted.`;
  } else if (b.kind === "stack") {
    items = [
      {
        label: "TOP · push / pop",
        value: count ? `[${count - 1}] ${last}` : "−1 · empty",
        tone: "top",
      },
      { label: "BOTTOM", value: count ? `[0] ${first}` : empty, tone: "base" },
    ];
    hint = "LIFO · the last value pushed is the first value popped.";
  } else if (b.kind === "linked-list") {
    items = [
      { label: "HEAD", value: first, tone: "front" },
      { label: "TAIL", value: last, tone: "rear" },
    ];
    hint = !count
      ? "Head and tail are null."
      : b.options.circular
        ? "Circular · tail.next points to head."
        : b.options.doubly
          ? "Doubly linked · head.prev and tail.next are null."
          : "Singly linked · tail.next is null.";
  } else if (b.kind === "tree") {
    items = [
      {
        label: "ROOT",
        value: b.nodes.find((n) => n.parentId === null)?.label ?? empty,
        tone: "front",
      },
    ];
    hint = "Parent links connect the root to its child nodes.";
  } else if (b.kind === "hash-table") {
    items = [
      { label: "BUCKETS", value: String(b.options.buckets), tone: "base" },
      { label: "KEYS", value: String(b.entries.length), tone: "rear" },
    ];
    hint = {
      chaining: "Chaining · collisions share a bucket.",
      linear: "Linear probing · collisions move to the next free slot.",
      quadratic: "Quadratic probing · collisions use squared steps.",
      double: "Double hashing · collisions use a second-hash step.",
    }[b.options.collision ?? "chaining"];
  } else if (b.kind === "graph") {
    hint = `${b.nodes.length} nodes · ${b.edges.length} connections · ${b.options.directed ? "directed arrows" : "undirected edges"}`;
  } else if (b.kind === "array") hint = `${count} cells · zero-based indices`;
  else if (b.kind === "matrix")
    hint = `${b.matrix.length} rows × ${b.matrix[0]?.length ?? 0} columns`;
  if (b.options.pointers === false && ["queue", "stack", "linked-list", "tree"].includes(b.kind))
    return null;
  return (
    <div className="ds-pointer-summary" aria-label="Structure pointers and behavior">
      <div className="ds-pointer-chips">
        {items.map((item) => (
          <div
            className={`ds-pointer-chip ds-pointer-${item.tone}`}
            key={item.label}
            data-tip={`${item.label}: ${item.value}`}
          >
            <strong>{item.label}</strong>
            <span>{item.value}</span>
          </div>
        ))}
      </div>
      {hint && <small>{hint}</small>}
    </div>
  );
}
