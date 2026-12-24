/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useRef, useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const platform = vi.hoisted(() => ({ android: true }));
vi.mock("@/lib/android-storage", () => ({ isAndroidApp: () => platform.android }));
import { useNativeMenuDismiss } from "@/hooks/useNativeMenuDismiss";
import { useTwoFingerMenu } from "@/hooks/useTwoFingerMenu";
import { useNotebookDrag } from "@/hooks/useNotebookDrag";
import { Dropdown } from "@/components/common/Dropdown";
function Menu({ name }: { name: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useNativeMenuDismiss(open, [root], () => setOpen(false));
  return (
    <div ref={root}>
      <button onClick={() => setOpen(true)}>{name}</button>
      {open && <span>{name} content</span>}
    </div>
  );
}
function Gesture({ open }: { open: (target: Element, x: number, y: number) => void }) {
  const root = useRef<HTMLDivElement>(null);
  useTwoFingerMenu(root, open);
  return (
    <div ref={root}>
      <button>Card</button>
    </div>
  );
}
const t = (identifier: number, clientX = 20, clientY = 30) => ({
  identifier,
  clientX,
  clientY,
  target: screen.getByText("Card"),
});
function touch(type: string, touches: ReturnType<typeof t>[], changedTouches = touches) {
  fireEvent(
    screen.getByText("Card"),
    new TouchEvent(type, {
      bubbles: true,
      cancelable: true,
      touches: touches as unknown as Touch[],
      changedTouches: changedTouches as unknown as Touch[],
    }),
  );
}
beforeEach(() => {
  platform.android = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe("Android menus", () => {
  it("dismisses through capture even if the outside control stops bubbling", () => {
    render(
      <>
        <Menu name="Menu" />
        <button onPointerDown={(e) => e.stopPropagation()}>Outside</button>
      </>,
    );
    fireEvent.click(screen.getByText("Menu"));
    expect(screen.getByText("Menu content")).toBeVisible();
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(screen.queryByText("Menu content")).toBeNull();
  });
  it("keeps inside touches open, closes on focus outside and blur", () => {
    render(
      <>
        <Menu name="Menu" />
        <input aria-label="Outside" />
      </>,
    );
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.touchStart(screen.getByText("Menu content"));
    expect(screen.getByText("Menu content")).toBeVisible();
    fireEvent.focusIn(screen.getByRole("textbox"));
    expect(screen.queryByText("Menu content")).toBeNull();
    fireEvent.click(screen.getByText("Menu"));
    fireEvent(window, new Event("blur"));
    expect(screen.queryByText("Menu content")).toBeNull();
  });
  it("closes a previous menu when another opens and allows a fresh reopen", () => {
    render(
      <>
        <Menu name="One" />
        <Menu name="Two" />
      </>,
    );
    fireEvent.click(screen.getByText("One"));
    fireEvent.click(screen.getByText("Two"));
    expect(screen.queryByText("One content")).toBeNull();
    expect(screen.getByText("Two content")).toBeVisible();
    fireEvent.click(screen.getByText("One"));
    expect(screen.getByText("One content")).toBeVisible();
    expect(screen.queryByText("Two content")).toBeNull();
  });
  it("does not attach Android dismissal on website/desktop", () => {
    platform.android = false;
    render(<Menu name="Menu" />);
    fireEvent.click(screen.getByText("Menu"));
    fireEvent.pointerDown(document.body);
    expect(screen.getByText("Menu content")).toBeVisible();
  });
  it("preserves dropdown selection and keyboard behavior", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      x: 10,
      y: 10,
      left: 10,
      top: 10,
      right: 210,
      bottom: 50,
      width: 200,
      height: 40,
      toJSON: () => ({}),
    });
    const change = vi.fn();
    render(
      <Dropdown
        label="Priority"
        value="low"
        onChange={change}
        options={[
          { value: "low", label: "Low" },
          { value: "high", label: "High" },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Priority" }));
    fireEvent.click(screen.getByRole("option", { name: "High" }));
    expect(change).toHaveBeenLastCalledWith("high");
    fireEvent.keyDown(screen.getByRole("button", { name: "Priority" }), { key: "ArrowDown" });
    fireEvent.keyDown(window, { key: "ArrowDown" });
    fireEvent.keyDown(window, { key: "Enter" });
    expect(change).toHaveBeenCalledTimes(2);
  });
});
describe("Android two-finger menu gesture", () => {
  it("requires both stationary fingers to lift, opens once and suppresses the compatibility click", () => {
    const open = vi.fn();
    render(<Gesture open={open} />);
    const a = t(1),
      b = t(2, 55, 30);
    touch("touchstart", [a]);
    touch("touchstart", [a, b]);
    touch("touchend", [b], [a]);
    expect(open).not.toHaveBeenCalled();
    touch("touchend", [], [b]);
    expect(open).toHaveBeenCalledExactlyOnceWith(screen.getByText("Card"), 37.5, 30);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    screen.getByText("Card").dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
  it.each(["touchmove", "touchcancel", "third finger", "blur"])(
    "rejects %s and allows the next clean gesture",
    (kind) => {
      const open = vi.fn();
      render(<Gesture open={open} />);
      const a = t(1),
        b = t(2, 55, 30);
      touch("touchstart", [a]);
      touch("touchstart", [a, b]);
      if (kind === "touchmove") touch("touchmove", [t(1, 70), b]);
      else if (kind === "touchcancel") touch("touchcancel", [], [a, b]);
      else if (kind === "third finger") touch("touchstart", [a, b, t(3)]);
      else fireEvent(window, new Event("blur"));
      touch("touchend", [], [a, b]);
      expect(open).not.toHaveBeenCalled();
      touch("touchstart", [a]);
      touch("touchstart", [a, b]);
      touch("touchend", [], [a, b]);
      expect(open).toHaveBeenCalledOnce();
    },
  );
  it("does not open for one finger, a late second finger, or a long hold", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1000),
      open = vi.fn();
    render(<Gesture open={open} />);
    const a = t(1),
      b = t(2);
    touch("touchstart", [a]);
    touch("touchend", [], [a]);
    expect(open).not.toHaveBeenCalled();
    touch("touchstart", [a]);
    now.mockReturnValue(1400);
    touch("touchstart", [a, b]);
    touch("touchend", [], [a, b]);
    expect(open).not.toHaveBeenCalled();
    touch("touchstart", [a]);
    touch("touchstart", [a, b]);
    now.mockReturnValue(2000);
    touch("touchend", [], [a, b]);
    expect(open).not.toHaveBeenCalled();
  });
});
function Drag({
  drop,
}: {
  drop: (
    drag: import("@/hooks/useNotebookDrag").ListDrag,
    target: import("@/hooks/useNotebookDrag").ListDrop,
  ) => void;
}) {
  const dnd = useNotebookDrag(drop);
  return (
    <>
      <button onPointerDown={(e) => dnd.beginPointer(e, "note", "a", ["a"], "A")}>Grip</button>
      <output>{dnd.dragging ? "Dragging" : "Idle"}</output>
      <div data-drag-kind="folder" data-drag-id="b">
        Destination
      </div>
    </>
  );
}
describe("Android pointer drag cleanup", () => {
  beforeEach(() => {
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
    document.elementsFromPoint = () => [screen.getByText("Destination")];
  });
  afterEach(() => vi.unstubAllGlobals());
  it.each(["pointercancel", "blur", "lostpointercapture", "vellum:cancel-drag"])(
    "cleans %s without committing and accepts the next drag",
    (kind) => {
      const drop = vi.fn();
      render(<Drag drop={drop} />);
      fireEvent.pointerDown(screen.getByText("Grip"), {
        pointerId: 1,
        button: 0,
        clientX: 10,
        clientY: 10,
      });
      fireEvent.pointerMove(window, { pointerId: 1, clientX: 30, clientY: 50 });
      expect(screen.getByText("Dragging")).toBeInTheDocument();
      fireEvent(
        kind === "lostpointercapture" ? screen.getByText("Grip") : window,
        kind === "pointercancel" ? new PointerEvent(kind, { pointerId: 1 }) : new Event(kind),
      );
      expect(screen.getByText("Idle")).toBeInTheDocument();
      expect(document.documentElement).not.toHaveClass("notebook-dragging");
      expect(drop).not.toHaveBeenCalled();
      fireEvent.pointerDown(screen.getByText("Grip"), {
        pointerId: 2,
        button: 0,
        clientX: 10,
        clientY: 10,
      });
      fireEvent.pointerMove(window, { pointerId: 2, clientX: 30, clientY: 50 });
      fireEvent.pointerUp(window, { pointerId: 2, clientX: 30, clientY: 50 });
      expect(drop).toHaveBeenCalledOnce();
      expect(screen.getByText("Idle")).toBeInTheDocument();
    },
  );
});
