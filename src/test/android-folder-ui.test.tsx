/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  status: {
    folder: "content://test/tree/Vellum",
    available: false,
    readGranted: true,
    writeGranted: false,
    persisted: true,
    error: "Check saved write grant: write access is missing",
  },
  connect: vi.fn(),
  retry: vi.fn(),
  check: vi.fn(),
}));
vi.mock("@/lib/storage", () => ({
  storage: { connectFolder: mock.connect, retryAndroidFolder: mock.retry },
}));
vi.mock("@/lib/workspace-folder", () => ({
  getFolderStatus: () => mock.status,
  checkAndroidFolder: mock.check,
}));
import { AndroidFolderSettings, AndroidFolderPrompt } from "@/components/board/AndroidFolderAccess";
beforeEach(() => {
  mock.connect.mockReset();
  mock.retry.mockReset();
  mock.check.mockReset();
  mock.check.mockResolvedValue(mock.status);
  sessionStorage.clear();
});
afterEach(cleanup);
describe("Android folder controls", () => {
  it("provides the grant button and explains the real Android picker flow", async () => {
    render(<AndroidFolderSettings />);
    expect(screen.getByRole("button", { name: "Grant folder access" })).toBeInTheDocument();
    expect(screen.getByText(/Use this folder/)).toBeInTheDocument();
    expect(screen.getByText("Missing")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("write access is missing");
    mock.connect.mockResolvedValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Grant folder access" }));
    await waitFor(() => expect(mock.connect).toHaveBeenCalledOnce());
    expect(await screen.findByText(/Selection cancelled/)).toBeInTheDocument();
  });
  it("keeps the exact picker error visible rather than relying only on a transient toast", async () => {
    mock.connect.mockRejectedValue(
      Error("Open Android folder picker: system Files app is unavailable"),
    );
    render(<AndroidFolderSettings />);
    fireEvent.click(screen.getByRole("button", { name: "Grant folder access" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("system Files app is unavailable"),
    );
  });
  it("can test and retry the existing selection without opening the picker", async () => {
    mock.retry.mockResolvedValue(undefined);
    render(<AndroidFolderSettings />);
    fireEvent.click(screen.getByRole("button", { name: "Test access & retry save" }));
    expect(
      await screen.findByText("Folder access verified and pending changes saved."),
    ).toBeInTheDocument();
    expect(mock.retry).toHaveBeenCalledOnce();
    expect(mock.connect).not.toHaveBeenCalled();
  });
  it("shows selected-folder failure instead of telling the user that no folder is selected", async () => {
    render(<AndroidFolderPrompt loaded />);
    expect(screen.getByText("Notes folder needs attention")).toBeInTheDocument();
    expect(
      screen.queryByText("Choose a notes folder for files you control."),
    ).not.toBeInTheDocument();
    act(() =>
      window.dispatchEvent(
        new CustomEvent("vellum:folder-connect-error", {
          detail: "Test read-back probe.bak: failed",
        }),
      ),
    );
    expect(screen.getByText("Test read-back probe.bak: failed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss folder reminder" }));
    expect(screen.queryByRole("button", { name: "Grant folder access" })).not.toBeInTheDocument();
  });
});
