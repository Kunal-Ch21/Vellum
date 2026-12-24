/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SelectOptionsDialog } from "@/components/blocks/SelectOptionsDialog";
import { TableBlockEditor } from "@/components/blocks/TableBlockEditor";
import { Dropdown } from "@/components/common/Dropdown";
import type { TableBlock } from "@/types/board";
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(20, 100, 200, 40),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const column = { id: "status", name: "Status", type: "select" as const, options: ["Existing"] };
describe("Select options editor", () => {
  it("retains typed trailing commas and spaces, then commits multiple choices only on Save", () => {
    const save = vi.fn();
    render(<SelectOptionsDialog column={column} onSave={save} onClose={() => {}} />);
    const input = screen.getByLabelText(/New options/);
    fireEvent.change(input, { target: { value: "One, Two, " } });
    expect(input).toHaveValue("One, Two, ");
    fireEvent.click(screen.getByRole("button", { name: "Save options" }));
    expect(save).toHaveBeenCalledWith(["Existing", "One", "Two"]);
  });
  it("accepts comma/newline paste, deduplicates and supports Enter-to-add without closing", () => {
    const save = vi.fn();
    render(<SelectOptionsDialog column={column} onSave={save} onClose={() => {}} />);
    const input = screen.getByLabelText(/New options/);
    fireEvent.change(input, { target: { value: " A, B\nA, Existing, C " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveValue("");
    expect(screen.getByText("4 options")).toBeVisible();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove option B" }));
    fireEvent.click(screen.getByRole("button", { name: "Save options" }));
    expect(save).toHaveBeenCalledWith(["Existing", "A", "C"]);
  });
  it("cancel does not mutate the original column", () => {
    const save = vi.fn(),
      close = vi.fn();
    render(<SelectOptionsDialog column={column} onSave={save} onClose={close} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove option Existing" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(close).toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(column.options).toEqual(["Existing"]);
  });
  it("puts a keyboard-reachable Add options command before the choices", () => {
    const action = vi.fn(),
      change = vi.fn();
    render(
      <Dropdown
        label="Status value"
        value=""
        options={[{ value: "a", label: "A" }]}
        onChange={change}
        action={{ label: "Add options", onClick: action }}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Status value" });
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Home" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(action).toHaveBeenCalledOnce();
    expect(change).not.toHaveBeenCalled();
  });
  it("every cell opens the same column editor and saving preserves existing cells", () => {
    const start: TableBlock = {
      id: "table",
      type: "table",
      name: "Test",
      columns: [column],
      rows: [
        { id: "r1", cells: { status: "Existing" } },
        { id: "r2", cells: { status: "Legacy" } },
      ],
      variables: [],
    };
    let latest = start;
    function Harness() {
      const [block, setBlock] = useState(start);
      return (
        <TableBlockEditor
          block={block}
          onChange={(b) => {
            latest = b;
            setBlock(b);
          }}
        />
      );
    }
    render(<Harness />);
    const triggers = screen.getAllByRole("button", { name: "Status value" });
    fireEvent.click(triggers[1]!);
    fireEvent.click(screen.getByRole("button", { name: "Add options" }));
    const dialog = screen.getByRole("dialog", { name: "Options for Status" });
    fireEvent.change(within(dialog).getByLabelText(/New options/), {
      target: { value: "Ready, Done," },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save options" }));
    expect(latest.columns[0]!.options).toEqual(["Existing", "Ready", "Done"]);
    expect(latest.rows).toEqual(start.rows);
    fireEvent.click(triggers[0]!);
    expect(screen.getByRole("option", { name: "Ready" })).toBeInTheDocument();
  });
});
