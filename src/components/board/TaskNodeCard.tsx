/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { hasNativeUI, isDesktopApp } from "@/lib/native-ui";
import { isAndroidApp } from "@/lib/android-storage";
import { LockedFeature } from "./LockedFeature";
import { isDemo } from "@/lib/demo-board";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Handle, Position, useStore } from "@xyflow/react";
import {
  CalendarDays,
  ChevronDown,
  MoreHorizontal,
  GripVertical,
  Pencil,
  Tag as TagIcon,
  Trash2,
} from "lucide-react";
import type { Node, NodeProps } from "@xyflow/react";
import type { Tag, Task } from "@/types/board";
import {
  canvasCardSize,
  NODE_WIDTH_DEFAULT,
  NODE_WIDTH_MAX,
  NODE_WIDTH_MIN,
  NODE_HEIGHT_DEFAULT,
  NODE_HEIGHT_MAX,
  NODE_HEIGHT_MIN,
  getContrastColor,
  dueBadgeClass,
  priorityBadgeClass,
  stripMarkdown,
} from "@/lib/board-helpers";
import { blocksToText } from "@/lib/blocks";

export interface TaskNodeCallbacks {
  /** Open the full-screen task view. */
  onOpen: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
  onMenu: (task: Task, x: number, y: number) => void;
  onTagMenu: (task: Task, tag: Tag, x: number, y: number) => void;
  onStatusMenu: (task: Task, x: number, y: number) => void;
  /** Live dimension updates while the grip is dragged (local canvas state only). */
  setNodeSize: (taskId: string, size: { width: number; height: number }) => void;
  /** Persist the final dimensions once the grip is released. */
  commitNodeSize: (taskId: string, size: { width: number; height: number }) => void;
}

export interface TaskNodeData extends Record<string, unknown> {
  task: Task;
  folderLabel?: string;
  statusColors: Record<Task["status"], string>;
  callbacks: TaskNodeCallbacks;
}

export type TaskFlowNode = Node<TaskNodeData, "taskNode">;

const HANDLES: { id: string; position: Position }[] = [
  { id: "top", position: Position.Top },
  { id: "right", position: Position.Right },
  { id: "bottom", position: Position.Bottom },
  { id: "left", position: Position.Left },
];

