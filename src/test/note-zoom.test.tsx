/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { useRef } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { NoteZoom } from "@/components/board/NoteZoom";
import { useNoteZoom, clampNoteZoom } from "@/hooks/useNoteZoom";
function Sample() {
  const root = useRef<HTMLDivElement>(null);
  const zoom = useNoteZoom(root);
  return (
    <>
      <NoteZoom zoom={zoom} />
      <div ref={root} data-testid="note">
        <article ref={zoom.surfaceRef} style={zoom.style} data-testid="surface">
          <textarea defaultValue="Keep my text" />
        </article>
      </div>
    </>
  );
}
beforeEach(() => localStorage.clear());
afterEach(cleanup);
it("is opt-in, handles plus/minus/reset, and retains editor content", async () => {
  render(<Sample />);
  fireEvent.keyDown(window, { key: "+", ctrlKey: true });
  expect(screen.queryByLabelText("Reset note zoom")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Zoom off" }));
  fireEvent.keyDown(window, { key: "+", ctrlKey: true });
  await waitFor(() => expect(screen.getByLabelText("Reset note zoom")).toHaveTextContent("110%"));
  fireEvent.keyDown(window, { key: "-", metaKey: true });
  await waitFor(() => expect(screen.getByLabelText("Reset note zoom")).toHaveTextContent("100%"));
  fireEvent.keyDown(window, { key: "=", ctrlKey: true });
  fireEvent.keyDown(window, { key: "0", ctrlKey: true });
  expect(screen.getByLabelText("Reset note zoom")).toHaveTextContent("100%");
  expect(screen.getByRole("textbox")).toHaveValue("Keep my text");
  fireEvent.click(screen.getByRole("button", { name: "Zoom on" }));
  expect(screen.getByTestId("surface").style.zoom).toBe("1");
});
it("does not steal shortcuts from an overlay dialog", () => {
  render(<Sample />);
  fireEvent.click(screen.getByRole("button", { name: "Zoom off" }));
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  document.body.append(dialog);
  fireEvent.keyDown(window, { key: "+", ctrlKey: true });
  expect(screen.getByLabelText("Reset note zoom")).toHaveTextContent("100%");
  dialog.remove();
});
it("supports content pinch and bounds zoom", async () => {
  render(<Sample />);
  fireEvent.click(screen.getByRole("button", { name: "Zoom off" }));
  const note = screen.getByTestId("note");
  fireEvent.touchStart(note, {
    touches: [
      { clientX: 0, clientY: 0 },
      { clientX: 100, clientY: 0 },
    ],
  });
  fireEvent.touchMove(note, {
    touches: [
      { clientX: 0, clientY: 0 },
      { clientX: 150, clientY: 0 },
    ],
  });
  await waitFor(() => expect(screen.getByLabelText("Reset note zoom")).toHaveTextContent("150%"));
  expect(clampNoteZoom(100)).toBe(2);
  expect(clampNoteZoom(0.01)).toBe(0.5);
});
