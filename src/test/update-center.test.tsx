/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
const mock = vi.hoisted(() => ({ invoke: vi.fn(), settled: vi.fn() }));
vi.mock("@/lib/workspace-folder", () => ({ updateBridge: () => ({ invoke: mock.invoke }) }));
vi.mock("@/lib/storage", () => ({ storage: { settled: mock.settled } }));
vi.mock("@/lib/android-storage", () => ({ isAndroidApp: () => false }));
import { UpdateCenter, requestUpdate } from "@/components/board/UpdateCenter";
import { canvasCardSize } from "@/lib/board-helpers";
beforeEach(() => {
  mock.invoke.mockReset();
  mock.settled.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("launch update notification", () => {
  it("does not check or pop up when automatic checks are disabled", async () => {
    mock.invoke.mockResolvedValue({ phase: "idle", automatic: false });
    render(<UpdateCenter />);
    await waitFor(() => expect(mock.invoke).toHaveBeenCalledWith("status"));
    expect(mock.invoke).not.toHaveBeenCalledWith("check");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("checks on launch, offers available update once, and respects Later", async () => {
    mock.invoke.mockImplementation(async (a: string) =>
      a === "check"
        ? { phase: "available", automatic: true, releaseVersion: "1.5.0", releaseBuild: 2026120517 }
        : { phase: "idle", automatic: true },
    );
    render(<UpdateCenter />);
    await screen.findByRole("dialog");
    expect(mock.invoke.mock.calls.filter((c) => c[0] === "check")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it.each(["current", "error"])("does not interrupt launch for %s", async (phase) => {
    mock.invoke.mockImplementation(async (a: string) =>
      a === "check" ? { phase, automatic: true } : { phase: "idle", automatic: true },
    );
    render(<UpdateCenter />);
    await waitFor(() => expect(mock.invoke).toHaveBeenCalledWith("check"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("allows an explicit check while auto is off, saves and displays real download telemetry", async () => {
    let phase = "idle";
    let finish: (s: unknown) => void = () => {};
    mock.invoke.mockImplementation((a: string) => {
      if (a === "check") {
        phase = "available";
        return Promise.resolve({ phase, automatic: false });
      }
      if (a === "install") {
        phase = "downloading";
        return new Promise((resolve) => {
          finish = resolve;
        });
      }
      return Promise.resolve({
        phase,
        automatic: false,
        downloadedBytes: 2500000,
        totalBytes: 10000000,
        message: "Downloading update…",
      });
    });
    render(<UpdateCenter />);
    await waitFor(() => expect(mock.invoke).toHaveBeenCalledWith("status"));
    requestUpdate("check");
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: "Update now" }));
    await waitFor(() => expect(mock.settled).toHaveBeenCalled());
    await waitFor(
      () => expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25"),
      { timeout: 1500 },
    );
    expect(screen.getByLabelText("Update stages")).toHaveTextContent("Extract & update");
    finish({ phase: "launching", message: "Starting extraction and update…" });
  });
});
describe("finite readable Canvas dimensions", () => {
  it("clamps tiny/oversized cards on both platforms", () => {
    expect(canvasCardSize(1, 1)).toEqual({ width: 248, height: 248 });
    expect(canvasCardSize(undefined, undefined)).toEqual({ width: 248, height: 248 });
    expect(canvasCardSize(400, 350)).toEqual({ width: 400, height: 350 });
    expect(canvasCardSize(9999, 9999)).toEqual({ width: 480, height: 560 });
    expect(canvasCardSize(100, 100, true)).toEqual({ width: 248, height: 248 });
    expect(canvasCardSize(undefined, undefined, true)).toEqual({ width: 248, height: 248 });
  });
});
