/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FormulaInput } from "@/components/common/FormulaInput";
import { FormattingMenu } from "@/components/board/FormattingMenu";
import { TagPicker } from "@/components/board/TagPicker";
vi.mock("@/hooks/useAnchoredMenu", () => ({ useAnchoredMenu: () => ({ style: {}, ready: true }) }));
afterEach(cleanup);
function Formula({ graph = false }: { graph?: boolean }) {
  const [value, setValue] = useState("");
  return (
    <>
      <FormattingMenu />
      <FormulaInput aria-label="Expression" graphMode={graph} value={value} onValue={setValue} />
    </>
  );
}
it.each([true, false])(
  "Ctrl+Space opens formula rather than text formatting (graph=%s)",
  async (graph) => {
    render(<Formula graph={graph} />);
    const input = screen.getByLabelText("Expression");
    fireEvent.focus(input);
    fireEvent.keyDown(input, { ctrlKey: true, key: " ", code: "Space" });
    expect(screen.getByRole("listbox", { name: "Function suggestions" })).toBeVisible();
    expect(document.querySelector(".format-menu")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() =>
      expect((input as HTMLInputElement).value).toMatch(graph ? /^[a-z]+\(/ : /^=[A-Z]+\(/),
    );
  },
);
it("ordinary text still opens formatting", () => {
  render(
    <>
      <FormattingMenu />
      <textarea aria-label="Text" />
    </>,
  );
  fireEvent.keyDown(screen.getByLabelText("Text"), { ctrlKey: true, key: " ", code: "Space" });
  expect(document.querySelector(".format-menu")).not.toBeNull();
});
const tags = [
  { name: "Design", color: "#112233", textColor: "#ffffff" },
  { name: "Work", color: "#445566", textColor: "#ffffff" },
];
it("filters tags, selects existing matches, and opens creation without silently creating", () => {
  const change = vi.fn(),
    add = vi.fn((tag) => ({ exists: false, tag }));
  render(<TagPicker tags={[]} allTags={tags} onChange={change} onAddTag={add} />);
  fireEvent.click(screen.getByLabelText("Add tag"));
  let search = screen.getByLabelText("Search existing tags");
  fireEvent.change(search, { target: { value: "des" } });
  expect(screen.getByRole("button", { name: "Design" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Work" })).toBeNull();
  fireEvent.keyDown(search, { key: "Enter" });
  expect(change).toHaveBeenCalledWith([tags[0]]);
  expect(add).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText("Add tag"));
  search = screen.getByLabelText("Search existing tags");
  fireEvent.change(search, { target: { value: "New idea" } });
  expect(screen.getByRole("status")).toHaveTextContent("Name available for creating");
  fireEvent.keyDown(search, { key: "Enter" });
  expect(screen.getByPlaceholderText("e.g. design")).toHaveValue("New idea");
  expect(screen.getByLabelText("Tag color")).toBeVisible();
  expect(add).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Create tag" }));
  expect(add).toHaveBeenCalledWith(expect.objectContaining({ name: "New idea" }));
});
it("does not offer to create a name already selected, ignoring case", () => {
  render(
    <TagPicker
      tags={[tags[0]!]}
      allTags={tags}
      onChange={() => {}}
      onAddTag={(tag) => ({ exists: false, tag })}
    />,
  );
  fireEvent.click(screen.getByLabelText("Add tag"));
  fireEvent.change(screen.getByLabelText("Search existing tags"), { target: { value: "design" } });
  expect(screen.getByRole("status")).toHaveTextContent("already selected");
  expect(screen.queryByText(/Name available/)).toBeNull();
});
