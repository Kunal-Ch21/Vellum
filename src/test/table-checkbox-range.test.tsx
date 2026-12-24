/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TableBlockEditor } from "@/components/blocks/TableBlockEditor";
import type { TableBlock } from "@/types/board";
const make = (): TableBlock => ({
  id: "checks",
  type: "table",
  name: "Checklist",
  columns: [
    { id: "check", name: "Done", type: "check", options: [] },
    { id: "text", name: "Description", type: "text", options: [] },
    { id: "other", name: "Other", type: "check", options: [] },
  ],
  rows: [
    { id: "a", cells: { check: "true", text: "Keep this", other: "" } },
    { id: "b", cells: { check: "", text: "=2+2", other: "true" } },
    { id: "c", cells: { text: "Untouched", other: "" } },
  ],
  variables: [],
});
let latest: TableBlock;
function Example() {
  const [block, setBlock] = useState(make);
  latest = block;
  return <TableBlockEditor block={block} onChange={setBlock} />;
}
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function select(container: HTMLElement, start: string, end: string) {
  fireEvent.mouseDown(container.querySelector(`[data-cell="${start}"]`)!);
  fireEvent.mouseUp(window);
  fireEvent.mouseDown(container.querySelector(`[data-cell="${end}"]`)!, { shiftKey: true });
  fireEvent.mouseUp(window);
}
describe("selected table checkbox operations", () => {
  it("makes a mixed range all checked, then all unchecked with Enter, preserving non-checkbox data", () => {
    const { container } = render(<Example />);
    select(container, "0-0", "2-2");
    const button = screen.getByRole("button", { name: "Check 6 selected" });
    fireEvent.click(button);
    expect(
      latest.rows.every((r) => r.cells["check"] === "true" && r.cells["other"] === "true"),
    ).toBe(true);
    fireEvent.keyDown(container.querySelector('[data-cell="0-0"]')!, { key: "Enter" });
    expect(latest.rows.every((r) => r.cells["check"] === "" && r.cells["other"] === "")).toBe(true);
    expect(latest.rows.map((r) => r.cells["text"])).toEqual(["Keep this", "=2+2", "Untouched"]);
    expect(latest.rows).toHaveLength(3);
  });
  it("clicking a checkbox inside the range toggles the whole range without shrinking selection", () => {
    const { container } = render(<Example />);
    select(container, "0-0", "2-0");
    fireEvent.mouseDown(screen.getByRole("checkbox", { name: "Done, row 2" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Done, row 2" }));
    expect(latest.rows.every((r) => r.cells["check"] === "true")).toBe(true);
    expect(screen.getByRole("button", { name: "Uncheck 3 selected" })).toBeInTheDocument();
  });
  it("supports reverse selection, Space, and leaves other checkbox columns unchanged", () => {
    const { container } = render(<Example />);
    select(container, "2-0", "0-0");
    fireEvent.keyDown(container.querySelector('[data-cell="1-0"]')!, { key: " " });
    expect(latest.rows.every((r) => r.cells["check"] === "true")).toBe(true);
    expect(latest.rows.map((r) => r.cells["other"])).toEqual(["", "true", ""]);
  });
  it("touch-friendly Select range extends selection without toggling a cell", () => {
    const { container } = render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Select range" }));
    fireEvent.mouseDown(container.querySelector('[data-cell="2-0"]')!);
    fireEvent.mouseUp(window);
    expect(latest.rows[0]!.cells["check"]).toBe("true");
    expect(latest.rows[1]!.cells["check"]).toBe("");
    expect(screen.getByRole("button", { name: "Check 3 selected" })).toBeInTheDocument();
  });
  it("does not show a bulk checkbox action for a text-only selection", () => {
    const { container } = render(<Example />);
    select(container, "0-1", "2-1");
    expect(screen.queryByRole("button", { name: /Check \d+ selected/i })).toBeNull();
  });
});