const TaskNodeCardBase = ({ data, selected, height }: NodeProps<TaskFlowNode>) => {
  const demo = isDemo();
  const { task, statusColors, callbacks } = data;
  const zoom = useStore((s) => s.transform[2]);
  const lastTap = useRef(0);
  const lastTouchAt = useRef(0);
  const cardTouch = useRef<{ x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);
  const titleClickTimer = useRef<number | null>(null);
  const stopResize = useRef<(() => void) | null>(null);
  const [clamped, setClamped] = useState(false);
  const [previewLines, setPreviewLines] = useState(2);
  const previewBox = useRef<HTMLDivElement>(null),
    previewText = useRef<HTMLParagraphElement>(null);
  const preview = useMemo(() => stripMarkdown(blocksToText(task.blocks ?? [])), [task.blocks]);

  useEffect(
    () => () => {
      if (titleClickTimer.current !== null) window.clearTimeout(titleClickTimer.current);
      stopResize.current?.();
    },
    [],
  );

  useLayoutEffect(() => {
    const box = previewBox.current,
      p = previewText.current;
    if (!box || !p) return;
    const measure = () => {
      const line = parseFloat(getComputedStyle(p).lineHeight) || 18;
      const count = Math.max(2, Math.floor((box.clientHeight - 24) / line));
      setPreviewLines(count);
      setClamped(p.scrollHeight > count * line + 2);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    measure();
    return () => observer.disconnect();
  }, [preview]);

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const initial = canvasCardSize(
      e.currentTarget.parentElement?.offsetWidth,
      e.currentTarget.parentElement?.offsetHeight,
      isAndroidApp(),
    );
    const initialWidth = initial.width,
      initialHeight = initial.height;
    let size = { width: initialWidth, height: initialHeight };
    const native = hasNativeUI(),
      grip = e.currentTarget,
      pointerId = e.pointerId;
    const move = (ev: PointerEvent) => {
      if (native && ev.pointerId !== pointerId) return;
      size = {
        width: Math.min(
          NODE_WIDTH_MAX,
          Math.max(NODE_WIDTH_MIN, Math.round(initialWidth + (ev.clientX - startX) / zoom)),
        ),
        height: Math.min(
          NODE_HEIGHT_MAX,
          Math.max(NODE_HEIGHT_MIN, Math.round(initialHeight + (ev.clientY - startY) / zoom)),
        ),
      };
      size = canvasCardSize(size.width, size.height, isAndroidApp());
      callbacks.setNodeSize(task.id, size);
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("vellum:cancel-drag", cancel);
      document.removeEventListener("visibilitychange", hidden);
      grip.removeEventListener("lostpointercapture", cancel);
      if (native && grip.hasPointerCapture(pointerId)) grip.releasePointerCapture(pointerId);
    };
    const cancel = () => {
      stopResize.current = null;
      cleanup();
      callbacks.setNodeSize(task.id, { width: initialWidth, height: initialHeight });
    };
    const hidden = () => {
      if (document.hidden) cancel();
    };
    const up = (ev: PointerEvent) => {
      if (native && ev.pointerId !== pointerId) return;
      if (native && ev.type === "pointercancel") {
        cancel();
        return;
      }
      cleanup();
      stopResize.current = null;
      callbacks.commitNodeSize(task.id, size);
    };
    stopResize.current?.();
    stopResize.current = cleanup;
    if (native) {
      try {
        grip.setPointerCapture(pointerId);
      } catch {
        /* Window listeners still handle the release. */
      }
      grip.addEventListener("lostpointercapture", cancel);
      window.addEventListener("blur", cancel);
      window.addEventListener("vellum:cancel-drag", cancel);
      document.addEventListener("visibilitychange", hidden);
    }
    window.addEventListener("pointercancel", up);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div
      className={`canvas-node group ${(height ?? canvasCardSize(task.width, task.height).height) <= 280 ? "canvas-node-compact" : ""}`}
      data-task-id={task.id}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          callbacks.onMenu(task, r.left, r.bottom);
          return;
        }
        if (e.key === "Delete" || e.key === "Backspace") {
          if (document.querySelectorAll(".react-flow__node.selected").length > 1) return;
          e.preventDefault();
          e.stopPropagation();
          callbacks.onDelete(task.id);
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (hasNativeUI()) window.dispatchEvent(new Event("vellum:cancel-drag"));
        callbacks.onMenu(task, e.clientX, e.clientY);
      }}
      onTouchStart={(e) => {
        lastTouchAt.current = Date.now();
        const t = e.touches[0];
        cardTouch.current =
          isAndroidApp() && e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY } : null;
      }}
      onTouchMove={(e) => {
        const start = cardTouch.current,
          t = e.touches[0];
        if (start && t && Math.hypot(t.clientX - start.x, t.clientY - start.y) >= 8) {
          suppressClickUntil.current = Date.now() + 800;
          if (titleClickTimer.current !== null) {
            window.clearTimeout(titleClickTimer.current);
            titleClickTimer.current = null;
          }
        }
      }}
      onTouchCancel={() => {
        cardTouch.current = null;
        if (isAndroidApp()) suppressClickUntil.current = Date.now() + 500;
      }}
      onClickCapture={(e) => {
        if (isAndroidApp() && Date.now() < suppressClickUntil.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (isAndroidApp() || (isDesktopApp() && Date.now() - lastTouchAt.current < 1000)) return;
        if (titleClickTimer.current !== null) {
          window.clearTimeout(titleClickTimer.current);
          titleClickTimer.current = null;
        }
        callbacks.onMenu(task, e.clientX, e.clientY);
      }}
      onTouchEnd={(e) => {
        if (hasNativeUI()) return;
        const now = Date.now();
        if (now - lastTap.current < 400) {
          if (titleClickTimer.current !== null) {
            window.clearTimeout(titleClickTimer.current);
            titleClickTimer.current = null;
          }
          const t = e.changedTouches[0];
          callbacks.onMenu(task, t?.clientX ?? 0, t?.clientY ?? 0);
          lastTap.current = 0;
        } else {
          lastTap.current = now;
        }
      }}
    >
      {HANDLES.map(({ id, position }) => (
        <Handle
          key={`s-${id}`}
          type="source"
          id={`s-${id}`}
          position={position}
          className="canvas-handle nodrag"
        />
      ))}
      {HANDLES.map(({ id, position }) => (
        <Handle
          key={`t-${id}`}
          type="target"
          id={`t-${id}`}
          position={position}
          className="canvas-handle canvas-handle-target nodrag"
        />
      ))}

      <div className="canvas-card-heading">
        {isAndroidApp() && (
          <div className="android-card-touch-bar">
            <span className="android-canvas-drag" title="Drag anywhere on the card to move">
              <GripVertical size={18} />
              <span>Move card</span>
            </span>{" "}
            {isAndroidApp() && (
              <button
                className="android-node-actions nodrag nopan"
                aria-label={`Actions for note ${task.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  const r = e.currentTarget.getBoundingClientRect();
                  callbacks.onMenu(task, r.left, r.bottom);
                }}
              >
                <MoreHorizontal size={18} />
              </button>
            )}
          </div>
        )}
        <div className="flex items-start gap-1.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              callbacks.onStatusMenu(task, e.clientX, e.clientY);
            }}
            title="Change status"
            className={`${isAndroidApp() ? "nodrag nopan " : ""}canvas-status-pill`}
            style={{
              backgroundColor: statusColors[task.status],
              color: getContrastColor(statusColors[task.status]),
            }}
          >
            <span className="truncate">
              {task.status === "inprogress"
                ? "In Progress"
                : task.status === "todo"
                  ? "To Do"
                  : "Done"}
            </span>
            <ChevronDown size={11} className="shrink-0 opacity-80" />
          </button>
          {data.folderLabel && (
            <span className="canvas-folder-badge" title={data.folderLabel}>
              {data.folderLabel}
            </span>
          )}
          <span
            className={`ml-auto shrink-0 rounded-md px-2 py-0.5 text-[0.68rem] font-bold uppercase ${priorityBadgeClass(task.priority)}`}
          >
            {task.priority}
          </span>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            if (titleClickTimer.current !== null) window.clearTimeout(titleClickTimer.current);
            titleClickTimer.current = window.setTimeout(() => {
              titleClickTimer.current = null;
              callbacks.onOpen(task);
            }, 220);
          }}
          className={`canvas-node-title mt-1.5 line-clamp-2 w-full text-left text-sm font-semibold leading-snug break-words hover:text-primary`}
        >
          {task.title}
        </button>
      </div>
      {preview ? (
        <div ref={previewBox} className="canvas-card-preview">
          <p
            ref={previewText}
            style={{ WebkitLineClamp: previewLines }}
            className="canvas-preview-text text-xs leading-relaxed text-muted-foreground"
          >
            {preview}
          </p>
          {clamped ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                callbacks.onOpen(task);
              }}
              className={`${isAndroidApp() ? "nodrag nopan " : ""}mt-0.5 text-xs font-semibold text-primary hover:underline`}
            >
              Read more…
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="canvas-card-footer">
        {task.tags.length ? (
          <div className="canvas-card-tags mt-1.5 flex flex-wrap items-center gap-1">
            <TagIcon size={12} className="shrink-0 text-muted-foreground" />
            {task.tags.map((tag) => (
              <button
                key={tag.name}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  callbacks.onTagMenu(task, tag, e.clientX, e.clientY);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  callbacks.onTagMenu(task, tag, e.clientX, e.clientY);
                }}
                style={{ backgroundColor: tag.color, color: tag.textColor }}
                className={`${isAndroidApp() ? "nodrag nopan " : ""}rounded-full px-2 py-0.5 text-[0.68rem] font-semibold transition-transform hover:scale-105`}
                title="Tag options"
              >
                {tag.name}
              </button>
            ))}
          </div>
        ) : null}

        {task.due ? (
          <div
            className={`mt-1.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.7rem] font-semibold ${dueBadgeClass(task.due)}`}
          >
            <CalendarDays size={11} />
            {task.due}
          </div>
        ) : null}

        {
          <div className="mt-auto flex gap-1.5 pt-2 opacity-80 transition-opacity group-hover:opacity-100">
            {demo && task.id !== "welcome" ? (
              <LockedFeature
                label="Edit note"
                className={`${isAndroidApp() ? "nodrag nopan " : ""}flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary-soft px-2 py-1 text-xs font-semibold text-primary`}
              >
                <Pencil size={12} />
                Edit
              </LockedFeature>
            ) : (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  callbacks.onEdit(task);
                }}
                className={`${isAndroidApp() ? "nodrag nopan " : ""}flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary-soft px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground`}
              >
                <Pencil size={12} /> {demo ? "Edit sample note" : "Edit"}
              </button>
            )}
            {demo ? (
              <LockedFeature
                label="Delete note"
                className={`${isAndroidApp() ? "nodrag nopan " : ""}flex flex-1 items-center justify-center gap-1 rounded-lg bg-destructive-soft px-2 py-1 text-xs font-semibold text-destructive`}
              >
                <Trash2 size={12} />
                Delete
              </LockedFeature>
            ) : (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  callbacks.onDelete(task.id);
                }}
                className={`${isAndroidApp() ? "nodrag nopan " : ""}flex flex-1 items-center justify-center gap-1 rounded-lg bg-destructive-soft px-2 py-1 text-xs font-semibold text-destructive transition-colors hover:bg-destructive hover:text-destructive-foreground`}
              >
                <Trash2 size={12} /> Delete
              </button>
            )}
          </div>
        }
      </div>
      <div
        className="canvas-resize-grip nodrag"
        onPointerDown={startResize}
        title="Drag to resize the card"
        role="button"
        tabIndex={0}
        aria-label={`Resize ${task.title}`}
        onKeyDown={(event) => {
          if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          const step = event.shiftKey ? 20 : 5;
          const current = canvasCardSize(task.width, task.height, isAndroidApp());
          const size = {
            width: Math.max(
              NODE_WIDTH_MIN,
              Math.min(
                NODE_WIDTH_MAX,
                current.width +
                  (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0),
              ),
            ),
            height: Math.max(
              NODE_HEIGHT_MIN,
              Math.min(
                NODE_HEIGHT_MAX,
                current.height +
                  (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0),
              ),
            ),
          };
          const bounded = canvasCardSize(size.width, size.height, isAndroidApp());
          callbacks.setNodeSize(task.id, bounded);
          callbacks.commitNodeSize(task.id, bounded);
        }}
      />
    </div>
  );
};

export const TaskNodeCard = memo(TaskNodeCardBase);
