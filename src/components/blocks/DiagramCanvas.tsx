import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Plus,
  MousePointer2,
  Cable,
  Undo2,
  Redo2,
  MoreHorizontal,
  Pencil,
  Copy,
  Trash2,
  Unplug,
  LayoutGrid,
  ZoomIn,
  ZoomOut,
  Scan,
  X,
  CornerDownRight,
} from "lucide-react";
import { ContextMenu, type MenuItem } from "@/components/board/ContextMenu";
import { diagramSvg, diagramNodeGeometry } from "@/lib/structured";
import type { DiagramBlock, DiagramNode, FlowShape } from "@/types/structured";
type Point = { x: number; y: number };
type Side = "top" | "right" | "bottom" | "left";
type Link = { id: string; side: Side; end: Point; target: string };
const shapes: FlowShape[] = ["process", "decision", "start", "end", "input", "note"];
const shapeLabel = (s: FlowShape) =>
  s === "input" ? "Input / output" : s[0]!.toUpperCase() + s.slice(1);
export function DiagramCanvas({
  block,
  selected,
  selectedEdge,
  onSelect,
  onChange,
  connect,
  onToggleConnect,
  onConnect,
  onEdge,
  onDeleteNode,
  onDeleteEdge,
  onDuplicate,
  onEdit,
  onAdd,
  onArrange,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: {
  block: DiagramBlock;
  selected: string;
  selectedEdge: string;
  onSelect: (id: string) => void;
  onChange: (b: DiagramBlock) => void;
  connect: boolean;
  onToggleConnect: () => void;
  onConnect: (from: string, to: string) => boolean;
  onEdge: (id: string) => void;
  onDeleteNode: (id: string) => void;
  onDeleteEdge: (id: string) => void;
  onDuplicate: (id: string) => void;
  onEdit: (kind: "node" | "edge", id: string) => void;
  onAdd: (shape: FlowShape, position?: Point, parent?: string) => void;
  onArrange: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}) {
  const wrapper = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 }),
    [moving, setMoving] = useState<DiagramBlock | null>(null),
    [from, setFrom] = useState(""),
    [link, setLink] = useState<Link | null>(null),
    [notice, setNotice] = useState("");
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    heading: string;
    items: MenuItem[];
  } | null>(null);
  const longPress = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearPress = () => {
    if (longPress.current) clearTimeout(longPress.current);
    longPress.current = null;
  };
  const gesture = useRef<{
    id: string;
    kind: "node" | "pan" | "link";
    start: Point;
    client: Point;
    node: DiagramNode | undefined;
    view: typeof view;
    next: DiagramBlock | null;
    pointer: number;
  } | null>(null);
  const current = moving ?? block;
  const cancel = () => {
    clearPress();
    gesture.current = null;
    setMoving(null);
    setLink(null);
    setFrom("");
  };
  useEffect(() => {
    const clear = () => {
      clearPress();
      gesture.current = null;
      setMoving(null);
      setLink(null);
      setFrom("");
      setMenu(null);
    };
    window.addEventListener("blur", clear);
    window.addEventListener("vellum:cancel-drag", clear);
    return () => {
      clearPress();
      window.removeEventListener("blur", clear);
      window.removeEventListener("vellum:cancel-drag", clear);
    };
  }, [block.id, block.kind]);
  useEffect(() => {
    if (!connect) {
      setFrom("");
      setLink(null);
    }
  }, [connect]);
  useEffect(() => {
    if (from && !block.nodes.some((n) => n.id === from)) {
      setFrom("");
      setLink(null);
    }
  }, [block.nodes, from]);
  const svg = useMemo(() => diagramSvg(current, view), [current, view]);
  useLayoutEffect(() => {
    wrapper.current?.querySelectorAll("[data-node-id]").forEach((el) => {
      const id = el.getAttribute("data-node-id");
      el.setAttribute("data-active", String(id === selected));
      el.setAttribute("data-link-source", String(id === (link?.id || from)));
      el.setAttribute("data-link-target", String(id === link?.target));
      el.setAttribute("aria-pressed", String(id === selected));
    });
    wrapper.current?.querySelectorAll("[data-edge-id]").forEach((el) => {
      el.setAttribute("data-active", String(el.getAttribute("data-edge-id") === selectedEdge));
      el.setAttribute("aria-pressed", String(el.getAttribute("data-edge-id") === selectedEdge));
    });
  }, [selected, selectedEdge, link, from, svg]);
  const point = (event: { clientX: number; clientY: number }): Point => {
    const svg = surface.current?.querySelector("svg");
    const matrix = svg?.getScreenCTM?.();
    if (svg && matrix && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      const cursor = svg.createSVGPoint();
      cursor.x = event.clientX;
      cursor.y = event.clientY;
      const position = cursor.matrixTransform(matrix.inverse());
      return { x: position.x, y: position.y };
    }
    const r = svg?.getBoundingClientRect();
    if (
      !r?.width ||
      !r.height ||
      !Number.isFinite(event.clientX) ||
      !Number.isFinite(event.clientY)
    )
      return { x: 0, y: 0 };
    return {
      x: ((event.clientX - r.left) * block.width) / r.width,
      y: ((event.clientY - r.top) * block.height) / r.height,
    };
  };
  const world = (p: Point) => ({ x: (p.x - view.x) / view.zoom, y: (p.y - view.y) / view.zoom });
  const hitNode = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest("[data-node-id]")?.getAttribute("data-node-id") ?? "";
  const portPoint = (id: string, side: Side): Point => {
    const n = current.nodes.find((n) => n.id === id);
    if (!n) return { x: 0, y: 0 };
    const g = diagramNodeGeometry(current, n),
      dx = (current.kind === "algorithm" ? 62 : 31) * g.scale,
      dy = 31 * g.scale;
    return {
      x: g.x + (side === "left" ? -dx : side === "right" ? dx : 0),
      y: g.y + (side === "top" ? -dy : side === "bottom" ? dy : 0),
    };
  };
  const focus = () => wrapper.current?.focus({ preventScroll: true });
  const finishConnect = (a: string, b: string) => {
    if (a === b) {
      setNotice("Choose a different node to connect.");
      return;
    }
    const changed = onConnect(a, b);
    setNotice(
      changed
        ? "Connection updated. Select a line to edit or remove it."
        : "Connection not changed. Check the validation message in Properties.",
    );
    setFrom("");
    setLink(null);
  };
  const removeSelection = () => {
    if (selectedEdge) onDeleteEdge(selectedEdge);
    else if (selected) onDeleteNode(selected);
  };
  const openActions = (
    kind: "node" | "edge" | "canvas",
    id: string,
    x: number,
    y: number,
    position?: Point,
  ) => {
    clearPress();
    gesture.current = null;
    setMoving(null);
    setLink(null);
    setFrom("");
    const n = block.nodes.find((n) => n.id === id);
    if (kind === "node") onSelect(id);
    if (kind === "edge") onEdge(id);
    let items: MenuItem[];
    if (kind === "node")
      items = [
        {
          key: "edit",
          label: "Edit node",
          icon: <Pencil size={16} />,
          onSelect: () => onEdit("node", id),
        },
        {
          key: "connect",
          label: "Connect from this node",
          icon: <Cable size={16} />,
          onSelect: () => {
            if (!connect) onToggleConnect();
            setFrom(id);
            setNotice("Choose a target node, or drag a connection handle.");
            focus();
          },
        },
        {
          key: "duplicate",
          label: "Duplicate node",
          icon: <Copy size={16} />,
          disabled: block.nodes.length >= 100,
          onSelect: () => onDuplicate(id),
        },
        ...(block.kind === "tree"
          ? [
              {
                key: "child",
                label: "Add child",
                icon: <CornerDownRight size={16} />,
                onSelect: () => onAdd("process", undefined, id),
              },
            ]
          : []),
        {
          key: "delete",
          label: block.kind === "tree" ? "Delete node / branch" : "Delete node",
          danger: true,
          icon: <Trash2 size={16} />,
          onSelect: () => onDeleteNode(id),
        },
      ];
    else if (kind === "edge")
      items = [
        ...(block.kind !== "tree"
          ? [
              {
                key: "edit",
                label: "Edit connection",
                icon: <Pencil size={16} />,
                onSelect: () => onEdit("edge", id),
              },
            ]
          : []),
        {
          key: "delete",
          label: block.kind === "tree" ? "Delete branch" : "Delete connection",
          danger: true,
          icon: <Unplug size={16} />,
          onSelect: () => onDeleteEdge(id),
        },
      ];
    else
      items = [
        ...(block.kind === "algorithm"
          ? shapes.map((s) => ({
              key: s,
              label: "Add " + shapeLabel(s),
              icon: <Plus size={16} />,
              disabled: block.nodes.length >= 100,
              onSelect: () => onAdd(s, position),
            }))
          : [
              {
                key: "add",
                label: block.kind === "tree" ? "Add child" : "Add node",
                icon: <Plus size={16} />,
                disabled: block.nodes.length >= 100,
                onSelect: () => onAdd("process", position),
              },
            ]),
        {
          key: "arrange",
          label: "Arrange nodes",
          icon: <LayoutGrid size={16} />,
          onSelect: onArrange,
        },
        {
          key: "fit",
          label: "Fit canvas",
          icon: <Scan size={16} />,
          onSelect: () => setView({ zoom: 1, x: 0, y: 0 }),
        },
      ];
    setMenu({
      x,
      y,
      heading: kind === "node" ? n?.label || "Node" : kind === "edge" ? "Connection" : "Canvas",
      items,
    });
  };
  const down = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    setMenu(null);
    setNotice("");
    focus();
    const target = event.target,
      edge = target.closest("[data-edge-id]")?.getAttribute("data-edge-id") ?? "",
      id = target.closest("[data-node-id]")?.getAttribute("data-node-id") ?? "",
      port = target.closest("[data-port]");
    const start = point(event),
      n = block.nodes.find((n) => n.id === id);
    if (edge) onEdge(edge);
    if (id) {
      onSelect(id);
      if (connect && !port) {
        if (from) finishConnect(from, id);
        else {
          setFrom(id);
          setLink({ id, side: "bottom", end: world(start), target: "" });
        }
        event.preventDefault();
        return;
      }
    }
    if (!id && !edge) {
      onSelect("");
      onEdge("");
    }
    if (!edge) {
      gesture.current = {
        id,
        kind: port ? "link" : n ? "node" : "pan",
        start,
        client: { x: event.clientX, y: event.clientY },
        node: n,
        view,
        next: null,
        pointer: event.pointerId,
      };
      if (port) {
        const side = (port.getAttribute("data-port-side") || "bottom") as Side;
        setFrom("");
        setLink({ id, side, end: world(start), target: "" });
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        cancel();
        return;
      }
    }
    if (event.pointerType === "touch")
      longPress.current = setTimeout(
        () =>
          openActions(
            id ? "node" : edge ? "edge" : "canvas",
            id || edge,
            event.clientX,
            event.clientY,
            world(start),
          ),
        550,
      );
    event.preventDefault();
  };
  const n = block.nodes.find((n) => n.id === selected),
    e = block.edges.find((e) => e.id === selectedEdge);
  const source = link ? portPoint(link.id, link.side) : null;
  const end = link?.target
    ? (() => {
        const n = block.nodes.find((n) => n.id === link.target);
        return n ? diagramNodeGeometry(block, n) : link.end;
      })()
    : link?.end;
  const curve =
    source && end
      ? `M${source.x} ${source.y} C${source.x + (link?.side === "right" ? 70 : link?.side === "left" ? -70 : 0)} ${source.y + (link?.side === "bottom" ? 70 : link?.side === "top" ? -70 : 0)},${end.x} ${end.y - 45},${end.x} ${end.y}`
      : "";
  return (
    <div className="diagram-canvas diagram-workspace">
      <div className="diagram-workspace-toolbar" role="toolbar" aria-label="Diagram tools">
        <button
          type="button"
          className="ds-tool-add"
          aria-haspopup="menu"
          onClick={(event) => {
            const r = event.currentTarget.getBoundingClientRect();
            openActions("canvas", "", r.left, r.bottom + 6);
          }}
        >
          <Plus size={16} /> Add <span aria-hidden>⌄</span>
        </button>
        <div className="ds-tool-modes">
          <button
            type="button"
            aria-label="Select and move nodes"
            aria-pressed={!connect}
            onClick={() => {
              cancel();
              if (connect) onToggleConnect();
            }}
          >
            <MousePointer2 size={16} />
            <span>Move</span>
          </button>
          <button
            type="button"
            aria-label={connect ? "Exit connect mode" : "Connect nodes"}
            aria-pressed={connect}
            onClick={() => {
              cancel();
              onToggleConnect();
            }}
          >
            <Cable size={16} />
            <span>Connect</span>
          </button>
        </div>
        <div className="ds-tool-history">
          <button
            type="button"
            aria-label="Undo diagram change"
            disabled={!canUndo}
            onClick={() => {
              cancel();
              onUndo();
            }}
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            aria-label="Redo diagram change"
            disabled={!canRedo}
            onClick={() => {
              cancel();
              onRedo();
            }}
          >
            <Redo2 size={16} />
          </button>
        </div>
      </div>
      <div className="ds-selection-bar" aria-label="Diagram selection">
        <span>
          <i className={connect ? "is-connecting" : ""} />
          {selectedEdge
            ? "Connection selected"
            : n
              ? n.label || "Untitled node"
              : connect
                ? "Choose a source node"
                : "Select a node or line"}
        </span>
        <div>
          {(selected || selectedEdge) && (
            <>
              <button
                type="button"
                title="Edit selection"
                aria-label="Edit selection"
                onClick={() => onEdit(selectedEdge ? "edge" : "node", selectedEdge || selected)}
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                title="Delete selection"
                className="ds-danger"
                aria-label="Delete selection"
                onClick={removeSelection}
              >
                <Trash2 size={15} />
              </button>
              <button
                type="button"
                aria-label="Selection actions"
                aria-haspopup="menu"
                onClick={(event) => {
                  const r = event.currentTarget.getBoundingClientRect();
                  openActions(
                    selectedEdge ? "edge" : "node",
                    selectedEdge || selected,
                    r.left,
                    r.bottom + 4,
                  );
                }}
              >
                <MoreHorizontal size={18} />
              </button>
            </>
          )}
        </div>
      </div>
      <div
        ref={wrapper}
        className="bounded-canvas ds-canvas-interactive"
        tabIndex={0}
        role="group"
        aria-label="Interactive diagram canvas"
        data-connect-mode={connect}
        data-linking={!!link}
        data-dragging={!!moving}
        data-selected-node={selected}
        onDoubleClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const el = event.target instanceof Element ? event.target : null;
          const id = el?.closest("[data-node-id]")?.getAttribute("data-node-id");
          const edge = el?.closest("[data-edge-id]")?.getAttribute("data-edge-id");
          if (id || edge) onEdit(id ? "node" : "edge", id || edge!);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const target = event.target instanceof Element ? event.target : null,
            id = target?.closest("[data-node-id]")?.getAttribute("data-node-id") ?? "",
            edge = target?.closest("[data-edge-id]")?.getAttribute("data-edge-id") ?? "";
          openActions(
            id ? "node" : edge ? "edge" : "canvas",
            id || edge,
            event.clientX,
            event.clientY,
            world(point(event)),
          );
        }}
        onPointerDown={down}
        onPointerMove={(event) => {
          const g = gesture.current,
            p = point(event);
          if (g && Math.hypot(event.clientX - g.client.x, event.clientY - g.client.y) > 8)
            clearPress();
          if (g?.kind === "link" || (!g && from)) {
            const target = hitNode(event.clientX, event.clientY);
            setLink((old) => ({
              id: g?.id || from,
              side: old?.side ?? "bottom",
              end: world(p),
              target: target !== (g?.id || from) ? target : "",
            }));
            return;
          }
          if (!g) return;
          if (g.kind === "pan")
            setView({
              ...g.view,
              x: Math.max(-block.width, Math.min(block.width, g.view.x + p.x - g.start.x)),
              y: Math.max(-block.height, Math.min(block.height, g.view.y + p.y - g.start.y)),
            });
          if (g.kind === "node" && g.node) {
            const moved = {
              ...g.node,
              x: g.node.x + (p.x - g.start.x) / g.view.zoom,
              y: g.node.y + (p.y - g.start.y) / g.view.zoom,
            };
            const geometry = diagramNodeGeometry(block, moved);
            g.next = {
              ...block,
              nodes: block.nodes.map((n) =>
                n.id === moved.id ? { ...moved, x: geometry.x, y: geometry.y } : n,
              ),
            };
            setMoving(g.next);
          }
        }}
        onPointerUp={(event) => {
          clearPress();
          const g = gesture.current;
          gesture.current = null;
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
            /* Already released. */
          }
          if (!g) return;
          if (g.kind === "link") {
            const hit = hitNode(event.clientX, event.clientY);
            if (hit && hit !== g.id) finishConnect(g.id, hit);
            else setNotice("Connection cancelled. Drop the line on another node.");
            setLink(null);
          } else if (g.next) onChange(g.next);
          setMoving(null);
        }}
        onPointerCancel={cancel}
        onKeyDown={(event) => {
          const target = event.target instanceof Element ? event.target : null;
          if (target?.closest("input,textarea,[contenteditable=true]")) return;
          const id = target?.closest("[data-node-id]")?.getAttribute("data-node-id") ?? "",
            edge = target?.closest("[data-edge-id]")?.getAttribute("data-edge-id") ?? "";
          if (event.key === "Escape" && (from || link || gesture.current)) {
            event.preventDefault();
            event.stopPropagation();
            cancel();
            setNotice("Connection cancelled.");
            return;
          }
          if ((event.ctrlKey || event.metaKey) && ["z", "y"].includes(event.key.toLowerCase())) {
            event.preventDefault();
            event.stopPropagation();
            cancel();
            if (event.key.toLowerCase() === "y" || event.shiftKey) onRedo();
            else onUndo();
            return;
          }
          if (event.key === "Delete" || event.key === "Backspace") {
            event.preventDefault();
            event.stopPropagation();
            if (edge) onDeleteEdge(edge);
            else if (id) onDeleteNode(id);
            else removeSelection();
          }
          if (event.key === "F2" && (id || edge || selected || selectedEdge)) {
            event.preventDefault();
            onEdit(edge || selectedEdge ? "edge" : "node", edge || id || selectedEdge || selected);
          }
          if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
            event.preventDefault();
            const r =
              target?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
            openActions(
              edge || selectedEdge ? "edge" : id || selected ? "node" : "canvas",
              edge || id || selectedEdge || selected,
              r.left + 20,
              r.top + 20,
            );
          }
          if (["Enter", " "].includes(event.key) && (id || edge)) {
            event.preventDefault();
            if (edge) onEdge(edge);
            else {
              onSelect(id);
              if (connect) {
                if (from) finishConnect(from, id);
                else {
                  setFrom(id);
                  setLink({ id, side: "bottom", end: portPoint(id, "bottom"), target: "" });
                }
              }
            }
          }
        }}
      >
        <div ref={surface} className="ds-canvas-svg" dangerouslySetInnerHTML={{ __html: svg }} />
        {link && (
          <svg
            className="ds-connection-preview"
            viewBox={`0 0 ${block.width} ${block.height}`}
            aria-hidden
            data-connection-preview
          >
            <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
              <path d={curve} className={link.target ? "is-ready" : ""} />
              {end && <circle cx={end.x} cy={end.y} r="6" />}
            </g>
          </svg>
        )}
        {!block.nodes.length && (
          <div className="ds-empty-canvas">
            <MousePointer2 size={28} />
            <strong>Build your diagram</strong>
            <span>Use Add to place your first node.</span>
            <button
              type="button"
              className="btn-primary"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onAdd("process")}
            >
              Add first node
            </button>
          </div>
        )}
      </div>
      <div className="ds-canvas-bottom">
        <span>
          {block.nodes.length} nodes ·{" "}
          {block.kind === "tree"
            ? block.nodes.filter((n) => n.parentId).length
            : block.edges.length}{" "}
          connections
        </span>
        <div>
          <button
            type="button"
            aria-label="Zoom diagram out"
            disabled={view.zoom <= 0.5}
            onClick={() => setView((v) => ({ ...v, zoom: Math.max(0.5, v.zoom - 0.1) }))}
          >
            <ZoomOut size={16} />
          </button>
          <button
            type="button"
            aria-label="Fit diagram canvas"
            onClick={() => setView({ zoom: 1, x: 0, y: 0 })}
          >
            <Scan size={15} />
            {Math.round(view.zoom * 100)}%
          </button>
          <button
            type="button"
            aria-label="Zoom diagram in"
            disabled={view.zoom >= 2}
            onClick={() => setView((v) => ({ ...v, zoom: Math.min(2, v.zoom + 0.1) }))}
          >
            <ZoomIn size={16} />
          </button>
        </div>
      </div>
      <div className={`ds-canvas-guidance ${link ? "is-active" : ""}`} role="status">
        {from || link ? (
          <>
            <Cable size={16} />
            <span>
              {link?.target
                ? "Release to connect."
                : "Choose a target node. Drag a handle to draw a connection."}
            </span>
            <button type="button" aria-label="Cancel connection" onClick={cancel}>
              <X size={16} />
            </button>
          </>
        ) : (
          <>
            <MousePointer2 size={16} />
            <span>
              {notice ||
                (connect
                  ? "Tap two nodes to connect. Escape cancels."
                  : "Drag nodes to move. Drag a handle to connect. Right-click or hold for actions.")}
            </span>
          </>
        )}
      </div>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          heading={menu.heading}
          items={menu.items}
          onClose={() => {
            setMenu(null);
            focus();
          }}
        />
      )}
    </div>
  );
}
