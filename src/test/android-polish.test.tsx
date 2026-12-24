/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AndroidWorkspaceNav } from "@/components/board/AndroidWorkspaceNav";
afterEach(cleanup);
describe("Android workspace navigation", () => {
  it("has labeled destinations and an unambiguous selected page", () => {
    render(<AndroidWorkspaceNav layout="notes" />);
    expect(screen.getByRole("navigation", { name: "Workspace navigation" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Notes" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Canvas" })).toHaveAttribute("aria-pressed", "false");
  });
  it("switches to Canvas without taking over desktop navigation", () => {
    const layout = vi.fn();
    render(<AndroidWorkspaceNav layout="notes" onLayout={layout} />);
    fireEvent.click(screen.getByRole("button", { name: "Canvas" }));
    expect(layout).toHaveBeenCalledExactlyOnceWith("canvas");
  });
  it("returns an already-open note to its list, not just to the same layout", () => {
    const list = vi.fn(),
      layout = vi.fn();
    window.addEventListener("vellum:show-notes-list", list);
    render(<AndroidWorkspaceNav layout="notes" onLayout={layout} />);
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));
    expect(list).toHaveBeenCalledOnce();
    expect(layout).toHaveBeenCalledWith("notes");
    window.removeEventListener("vellum:show-notes-list", list);
  });
  it("updates selection and cleans the body portal on unmount", () => {
    const result = render(<AndroidWorkspaceNav layout="notes" />);
    result.rerender(<AndroidWorkspaceNav layout="canvas" />);
    expect(screen.getByRole("button", { name: "Canvas" })).toHaveAttribute("aria-current", "page");
    result.unmount();
    expect(screen.queryByRole("navigation", { name: "Workspace navigation" })).toBeNull();
  });
});
