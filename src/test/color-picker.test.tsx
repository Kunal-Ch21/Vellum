import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { useRef, useState } from "react";
import { ColorPicker } from "@/components/common/ColorPicker";
import { Dropdown } from "@/components/common/Dropdown";
import { useAnchoredMenu } from "@/hooks/useAnchoredMenu";
import { COLOR_PRESETS, normalizeHex, hexToHsv, hsvToHex } from "@/lib/color";
import { menuContains } from "@/lib/menu-scope";
import { priorityBadgeClass } from "@/lib/board-helpers";

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(20, 40, 180, 40),
  );
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "vellumWindow");
});
function Picker({ onChange = vi.fn() }: { onChange?: (color: string) => void }) {
  const [value, setValue] = useState("#3b82f6");
  return (
    <>
      <ColorPicker
        label="Tag color"
        value={value}
        onChange={(c) => {
          setValue(c);
          onChange(c);
        }}
      />
      <output>{value}</output>
      <button>Outside</button>
    </>
  );
}
describe("custom color values", () => {
  it("normalizes full and short hex, rejecting invalid/alpha/script input", () => {
    expect(normalizeHex(" #ABC ")).toBe("#aabbcc");
    expect(normalizeHex("001122")).toBe("#001122");
    for (const value of ["#12", "#12345g", "#12345678", "red", "javascript:alert(1)"])
      expect(normalizeHex(value)).toBeNull();
  });
  it("roundtrips every preset and non-primary sample exactly", () => {
    for (const color of [...COLOR_PRESETS, "#123456", "#fe01bc", "#010101", "#fffefe"])
      expect(hsvToHex(hexToHsv(color))).toBe(color);
    expect(hsvToHex({ h: 360, s: 100, v: 100 })).toBe("#ff0000");
    expect(hsvToHex({ h: 0, s: 200, v: -10 })).toBe("#000000");
  });
});
describe("custom color menu", () => {
  it("uses a real button and no native color input, commits only on Apply", () => {
    const changed = vi.fn();
    render(<Picker onChange={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Tag color" }));
    expect(screen.getByRole("dialog", { name: "Tag color picker" })).toBeInTheDocument();
    expect(document.querySelector('input[type="color"]')).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Choose #ef4444" }));
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Apply color" }));
    expect(changed).toHaveBeenCalledExactlyOnceWith("#ef4444");
    expect(screen.getByRole("status")).toHaveTextContent("#ef4444");
    expect(screen.getByRole("button", { name: "Tag color" })).toHaveFocus();
    expect(JSON.parse(localStorage.getItem("vellum:recent-colors")!)).toEqual(["#ef4444"]);
  });
  it("cancels draft changes and invalid hex cannot be applied", () => {
    const changed = vi.fn();
    render(<Picker onChange={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Tag color" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Hex color" }), {
      target: { value: "#oops" },
    });
    expect(screen.getByRole("button", { name: "Apply color" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Tag color" }));
    expect(screen.getByRole("textbox", { name: "Hex color" })).toHaveValue("#3b82f6");
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Hex color" }), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("supports keyboard plane/hue, short hex and malformed recent storage", () => {
    localStorage.setItem("vellum:recent-colors", '{"bad":true}');
    const changed = vi.fn();
    render(<Picker onChange={changed} />);
    fireEvent.click(screen.getByRole("button", { name: "Tag color" }));
    fireEvent.keyDown(screen.getByRole("slider", { name: "Saturation and brightness" }), {
      key: "ArrowLeft",
      shiftKey: true,
    });
    fireEvent.change(screen.getByRole("slider", { name: "Hue" }), { target: { value: "120" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Hex color" }), {
      target: { value: "#abc" },
    });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Hex color" }), { key: "Enter" });
    expect(changed).toHaveBeenCalledWith("#aabbcc");
  });
});
function Nested() {
  const anchor = useRef<HTMLButtonElement>(null),
    popup = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  useAnchoredMenu(open, anchor, popup, () => setOpen(false), 288, 420);
  return (
    <>
      <button ref={anchor}>Parent trigger</button>
      {open && (
        <div ref={popup} data-testid="parent">
          <Picker />
        </div>
      )}
    </>
  );
}
it("native nested color popup does not dismiss its tag menu; Escape closes only the child", () => {
  Object.defineProperty(window, "vellumWindow", { value: {}, configurable: true });
  render(<Nested />);
  fireEvent.click(screen.getByRole("button", { name: "Tag color" }));
  expect(screen.getByTestId("parent")).toBeInTheDocument();
  const hex = screen.getByRole("textbox", { name: "Hex color" });
  fireEvent.pointerDown(hex);
  fireEvent.focusIn(hex);
  expect(screen.getByTestId("parent")).toBeInTheDocument();
  fireEvent.keyDown(hex, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByTestId("parent")).toBeInTheDocument();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByTestId("parent")).toBeNull();
});
it("logical menu ownership includes only its own nested portal and terminates cycles", () => {
  const root = document.createElement("div"),
    trigger = document.createElement("button"),
    popup = document.createElement("div"),
    outside = document.createElement("div");
  trigger.id = "owner";
  root.append(trigger);
  popup.dataset["menuAnchor"] = "owner";
  document.body.append(root, popup, outside);
  expect(menuContains(root, popup)).toBe(true);
  expect(menuContains(root, outside)).toBe(false);
  trigger.dataset["menuAnchor"] = "owner";
  expect(menuContains(outside, popup)).toBe(false);
  root.remove();
  popup.remove();
  outside.remove();
});
it("priority dropdown decorates the selection and each option with the Canvas palette", () => {
  render(
    <Dropdown
      label="Note priority"
      value="high"
      options={["low", "medium", "high"].map((value) => ({
        value,
        label: value,
        badgeClassName: priorityBadgeClass(value),
      }))}
      onChange={() => {}}
    />,
  );
  expect(screen.getByText("high")).toHaveClass("bg-danger-soft", "text-danger-strong");
  fireEvent.click(screen.getByRole("button", { name: "Note priority" }));
  expect(
    screen.getByRole("option", { name: "low" }).querySelector(".bg-success-soft"),
  ).toBeTruthy();
  expect(
    screen.getByRole("option", { name: "medium" }).querySelector(".bg-warning-soft"),
  ).toBeTruthy();
});
