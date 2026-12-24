/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useRef, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/android-storage", () => ({ isAndroidApp: () => false }));
import { hasNativeUI, isDesktopApp } from "@/lib/native-ui";
import { useNativeMenuDismiss } from "@/hooks/useNativeMenuDismiss";
import { CanvasBoxSelection } from "@/components/board/CanvasBoxSelection";
function Menu() {
  const root = useRef<HTMLDivElement>(null),
    [open, setOpen] = useState(false);
  useNativeMenuDismiss(open, [root], () => setOpen(false));
  return (
    <>
      <div ref={root}>
        <button onClick={() => setOpen(true)}>Open</button>
        {open && <span>Menu content</span>}
      </div>
      <input aria-label="Outside" />
    </>
  );
}
beforeEach(() => {
  Object.defineProperty(window, "vellumWindow", { configurable: true, value: {} });
  vi.stubGlobal(
    "PointerEvent",
    class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
      }
    },
  );
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
  HTMLElement.prototype.hasPointerCapture = () => true;
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(window, "vellumWindow");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
describe("Windows native renderer UI", () => {
  it("recognizes the preload bridge, not a desktop-sized website", () => {
    expect(isDesktopApp()).toBe(true);
    expect(hasNativeUI()).toBe(true);
    Reflect.deleteProperty(window, "vellumWindow");
    expect(hasNativeUI()).toBe(false);
  });
  it.each(["pointerdown", "click", "focusin", "blur"])(
    "dismisses on %s and can be reopened",
    (event) => {
      render(<Menu />);
      fireEvent.click(screen.getByText("Open"));
      expect(screen.getByText("Menu content")).toBeVisible();
      fireEvent(
        event === "blur" ? window : screen.getByRole("textbox"),
        new Event(event, { bubbles: true }),
      );
      expect(screen.queryByText("Menu content")).toBeNull();
      fireEvent.click(screen.getByText("Open"));
      expect(screen.getByText("Menu content")).toBeVisible();
    },
  );
  it("keeps a right-click menu open through secondary release", () => {
    render(<Menu />);
    fireEvent.click(screen.getByText("Open"));
    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: () => document.body,
    });
    fireEvent.pointerUp(document.body, { pointerId: 1, button: 2, clientX: 10, clientY: 10 });
    expect(screen.getByText("Menu content")).toBeVisible();
    fireEvent.pointerUp(document.body, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    expect(screen.queryByText("Menu content")).toBeNull();
    Reflect.deleteProperty(document, "elementFromPoint");
  });
  it("does not dismiss interaction within a menu", () => {
    render(<Menu />);
    fireEvent.click(screen.getByText("Open"));
    fireEvent.pointerDown(screen.getByText("Menu content"));
    expect(screen.getByText("Menu content")).toBeVisible();
  });
});
function Selection({ select, cancel }: { select: (ids: string[]) => void; cancel: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  return (
    <div ref={host}>
      <div className="react-flow__node" data-id="one">
        <div className="canvas-node" />
      </div>
      <div className="react-flow__node" data-id="two">
        <div className="canvas-node" />
      </div>
      <CanvasBoxSelection host={host} onSelect={select} onCancel={cancel} />
    </div>
  );
}
describe("Windows pointer-box selection", () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const id = this.dataset["id"] ?? this.parentElement?.dataset["id"];
      const x = id === "one" ? 20 : id === "two" ? 100 : 0;
      return {
        x,
        y: 20,
        left: x,
        top: 20,
        right: x + 40,
        bottom: this.classList.contains("react-flow__node") ? 400 : 60,
        width: 40,
        height: this.classList.contains("react-flow__node") ? 380 : 40,
        toJSON: () => ({}),
      };
    });
  });
  it("selects every intersecting card and releases capture", () => {
    const select = vi.fn(),
      cancel = vi.fn();
    render(<Selection select={select} cancel={cancel} />);
    const layer = screen.getByLabelText("Drag to select notes");
    fireEvent.pointerDown(layer, { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(layer, { pointerId: 1, clientX: 160, clientY: 80 });
    fireEvent.pointerUp(layer, { pointerId: 1, clientX: 160, clientY: 80 });
    expect(select).toHaveBeenCalledExactlyOnceWith(["one", "two"]);
    expect(HTMLElement.prototype.releasePointerCapture).toHaveBeenCalledWith(1);
  });
  it("ignores an invisible wrapper tail outside the actual card", () => {
    const select = vi.fn();
    render(<Selection select={select} cancel={vi.fn()} />);
    const layer = screen.getByLabelText("Drag to select notes");
    fireEvent.pointerDown(layer, { pointerId: 1, button: 0, clientX: 5, clientY: 100 });
    fireEvent.pointerUp(layer, { pointerId: 1, clientX: 160, clientY: 160 });
    expect(select).toHaveBeenCalledExactlyOnceWith([]);
  });
  it.each([
    [5, 15, 160, 30],
    [160, 30, 5, 15],
    [5, 30, 160, 15],
    [160, 15, 5, 30],
  ])("accepts partial intersections in any drag direction (%i,%i to %i,%i)", (x, y, toX, toY) => {
    const select = vi.fn();
    render(<Selection select={select} cancel={vi.fn()} />);
    const layer = screen.getByLabelText("Drag to select notes");
    fireEvent.pointerDown(layer, { pointerId: 1, button: 0, clientX: x, clientY: y });
    fireEvent.pointerMove(layer, { pointerId: 1, clientX: toX, clientY: toY });
    expect(layer.querySelector(".canvas-box-rect")).toHaveStyle({
      left: "5px",
      top: "-5px",
      width: "155px",
      height: "15px",
    });
    fireEvent.pointerUp(layer, { pointerId: 1, clientX: toX, clientY: toY });
    expect(select).toHaveBeenCalledExactlyOnceWith(["one", "two"]);
  });
  it.each(["pointercancel", "lostpointercapture", "Escape", "blur"])(
    "cleans %s without selecting and permits the next gesture",
    (event) => {
      const select = vi.fn(),
        cancel = vi.fn();
      render(<Selection select={select} cancel={cancel} />);
      const layer = screen.getByLabelText("Drag to select notes");
      fireEvent.pointerDown(layer, { pointerId: 1, button: 0, clientX: 5, clientY: 5 });
      fireEvent.pointerMove(layer, { pointerId: 1, clientX: 160, clientY: 80 });
      if (event === "Escape") fireEvent.keyDown(document, { key: "Escape" });
      else fireEvent(event === "blur" ? window : layer, new Event(event, { bubbles: true }));
      expect(select).not.toHaveBeenCalled();
      expect(cancel).toHaveBeenCalledOnce();
      fireEvent.pointerDown(layer, { pointerId: 2, button: 0, clientX: 5, clientY: 5 });
      fireEvent.pointerUp(layer, { pointerId: 2, clientX: 70, clientY: 80 });
      expect(select).toHaveBeenCalledExactlyOnceWith(["one"]);
    },
  );
});
