import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Modal } from "@/components/board/Modal";
afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute("data-desktop");
  document.querySelector(".desktop-titlebar")?.remove();
  vi.restoreAllMocks();
});
describe("modal viewport and toolbar", () => {
  it("reserves native titlebar height rather than putting fullscreen actions underneath it", () => {
    document.documentElement.dataset["desktop"] = "true";
    const bar = document.createElement("div");
    bar.className = "desktop-titlebar";
    bar.getBoundingClientRect = () => ({ bottom: 38 }) as DOMRect;
    document.body.append(bar);
    render(
      <Modal title="Expanded note" fullscreen onClose={() => {}}>
        Body
      </Modal>,
    );
    const overlay = screen.getByRole("dialog").parentElement!;
    expect(overlay.style.top).toBe("38px");
    expect(overlay.style.height).toBe(`${window.innerHeight - 38}px`);
  });
  it("does not reserve phantom titlebar space on mobile/web", () => {
    render(
      <Modal title="Note" fullscreen onClose={() => {}}>
        Body
      </Modal>,
    );
    const overlay = screen.getByRole("dialog").parentElement!;
    expect(overlay.style.top).toBe("0px");
    expect(overlay.style.height).toBe(`${window.innerHeight}px`);
  });
  it("keeps Close separate from wrapping actions and keyboard accessible", () => {
    const close = vi.fn();
    render(
      <Modal title="Long title" onClose={close} headerActions={<button>Export</button>}>
        Body
      </Modal>,
    );
    expect(screen.getByText("Export").closest(".task-modal-actions")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Close" }).closest(".task-modal-actions")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(close).toHaveBeenCalledOnce();
  });
  it("handles a portal dialog outside board-shell with the same titlebar clearance", () => {
    document.documentElement.dataset["desktop"] = "true";
    const bar = document.createElement("div");
    bar.className = "desktop-titlebar";
    bar.getBoundingClientRect = () => ({ bottom: 46 }) as DOMRect;
    document.body.append(bar);
    render(
      <Modal title="Export" onClose={() => {}}>
        Export body
      </Modal>,
    );
    expect(screen.getByRole("dialog").parentElement!.style.top).toBe("46px");
  });
});
