import type { DiagramBlock } from "@/types/structured";
export type QueueType = "linear" | "circular" | "deque" | "priority";
export function queueState(b: DiagramBlock) {
  const size = b.values.length,
    type = b.options.queueType ?? "linear",
    wrap = type === "circular" || type === "deque";
  const front = b.options.queueFront ?? 0,
    rear = b.options.queueRear ?? size - 1;
  const empty = !size || (b.options.queueEmpty ?? false);
  const active: number[] = [];
  if (!empty && front >= 0 && rear >= 0 && front < size && rear < size && (wrap || front <= rear)) {
    for (let i = front, steps = 0; steps < size; steps++, i = (i + 1) % size) {
      active.push(i);
      if (i === rear) break;
    }
  }
  return {
    size,
    type,
    wrap,
    front,
    rear,
    empty: !active.length,
    active,
    capacity: b.options.capacity ?? 150,
  };
}
export function priorityOrder(b: DiagramBlock): DiagramBlock {
  if ((b.options.queueType ?? "linear") !== "priority") return b;
  const q = queueState(b),
    priorities = b.options.queuePriorities ?? [],
    values = [...b.values],
    nextPriority = [...priorities],
    items = { ...b.appearance?.items };
  const sorted = q.active
    .map((i, position) => ({
      value: b.values[i]!,
      priority: priorities[i] ?? 0,
      style: b.appearance?.items["value:" + i],
      position,
    }))
    .sort(
      (a, c) =>
        (b.options.priorityOrder === "max" ? c.priority - a.priority : a.priority - c.priority) ||
        a.position - c.position,
    );
  q.active.forEach((index, i) => {
    const entry = sorted[i]!;
    values[index] = entry.value;
    nextPriority[index] = entry.priority;
    delete items["value:" + index];
    if (entry.style) items["value:" + index] = { ...entry.style };
  });
  return {
    ...b,
    values,
    options: { ...b.options, queuePriorities: nextPriority },
    ...(b.appearance ? { appearance: { ...b.appearance, items } } : {}),
  };
}
export function chooseQueueRange(
  b: DiagramBlock,
  front: number,
  rear: number,
  empty = false,
): DiagramBlock {
  const wrap = ["circular", "deque"].includes(b.options.queueType ?? "linear");
  if (
    !Number.isInteger(front) ||
    !Number.isInteger(rear) ||
    front < 0 ||
    rear < 0 ||
    front >= b.values.length ||
    rear >= b.values.length
  )
    throw Error("Choose existing queue cells.");
  if (!wrap && front > rear)
    throw Error(
      "Front cannot pass Rear in a linear or priority queue. Choose a circular queue or deque for wrapping.",
    );
  return priorityOrder({
    ...b,
    options: { ...b.options, queueFront: front, queueRear: rear, queueEmpty: empty },
  });
}
export function setQueueType(
  b: DiagramBlock,
  type: QueueType,
  capacity = b.options.capacity ?? 150,
) {
  const q = queueState(b),
    wrap = type === "circular" || type === "deque";
  if (!Number.isInteger(capacity) || capacity < Math.max(1, b.values.length) || capacity > 150)
    throw Error("Capacity must keep every stored cell and be at most 150.");
  // Wrapped active items must be packed before moving to a non-wrapping representation.
  let next = b;
  if (!wrap && q.active.length && q.front > q.rear) {
    const indices = [
        ...q.active,
        ...b.values.map((_, i) => i).filter((i) => !q.active.includes(i)),
      ],
      items = { ...b.appearance?.items };
    Object.keys(items)
      .filter((k) => k.startsWith("value:"))
      .forEach((k) => delete items[k]);
    indices.forEach((old, i) => {
      const st = b.appearance?.items["value:" + old];
      if (st) items["value:" + i] = { ...st };
    });
    next = {
      ...b,
      values: indices.map((i) => b.values[i]!),
      options: {
        ...b.options,
        queuePriorities: indices.map((i) => b.options.queuePriorities?.[i] ?? 0),
        queueFront: 0,
        queueRear: q.active.length - 1,
      },
      ...(b.appearance ? { appearance: { ...b.appearance, items } } : {}),
    };
  }
  const range = queueState(next),
    values = [...next.values];
  return priorityOrder({
    ...next,
    values,
    options: {
      ...next.options,
      queueType: type,
      capacity,
      queueFront: range.empty ? 0 : range.front,
      queueRear: range.empty ? Math.max(0, range.rear) : range.rear,
      queueEmpty: range.empty,
    },
  });
}
export type QueueResult = {
  block: DiagramBlock;
  message: string;
  overwrite?: { index: number; value: string };
};
export function queueOperation(
  b: DiagramBlock,
  operation: "enqueue" | "dequeue" | "enqueue-front" | "dequeue-rear",
  value = "",
  priority = 0,
): QueueResult {
  const q = queueState(b),
    frontOp = operation === "enqueue-front",
    rearOp = operation === "dequeue-rear";
  if ((frontOp || rearOp) && q.type !== "deque")
    throw Error("Operations at both ends require a deque.");
  const values = [...b.values],
    priorities = [...(b.options.queuePriorities ?? [])];
  let front = q.front,
    rear = q.rear,
    empty = q.empty;
  if (operation === "dequeue" || rearOp) {
    if (q.empty) throw Error("The queue is empty.");
    const removed = rearOp ? q.rear : q.front;
    empty = q.active.length === 1;
    if (!empty) {
      if (rearOp) rear = (rear - 1 + q.size) % q.size;
      else front = (front + 1) % q.size;
    }
    return {
      block: {
        ...b,
        options: { ...b.options, queueFront: front, queueRear: rear, queueEmpty: empty },
      },
      message: `Removed ${values[removed]} from ${rearOp ? "Rear" : "Front"} [${removed}]. The value is hidden outside the active range; it has not been deleted.`,
    };
  }
  if (!value.trim()) throw Error("Enter a value first.");
  // Capacity is a limit, not a preallocation. Grow a full circular buffer by one
  // real item, packing its logical order only when its existing indices wrap.
  if (q.wrap && q.size > 0 && q.active.length === q.size && q.size < q.capacity) {
    const values = q.active.map((i) => b.values[i]!),
      priorities = q.active.map((i) => b.options.queuePriorities?.[i] ?? 0),
      items = { ...b.appearance?.items };
    Object.keys(items)
      .filter((k) => k.startsWith("value:"))
      .forEach((k) => delete items[k]);
    q.active.forEach((old, i) => {
      const style = b.appearance?.items["value:" + old];
      if (style) items["value:" + (frontOp ? i + 1 : i)] = { ...style };
    });
    if (frontOp) {
      values.unshift(value);
      priorities.unshift(priority);
    } else {
      values.push(value);
      priorities.push(priority);
    }
    return {
      block: priorityOrder({
        ...b,
        values,
        options: {
          ...b.options,
          queueFront: 0,
          queueRear: values.length - 1,
          queueEmpty: false,
          queuePriorities: priorities,
        },
        ...(b.appearance ? { appearance: { ...b.appearance, items } } : {}),
      }),
      message: `Enqueued ${value} at ${frontOp ? "Front" : "Rear"}. Added one real cell; no blank cells were allocated.`,
    };
  }
  let index: number;
  if (q.empty) index = q.size ? (q.wrap ? (q.rear + 1) % q.size : 0) : 0;
  else if (frontOp) index = (q.front - 1 + q.size) % q.size;
  else index = q.wrap ? (q.rear + 1) % q.size : q.rear + 1;
  if (q.active.includes(index))
    throw Error("The active queue is full. Dequeue an item or increase capacity.");
  if (index >= q.capacity || index >= 150)
    throw Error(
      q.wrap
        ? "Capacity reached."
        : "Rear has reached capacity. Increase capacity or use a circular queue to reuse inactive cells.",
    );
  const overwrite =
    index < values.length && !!values[index] ? { index, value: values[index]! } : undefined;
  values[index] = value;
  priorities[index] = priority;
  if (q.empty) {
    front = index;
    rear = index;
  } else if (frontOp) front = index;
  else rear = index;
  const next = priorityOrder({
    ...b,
    values,
    options: {
      ...b.options,
      queueFront: front,
      queueRear: rear,
      queueEmpty: false,
      queuePriorities: priorities,
    },
  });
  return {
    block: next,
    message: `Enqueued ${value} at ${frontOp ? "Front" : "Rear"} [${index}].`,
    ...(overwrite ? { overwrite } : {}),
  };
}
export function removeQueueCell(b: DiagramBlock, index: number): DiagramBlock {
  const q = queueState(b),
    remaining = q.active.filter((i) => i !== index),
    values = b.values.filter((_, i) => i !== index),
    priorities = (b.options.queuePriorities ?? []).filter((_, i) => i !== index),
    map = (i: number) => (i > index ? i - 1 : i),
    items = { ...b.appearance?.items };
  Object.keys(items)
    .filter((k) => k.startsWith("value:"))
    .forEach((k) => delete items[k]);
  b.values.forEach((_, i) => {
    const st = b.appearance?.items["value:" + i];
    if (i !== index && st) items["value:" + map(i)] = { ...st };
  });
  return {
    ...b,
    values,
    options: {
      ...b.options,
      queuePriorities: priorities,
      queueFront: remaining.length ? map(remaining[0]!) : 0,
      queueRear: remaining.length ? map(remaining.at(-1)!) : Math.max(0, values.length - 1),
      queueEmpty: !remaining.length,
    },
    ...(b.appearance ? { appearance: { ...b.appearance, items } } : {}),
  };
}

/** Explicit cleanup for legacy queue versions that preallocated empty cells. */
export function compactQueueStorage(b: DiagramBlock): DiagramBlock {
  const q = queueState(b),
    indices = b.values.map((_, i) => i).filter((i) => q.active.includes(i) || b.values[i] !== ""),
    mapping = new Map(indices.map((old, i) => [old, i])),
    items = { ...b.appearance?.items };
  Object.keys(items)
    .filter((k) => k.startsWith("value:"))
    .forEach((k) => delete items[k]);
  indices.forEach((old, i) => {
    const st = b.appearance?.items["value:" + old];
    if (st) items["value:" + i] = { ...st };
  });
  return {
    ...b,
    values: indices.map((i) => b.values[i]!),
    options: {
      ...b.options,
      queuePriorities: indices.map((i) => b.options.queuePriorities?.[i] ?? 0),
      queueFront: mapping.get(q.front) ?? 0,
      queueRear: mapping.get(q.rear) ?? Math.max(0, indices.length - 1),
      queueEmpty: q.empty,
    },
    ...(b.appearance ? { appearance: { ...b.appearance, items } } : {}),
  };
}
