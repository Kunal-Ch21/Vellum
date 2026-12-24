/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NoteTextField } from "@/components/blocks/NoteTextField";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("retains a 60KB paragraph without measuring its full scrollHeight on edits", () => {
  const original = "A note with Unicode తెలుగు and content. ".repeat(1800);
  const measure = vi.spyOn(HTMLElement.prototype, "scrollHeight", "get");
  const change = vi.fn();
  const { rerender } = render(<NoteTextField value={original} onChange={change} />);
  const field = screen.getByRole("textbox") as HTMLTextAreaElement;
  expect(field.value).toBe(original);
  expect(field).toHaveAttribute("data-large-text", "true");
  expect(measure).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: original + " edited" } });
  expect(change).toHaveBeenLastCalledWith(original + " edited");
  rerender(<NoteTextField value={original + " edited"} onChange={change} />);
  expect(field.value.endsWith(" edited")).toBe(true);
  expect(measure).not.toHaveBeenCalled();
  rerender(<NoteTextField value="Small again" onChange={change} />);
  expect(field).not.toHaveAttribute("data-large-text");
  expect(measure).toHaveBeenCalled();
});
it("keeps normal controlled editing and command text intact", () => {
  function Editor() {
    const [value, setValue] = useState("Original");
    return <NoteTextField value={value} onChange={setValue} />;
  }
  render(<Editor />);
  const field = screen.getByRole("textbox");
  fireEvent.change(field, { target: { value: "Original updated" } });
  expect(field).toHaveValue("Original updated");
});
