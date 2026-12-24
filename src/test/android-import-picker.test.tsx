/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const platform = vi.hoisted(() => ({ android: true }));
vi.mock("@/lib/android-storage", () => ({ isAndroidApp: () => platform.android }));
vi.mock("@/lib/native-ui", () => ({ hasNativeUI: () => platform.android }));
vi.mock("@/lib/demo-board", () => ({ isDemo: () => false }));
vi.mock("@/components/site/SoundToggle", () => ({ SoundToggle: () => null }));
import { TopBar } from "@/components/board/TopBar";
function setup() {
  const onImport = vi.fn().mockResolvedValue(undefined),
    noop = () => {};
  render(
    <TopBar
      search=""
      onSearch={noop}
      priority=""
      onPriority={noop}
      status=""
      onStatus={noop}
      tagFilter={[]}
      onTagFilter={noop}
      allTags={[]}
      onAddTask={noop}
      onSettings={noop}
      onTrash={noop}
      onHelp={noop}
      onExport={noop}
      onImport={onImport}
      trashCount={0}
      tasks={[]}
      onOpenTask={noop}
    />,
  );
  return {
    input: screen.getByLabelText("Choose Vellum files to import") as HTMLInputElement,
    onImport,
  };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  platform.android = true;
});
describe("Android document selection", () => {
  it("does not set an accept filter that greys out unknown .nlm/.vlm MIME types", () => {
    const { input } = setup();
    expect(input).not.toHaveAttribute("accept");
    expect(input.multiple).toBe(true);
    expect(input.disabled).toBe(false);
  });
  it("opens the unfiltered file chooser from the import button", () => {
    const { input } = setup();
    const click = vi.spyOn(input, "click");
    fireEvent.click(screen.getByTitle("Import .nlm notes or .vlm packages (adds content)"));
    expect(click).toHaveBeenCalledOnce();
  });
  it.each([
    "application/octet-stream",
    "text/plain",
    "application/json",
    "application/vnd.vellum.note",
    "",
  ])("passes a selected .nlm through unchanged when the provider reports %s", async (type) => {
    const { input, onImport } = setup();
    const file = new File(['{"format":"vellum-note","version":1}'], "My note.nlm", { type });
    fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(onImport).toHaveBeenCalledExactlyOnceWith(file));
    expect(input.value).toBe("");
  });
  it("keeps multi-file import sequential and allows the same file to be picked again", async () => {
    const { input, onImport } = setup();
    const files = [
      new File(["one"], "First.nlm", { type: "application/octet-stream" }),
      new File(["two"], "Second.vlm", { type: "" }),
    ];
    fireEvent.change(input, { target: { files } });
    await waitFor(() => expect(onImport).toHaveBeenCalledTimes(2));
    expect(onImport.mock.calls.map((x) => x[0])).toEqual(files);
    fireEvent.change(input, { target: { files: [files[0]] } });
    await waitFor(() => expect(onImport).toHaveBeenCalledTimes(3));
    expect(onImport.mock.calls[2]![0]).toBe(files[0]);
  });
  it("does nothing when selection is cancelled", async () => {
    const { input, onImport } = setup();
    fireEvent.change(input, { target: { files: [] } });
    await Promise.resolve();
    expect(onImport).not.toHaveBeenCalled();
  });
  it("leaves the Windows/browser filter unchanged", () => {
    platform.android = false;
    const { input } = setup();
    expect(input.accept).toBe(
      ".nlm,.vlm,.json,application/vnd.vellum.note,application/vnd.vellum.workspace,application/json",
    );
  });
});
