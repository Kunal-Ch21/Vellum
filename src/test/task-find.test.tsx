/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { createRef } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TaskFind } from "@/components/board/TaskFind";

afterEach(cleanup);

describe("editor Find", () => {
  it("counts editable content once and keeps keyboard input in Find", async () => {
    const rootRef = createRef<HTMLDivElement>();
    render(
      <>
        <TaskFind rootRef={rootRef} />
        <div ref={rootRef}>
          <textarea aria-label="Task code" defaultValue={"print(name)\nprint(other)"} />
        </div>
      </>,
    );
    const textarea = screen.getByRole("textbox", { name: "Task code" });
    textarea.scrollIntoView = vi.fn();
    fireEvent.click(screen.getByRole("button", { name: "Find in note" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Find in this note" }), {
      target: { value: "print" },
    });
    expect(screen.getByText("2 found")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next match" }));
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    const findInput = screen.getByRole("textbox", { name: "Find in this note" });
    expect(findInput).toHaveFocus();
    fireEvent.change(findInput, { target: { value: "other" } });
    expect((textarea as HTMLTextAreaElement).value).toBe("print(name)\nprint(other)");
    expect(findInput).toHaveValue("other");
    fireEvent.change(findInput, { target: { value: "print" } });
    await waitFor(() => expect(screen.getByText("2 found")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Next match" }));
    expect(screen.getByText("1 / 2")).toBeInTheDocument();
    expect((textarea as HTMLTextAreaElement).value).toBe("print(name)\nprint(other)");
    fireEvent.click(screen.getByRole("button", { name: "Close find" }));
    expect(screen.queryByRole("textbox", { name: "Find in this note" })).toBeNull();
  });
});
