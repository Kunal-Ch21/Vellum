/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createRef } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { TaskFind } from "@/components/board/TaskFind";
import { collectMatches } from "@/lib/find-in-note";
import { Modal } from "@/components/board/Modal";
afterEach(cleanup);
function fixture() {
  const root = createRef<HTMLDivElement>();
  render(
    <>
      <TaskFind rootRef={root} />
      <div ref={root} tabIndex={0}>
        <p>
          Alpha <strong>beta</strong> alpha. Literal [.*] İ test.
        </p>
        <textarea aria-label="Code" defaultValue="Alpha code alpha" />
        <p hidden>Alpha hidden</p>
      </div>
    </>,
  );
  return root;
}
describe("Find regressions", () => {
  it("refocuses and selects an already-open query with Ctrl+F and Cmd+F", async () => {
    fixture();
    fireEvent.keyDown(window, { key: "f", ctrlKey: true });
    const input = screen.getByRole("textbox", { name: "Find in this note" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "alpha" } });
    await waitFor(() => expect(input).toHaveFocus());
    screen.getByRole("textbox", { name: "Code" }).focus();
    fireEvent.keyDown(window, { key: "f", ctrlKey: true });
    await waitFor(() => expect(input).toHaveFocus());
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(5);
    screen.getByRole("textbox", { name: "Code" }).focus();
    fireEvent.keyDown(window, { key: "f", metaKey: true });
    await waitFor(() => expect(input).toHaveFocus());
  });
  it("searches across inline markup, treats regex punctuation literally and handles Unicode offsets", () => {
    const root = fixture();
    expect(collectMatches(root.current, "Alpha beta")).toHaveLength(1);
    const literal = collectMatches(root.current, "[.*]");
    expect(literal).toHaveLength(1);
    expect(literal[0]?.kind === "text" && literal[0].range.toString()).toBe("[.*]");
    expect(collectMatches(root.current, "test")).toHaveLength(1);
    expect(collectMatches(root.current, "hidden")).toHaveLength(0);
    expect(collectMatches(root.current, "alpha")).toHaveLength(4);
  });
  it("refreshes counts as note content changes without reopening or changing the query", async () => {
    const root = fixture();
    fireEvent.click(screen.getByRole("button", { name: "Find in note" }));
    const input = screen.getByRole("textbox", { name: "Find in this note" });
    fireEvent.change(input, { target: { value: "alpha" } });
    expect(screen.getByText("4 found")).toBeVisible();
    root.current!.querySelector("p")!.textContent = "No match";
    await waitFor(() => expect(screen.getByText("2 found")).toBeVisible());
    const code = screen.getByRole("textbox", { name: "Code" });
    fireEvent.input(code, { target: { value: "No more" } });
    await waitFor(() => expect(screen.getByText("0 matches")).toBeVisible());
    expect(screen.getByRole("button", { name: "Next match" })).toBeDisabled();
  });
  it("keeps Find inside the top note instead of opening a second finder in the background notebook", async () => {
    const background = createRef<HTMLDivElement>(),
      front = createRef<HTMLDivElement>();
    render(
      <>
        <TaskFind rootRef={background} />
        <div ref={background}>Background</div>
        <Modal
          title="Expanded"
          fullscreen
          onClose={() => {}}
          headerActions={<TaskFind rootRef={front} />}
          contentRef={front}
        >
          <p>Front note</p>
        </Modal>
      </>,
    );
    fireEvent.keyDown(window, { key: "f", ctrlKey: true });
    expect(screen.getAllByRole("search")).toHaveLength(1);
    expect(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Find in note" }),
    ).toHaveAttribute("aria-expanded", "true");
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Find in this note" })).toHaveFocus(),
    );
  });
  it("wraps with Enter/Shift+Enter and F3, restores focus and leaves the note open on Escape", async () => {
    fixture();
    const code = screen.getByRole("textbox", { name: "Code" });
    code.focus();
    fireEvent.keyDown(code, { key: "f", ctrlKey: true });
    const input = screen.getByRole("textbox", { name: "Find in this note" });
    fireEvent.change(input, { target: { value: "alpha" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(screen.getByText("4 / 4")).toBeVisible();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("1 / 4")).toBeVisible();
    fireEvent.keyDown(input, { key: "F3" });
    expect(screen.getByText("2 / 4")).toBeVisible();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("search")).toBeNull();
    expect(code).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "Code" })).toHaveValue("Alpha code alpha");
  });
  it("search does not include hidden controls or duplicate textarea default text", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<p>Visible word</p><p style="display:none">word</p><button>word</button><textarea>word</textarea><input type="checkbox" value="word">';
    document.body.append(root);
    expect(collectMatches(root, "word")).toHaveLength(2);
    root.remove();
  });
});
