/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Modal } from "@/components/board/Modal";
import { BlockPalette } from "@/components/blocks/BlockPalette";
beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete document.documentElement.dataset["reduceMotion"];
});
describe("fullscreen reading keyboard and block palette", () => {
  it("scrolls fullscreen content using Space/arrows/page/home/end without stealing input keys", () => {
    document.documentElement.dataset["reduceMotion"] = "true";
    const { container } = render(
      <Modal title="Reader" fullscreen onClose={() => {}}>
        <input aria-label="Editable title" />
        <p>Long content</p>
      </Modal>,
    );
    const dialog = screen.getByRole("dialog"),
      body = container.querySelector(".vellum-modal-body")! as HTMLElement;
    Object.defineProperty(body, "clientHeight", { value: 600 });
    Object.defineProperty(body, "scrollHeight", { value: 3000 });
    fireEvent.keyDown(dialog, { key: " " });
    expect(body.scrollTop).toBe(510);
    fireEvent.keyDown(dialog, { key: "ArrowUp" });
    expect(body.scrollTop).toBe(462);
    fireEvent.keyDown(dialog, { key: "PageDown" });
    expect(body.scrollTop).toBe(972);
    fireEvent.keyDown(dialog, { key: "End" });
    expect(body.scrollTop).toBe(2400);
    fireEvent.keyDown(dialog, { key: "Home" });
    expect(body.scrollTop).toBe(0);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowDown" });
    expect(body.scrollTop).toBe(0);
  });
  it("does not override scrolling in ordinary settings dialogs", () => {
    const { container } = render(
      <Modal title="Ordinary" onClose={() => {}}>
        Content
      </Modal>,
    );
    const body = container.querySelector(".vellum-modal-body")!;
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowDown" });
    expect(body.scrollTop).toBe(0);
  });
  it.each([-900, 140, 4000])(
    "clamps the palette inside the viewport for anchor y=%s, not the document top",
    (y) => {
      render(
        <BlockPalette
          anchor={{ left: 50, top: y, right: 98, bottom: y + 48, width: 48, height: 48 } as DOMRect}
          onPick={() => {}}
          onClose={() => {}}
        />,
      );
      const panel = document.querySelector(".block-palette-panel") as HTMLElement;
      expect(parseFloat(panel.style.top)).toBeGreaterThanOrEqual(12);
      expect(parseFloat(panel.style.top) + parseFloat(panel.style.maxHeight)).toBeLessThanOrEqual(
        innerHeight - 12,
      );
    },
  );
  it("keeps Enter inside the command palette and supports escape", () => {
    const pick = vi.fn(),
      close = vi.fn();
    render(
      <BlockPalette
        anchor={{ left: 20, top: 180, right: 60, bottom: 220, width: 40, height: 40 } as DOMRect}
        onPick={pick}
        onClose={close}
      />,
    );
    const input = screen.getByPlaceholderText(/Add a block/);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(pick).toHaveBeenCalledExactlyOnceWith("text");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
  });
});
