import type {
  DiagramBlock,
  DiagramNode,
  StructureKind,
  DiagramAppearance,
} from "@/types/structured";
import { parseDiagram, defaultAppearance, STRUCTURE_NAMES, freshId } from "./structured";
type Kind = StructureKind | "algorithm";
const sequential = (kind: Kind) => ["array", "stack", "queue", "linked-list"].includes(kind);
const network = (kind: Kind) => ["tree", "graph", "algorithm"].includes(kind);
export type Conversion =
  | { compatible: true; block: DiagramBlock; message: string }
  | { compatible: false; message: string };
/** A conversion is offered only when all visible values, links and item styles can be represented. */
export function transformStructure(source: DiagramBlock, target: Kind): Conversion {
  try {
    const b = parseDiagram(source, source.id, { allowUnplaced: true });
    if (b.kind === target)
      return { compatible: true, block: b, message: "Already using this type." };
    const oldDefault = defaultAppearance(b.kind),
      newDefault = defaultAppearance(target);
    const a = b.appearance ?? oldDefault;
    const appearance: DiagramAppearance = {
      ...a,
      items: {},
      ...(a.fill === oldDefault.fill && a.stroke === oldDefault.stroke && a.text === oldDefault.text
        ? { fill: newDefault.fill, stroke: newDefault.stroke, text: newDefault.text }
        : {}),
    };
    const next = {
      ...b,
      type: target === "algorithm" ? "algorithm" : "structure",
      kind: target,
      title:
        b.title === (b.kind === "algorithm" ? "Algorithm" : STRUCTURE_NAMES[b.kind])
          ? target === "algorithm"
            ? "Algorithm"
            : STRUCTURE_NAMES[target]
          : b.title,
      appearance,
      options: {
        ...b.options,
        variant: "standard",
        capacity: 150,
        queueType: "linear",
        queueFront: 0,
        queueRear: -1,
        queueEmpty: true,
        queuePriorities: [],
        directed: b.options.directed,
      },
      values: [],
      matrix: [],
      entries: [],
      nodes: [],
      edges: [],
    } as DiagramBlock;
    let values: string[] = [],
      keys: string[] = [];
    let message = "Data preserved. Review the preview, then Apply changes.";
    const sourceEdges =
      b.kind === "tree"
        ? b.nodes
            .filter((n) => n.parentId)
            .map((n) => ({ id: "parent-" + n.id, from: n.parentId!, to: n.id, label: "" }))
        : b.edges;
    if (b.kind === "hash-table" && target === "matrix") {
      if (b.entries.length > 20)
        throw Error(
          "A key/value matrix can hold at most 20 pairs. Keep the hash table or use a larger structure.",
        );
      next.matrix = b.entries.map((e) => [e.key, e.value]);
      b.entries.forEach((e, r) => {
        if (a.items[e.id]) {
          appearance.items[`cell:${r}:0`] = { ...a.items[e.id] };
          appearance.items[`cell:${r}:1`] = { ...a.items[e.id] };
        }
      });
      return {
        compatible: true,
        block: parseDiagram(next, b.id),
        message: "Keys and values preserved in two matrix columns.",
      };
    }
    if (
      b.kind === "matrix" &&
      target === "hash-table" &&
      b.matrix.every((row) => row.length === 2) &&
      new Set(b.matrix.map((row) => row[0])).size === b.matrix.length
    ) {
      next.entries = b.matrix.map((row) => ({ id: freshId(), key: row[0]!, value: row[1]! }));
      next.options.collision = "chaining";
      next.entries.forEach((entry, r) => {
        const st = a.items[`cell:${r}:1`] ?? a.items[`cell:${r}:0`];
        if (st) appearance.items[entry.id] = { ...st };
      });
      return {
        compatible: true,
        block: parseDiagram(next, b.id),
        message: "Unique first-column keys and second-column values preserved as hash entries.",
      };
    }
    if (network(b.kind) && network(target)) {
      next.nodes = b.nodes.map((n) => ({ ...n }));
      next.edges = sourceEdges.map((e) => ({ ...e }));
      appearance.items = { ...a.items };
      if (target === "tree") {
        if (sourceEdges.some((e) => e.label.trim()))
          throw Error(
            "Tree parent links cannot represent labelled or weighted connections. Keep the graph, or explicitly replace the draft.",
          );
        if (b.nodes.length && sourceEdges.length !== b.nodes.length - 1)
          throw Error(
            "A tree needs exactly one connected, acyclic parent hierarchy. This graph has extra or missing connections.",
          );
        const parents = new Map<string, string>();
        if (b.options.directed || b.kind === "tree") {
          for (const e of sourceEdges) {
            if (e.from === e.to || parents.has(e.to))
              throw Error("A tree cannot contain cycles or multiple parents.");
            parents.set(e.to, e.from);
          }
        } else if (b.nodes.length) {
          const visited = new Set([b.nodes[0]!.id]),
            todo = [b.nodes[0]!.id];
          while (todo.length) {
            const id = todo.shift()!;
            for (const e of sourceEdges) {
              const other = e.from === id ? e.to : e.to === id ? e.from : null;
              if (other && !visited.has(other)) {
                visited.add(other);
                parents.set(other, id);
                todo.push(other);
              }
            }
          }
          if (visited.size !== b.nodes.length)
            throw Error("The graph must be connected to become a tree.");
        }
        next.nodes = next.nodes.map((n) => ({ ...n, parentId: parents.get(n.id) ?? null }));
        next.edges = [];
      } else next.nodes = next.nodes.map((n) => ({ ...n, parentId: null }));
      if (b.kind === "tree") next.options.directed = true;
    } else {
      if (sequential(b.kind)) {
        values = [...b.values];
        keys = values.map((_, i) => "value:" + i);
      } else if (b.kind === "matrix") {
        values = b.matrix.flat();
        keys = b.matrix.flatMap((row, r) => row.map((_, c) => `cell:${r}:${c}`));
      } else if (b.kind === "hash-table") {
        if (target !== "hash-table")
          throw Error(
            "Key/value pairs cannot be converted to plain values without losing keys. The original draft is unchanged.",
          );
      } else if (network(b.kind)) {
        // Only a simple path has an unambiguous lossless sequential representation.
        if (
          sourceEdges.some((e) => e.label.trim()) ||
          sourceEdges.length !== Math.max(0, b.nodes.length - 1)
        )
          throw Error(
            "Only an unlabelled simple path can become a sequence without losing connections.",
          );
        const adjacent = new Map(b.nodes.map((n) => [n.id, [] as string[]]));
        for (const e of sourceEdges) {
          if (e.from === e.to) throw Error("Self loops cannot become a sequence.");
          adjacent.get(e.from)!.push(e.to);
          adjacent.get(e.to)!.push(e.from);
        }
        if ([...adjacent.values()].some((ns) => ns.length > 2))
          throw Error("A branching graph cannot become a sequence without losing connections.");
        const start =
          b.options.directed || b.kind === "tree"
            ? b.nodes.find((n) => !sourceEdges.some((e) => e.to === n.id))
            : b.nodes.find((n) => (adjacent.get(n.id)?.length ?? 0) <= 1);
        const ordered: DiagramNode[] = [],
          seen = new Set<string>();
        let id = start?.id;
        while (id && !seen.has(id)) {
          seen.add(id);
          ordered.push(b.nodes.find((n) => n.id === id)!);
          id =
            b.options.directed || b.kind === "tree"
              ? sourceEdges.find((e) => e.from === id && !seen.has(e.to))?.to
              : adjacent.get(id)?.find((x) => !seen.has(x));
        }
        if (ordered.length !== b.nodes.length)
          throw Error("The graph is not a single directed path.");
        values = ordered.map((n) => n.label);
        keys = ordered.map((n) => n.id);
      }
      if (sequential(target)) {
        if (values.length > 150) throw Error("This sequence is larger than the 150-cell limit.");
        next.values = values;
        values.forEach((_, i) => {
          if (a.items[keys[i]!]) appearance.items["value:" + i] = { ...a.items[keys[i]!] };
        });
        if (target === "queue") {
          next.options.queueFront = 0;
          next.options.queueRear = values.length - 1;
          next.options.queueEmpty = !values.length;
        }
      } else if (target === "matrix") {
        if (values.length > 400) throw Error("The matrix limit is 20 × 20.");
        const cols = Math.min(20, values.length || 1),
          rows = Math.max(1, Math.ceil(values.length / cols));
        next.matrix = Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => values[r * cols + c] ?? ""),
        );
        values.forEach((_, i) => {
          if (a.items[keys[i]!])
            appearance.items[`cell:${Math.floor(i / cols)}:${i % cols}`] = { ...a.items[keys[i]!] };
        });
        if (rows * cols > values.length)
          message = "Values preserved in row-major order. Extra matrix cells are empty.";
      } else if (network(target)) {
        if (values.length > 100)
          throw Error("This data has more than the 100 nodes a graph/tree can hold.");
        next.nodes = values
          .map((label, i) => ({
            id: freshId(),
            label,
            x: 80 + (i % 4) * 150,
            y: 55 + Math.floor(i / 4) * 70,
            parentId: null,
            shape: "process" as const,
          }))
          .map((n) => ({ ...n, x: Math.min(b.width - 65, n.x), y: Math.min(b.height - 35, n.y) }));
        next.nodes.forEach((n, i) => {
          if (a.items[keys[i]!]) appearance.items[n.id] = { ...a.items[keys[i]!] };
          if (i > 0) {
            if (target === "tree") n.parentId = next.nodes[i - 1]!.id;
            else
              next.edges.push({ id: freshId(), from: next.nodes[i - 1]!.id, to: n.id, label: "" });
          }
        });
        next.options.directed = true;
        message = "Values and item styles preserved as a connected path of nodes.";
      } else if (target === "hash-table") {
        if (values.length > 150) throw Error("The hash table limit is 150 entries.");
        next.entries = values.map((value, i) => ({ id: freshId(), key: String(i), value }));
        next.options.collision = "chaining";
        next.entries.forEach((e, i) => {
          if (a.items[keys[i]!]) appearance.items[e.id] = { ...a.items[keys[i]!] };
        });
        message = "Values preserved with zero-based index keys.";
      }
    }
    return { compatible: true, block: parseDiagram(next, b.id), message };
  } catch (error) {
    return {
      compatible: false,
      message: error instanceof Error ? error.message : "These types cannot be converted safely.",
    };
  }
}
