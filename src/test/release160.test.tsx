import { VERSION } from "@/lib/version";
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, fireEvent, act, renderHook } from "@testing-library/react";
import { useRef } from "react";
import { useCanvasHoldMenu } from "@/hooks/useCanvasHoldMenu";
import { useSelectedNote } from "@/lib/editor-preferences";
import { mergeImportedTasks } from "@/lib/import-merge";
import { DEFAULT_BOARD, DEFAULT_CONFIG } from "@/lib/board-helpers";
import { helpMarkdown } from "@/components/board/HelpModal";
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  localStorage.clear();
});
const touch = (id = 1, x = 10, y = 10) => ({ identifier: id, clientX: x, clientY: y });
function Harness({
  open,
  enabled = true,
}: {
  open: (target: Element, x: number, y: number) => void;
  enabled?: boolean;
}) {
  const r = useRef<HTMLDivElement>(null);
  useCanvasHoldMenu(r, open, enabled);
  return (
    <div ref={r} data-testid="pane">
      <svg>
        <g className="react-flow__edge" data-id="edge">
          <path data-testid="edge" />
        </g>
      </svg>
      <div className="react-flow__node" data-testid="node" />
    </div>
  );
}
describe("1.6 navigation/import/touch reference", () => {
  it("remembers selected note through unmount/remount, including a null reset", () => {
    const a = renderHook(useSelectedNote);
    act(() => a.result.current[1]("note-1"));
    a.unmount();
    const b = renderHook(useSelectedNote);
    expect(b.result.current[0]).toBe("note-1");
    act(() => b.result.current[1](null));
    b.unmount();
    expect(renderHook(useSelectedNote).result.current[0]).toBeNull();
  });
  it("puts import batches first in manual order and assigns upload time without mutating existing notes", () => {
    const note = {
      id: "old",
      title: "Old",
      status: "todo" as const,
      priority: "medium" as const,
      due: "",
      tags: [],
      blocks: [],
      createdAt: 1,
      deleted: false,
      deletedAt: null,
    };
    const current = { ...DEFAULT_BOARD, tasks: { old: note }, noteOrder: ["old"] };
    const incoming = {
      ...DEFAULT_BOARD,
      tasks: { a: { ...note, id: "a" }, b: { ...note, id: "b" } },
      noteOrder: ["b", "a"],
    };
    vi.spyOn(Date, "now").mockReturnValue(123456);
    const out = mergeImportedTasks(current, incoming, DEFAULT_CONFIG).board;
    expect(out.noteOrder).toEqual(["b", "a", "old"]);
    expect(out.tasks["a"]?.createdAt).toBe(123456);
    expect(out.tasks["old"]?.createdAt).toBe(1);
    expect(incoming.tasks.a.createdAt).toBe(1);
  });
  it("documents new features in the same downloadable help source", () => {
    const md = helpMarkdown(DEFAULT_CONFIG);
    for (const term of [
      VERSION,
      "Manual order",
      "Queue range",
      "Hidden values",
      "Windows title bar",
      "settings content scrolls",
    ]) {
      expect(md).toContain(term);
    }
  });
  it.each(["pane", "edge"])("opens %s after a single stationary touch hold", (kind) => {
    vi.useFakeTimers();
    const open = vi.fn(),
      r = render(<Harness open={open} />),
      el = r.getByTestId(kind);
    fireEvent.touchStart(el, { touches: [touch()] });
    act(() => vi.advanceTimersByTime(549));
    expect(open).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(open).toHaveBeenCalledWith(el, 10, 10);
    fireEvent.touchEnd(el, { touches: [] });
    expect(open).toHaveBeenCalledTimes(1);
  });
  it.each(["move", "pinch", "cancel", "end", "node"])("cancels hold for %s", (kind) => {
    vi.useFakeTimers();
    const open = vi.fn(),
      r = render(<Harness open={open} />),
      el = r.getByTestId(kind === "node" ? "node" : "pane");
    fireEvent.touchStart(el, { touches: [touch()] });
    if (kind === "move") fireEvent.touchMove(el, { touches: [touch(1, 40, 40)] });
    if (kind === "pinch") fireEvent.touchStart(el, { touches: [touch(), touch(2)] });
    if (kind === "cancel") fireEvent.touchCancel(el);
    if (kind === "end") fireEvent.touchEnd(el, { touches: [] });
    act(() => vi.advanceTimersByTime(700));
    expect(open).not.toHaveBeenCalled();
  });
  it("cleans hold timer on unmount", () => {
    vi.useFakeTimers();
    const open = vi.fn(),
      r = render(<Harness open={open} />);
    fireEvent.touchStart(r.getByTestId("pane"), { touches: [touch()] });
    r.unmount();
    act(() => vi.advanceTimersByTime(800));
    expect(open).not.toHaveBeenCalled();
  });
});
