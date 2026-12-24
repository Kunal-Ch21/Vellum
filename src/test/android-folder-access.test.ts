/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CONFIG, normalizeBoard } from "@/lib/board-helpers";
import { planDirectory, emptyTree, type TreePlan } from "@/lib/directory-workspace";
const platform = vi.hoisted(() => ({ value: "android" }));
vi.mock("@capacitor/core", () => ({
  Capacitor: {
    getPlatform: () => platform.value,
    isNativePlatform: () => platform.value === "android",
  },
  registerPlugin: () => ({}),
}));
const folder = "content://com.android.externalstorage.documents/tree/primary%3ADocuments%2FVellum";
let selected: string | null,
  candidate: string | null,
  access: boolean,
  probeError: string | null,
  writeError: string | null;
let disk: Map<string, string>, calls: string[], recovery: unknown;
let commitError: string | null;
function status() {
  return {
    folder: candidate ?? selected,
    available: access && !!(candidate ?? selected),
    persisted: access,
    readGranted: access,
    writeGranted: access,
    displayName: "Vellum",
    provider: "com.android.externalstorage.documents",
    ...(!access
      ? { error: "Check saved read/write grant: SecurityException: write access is missing" }
      : {}),
  };
}
const invoke = vi.fn(async (action: string, data?: unknown): Promise<unknown> => {
  calls.push(action);
  if (action === "status") return status();
  if (action === "choose") {
    candidate = folder;
    return { ...status(), folder };
  }
  if (action === "probeFolder")
    return {
      ...status(),
      available: access && !probeError,
      probePassed: access && !probeError,
      ...(probeError ? { error: probeError } : {}),
    };
  if (action === "commitFolder") {
    if (commitError) throw Error(commitError);
    selected = candidate;
    candidate = null;
    return;
  }
  if (action === "cancelFolder") {
    candidate = null;
    return;
  }
  if (action === "readTree")
    return { files: [...disk].map(([path, text]) => ({ path, text })), directories: [] };
  if (action === "read") return { empty: true };
  if (action === "readRecovery") return recovery;
  if (action === "writeRecovery") {
    recovery = structuredClone(data);
    return;
  }
  if (action === "preserve") return;
  if (action === "writeTree") {
    if (writeError) throw Error(writeError);
    const plan = data as TreePlan;
    for (const f of [...plan.writes, ...plan.remove])
      if ((disk.get(f.path) ?? null) !== f.expected)
        throw Error("A note changed outside Vellum. Reconnect before saving.");
    for (const f of plan.writes) disk.set(f.path, f.text);
    for (const f of plan.remove) disk.delete(f.path);
    return;
  }
  throw Error("Unexpected test operation " + action);
});
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  platform.value = "android";
  selected = folder;
  candidate = null;
  access = true;
  probeError = null;
  writeError = null;
  disk = new Map();
  calls = [];
  recovery = null;
  commitError = null;
  invoke.mockClear();
  localStorage.clear();
  window.vellumFiles = { invoke };
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  delete window.vellumFiles;
});
const payload = () => ({ version: "v6", board: normalizeBoard({}), config: DEFAULT_CONFIG });
describe("Android folder access and transactional connection", () => {
  it("treats an empty native folder as empty, including the Capacitor empty sentinel", async () => {
    const api = await import("@/lib/workspace-folder");
    await api.initializeFolder();
    expect(await api.readFolder()).toBeNull();
    await api.writeFolder(payload());
    expect(disk.has(".vellum/workspace.json")).toBe(true);
    expect(api.getFolderStatus().available).toBe(true);
  });
  it("initializes a saved empty folder on startup instead of marking it unavailable", async () => {
    const { storage } = await import("@/lib/storage");
    await storage.initialize();
    expect(storage.folderStatus().available).toBe(true);
    expect(disk.has(".vellum/workspace.json")).toBe(true);
  });
  it("does not treat picker cancellation or an empty bridge response as a folder", async () => {
    const api = await import("@/lib/workspace-folder");
    await api.initializeFolder();
    invoke.mockImplementationOnce(async () => ({ cancelled: true }));
    expect(await api.chooseFolder()).toBeNull();
    invoke.mockImplementationOnce(async () => ({}));
    expect(await api.chooseFolder()).toBeNull();
    expect(calls).not.toContain("commitFolder");
    expect(api.getFolderStatus().folder).toBe(folder);
  });
  it("requires a successful access test before reading or committing a selected folder", async () => {
    const api = await import("@/lib/workspace-folder");
    await api.initializeFolder();
    probeError = "Test write probe.bak: SecurityException: read-only provider";
    await expect(api.chooseFolder()).rejects.toThrow(probeError);
    expect(calls).toContain("cancelFolder");
    expect(calls).not.toContain("commitFolder");
    expect(calls).not.toContain("readTree");
    expect(selected).toBe(folder);
  });
  it("keeps a verified new selection staged until its workspace save finishes", async () => {
    selected = null;
    const api = await import("@/lib/workspace-folder");
    await api.initializeFolder();
    const chosen = await api.chooseFolder();
    expect(chosen?.folder).toBe(folder);
    expect(selected).toBeNull();
    expect(calls).not.toContain("commitFolder");
    await api.writeFolder(payload());
    await api.finishAndroidFolder(true);
    expect(calls.indexOf("writeTree")).toBeLessThan(calls.indexOf("commitFolder"));
    expect(selected).toBe(folder);
  });
  it("retains the original failed operation rather than replacing it with generic reconnect", async () => {
    const api = await import("@/lib/workspace-folder");
    await api.initializeFolder();
    await api.readFolder();
    writeError = "Verify .vellum/recovery/abc.bak: FileNotFoundException";
    await expect(api.writeFolder(payload())).rejects.toThrow(writeError);
    await expect(api.writeFolder(payload())).rejects.toThrow(writeError);
    expect(api.getFolderStatus().error).toBe(writeError);
    expect(calls.filter((x) => x === "writeTree")).toHaveLength(1);
    await api.checkAndroidFolder();
    expect(api.getFolderStatus().available).toBe(false);
    expect(api.getFolderStatus().error).toBe(writeError);
  });
  it("an explicit tested retry can recover a transient failure without asking again", async () => {
    const { storage } = await import("@/lib/storage");
    await storage.initialize();
    writeError = "Write note: transient provider failure";
    storage.saveBoard(normalizeBoard({}));
    await expect(storage.settled()).rejects.toThrow(writeError);
    writeError = null;
    await storage.retryAndroidFolder();
    expect(calls).toContain("probeFolder");
    expect(calls).not.toContain("choose");
    expect(storage.folderStatus().available).toBe(true);
    expect(storage.folderStatus().error).toBeUndefined();
  });
  it("retry never force-overwrites an externally modified workspace", async () => {
    const { storage } = await import("@/lib/storage");
    await storage.initialize();
    const external = disk.get(".vellum/workspace.json")! + " ";
    disk.set(".vellum/workspace.json", external);
    storage.saveConfig({ ...DEFAULT_CONFIG, layout: "canvas" });
    await storage.settled().catch(() => {});
    await expect(storage.retryAndroidFolder()).rejects.toThrow("changed outside Vellum");
    expect(disk.get(".vellum/workspace.json")).toBe(external);
  });
  it("failed initialization does not commit a newly chosen folder", async () => {
    selected = null;
    const { storage } = await import("@/lib/storage");
    await storage.initialize();
    writeError = "Create .vellum: provider refused";
    await expect(storage.connectFolder()).rejects.toThrow(writeError);
    expect(calls).toContain("cancelFolder");
    expect(calls).not.toContain("commitFolder");
    expect(selected).toBeNull();
    expect(storage.folderStatus().folder).toBeNull();
  });
  it("restores previous on-device recovery if persisting the new selection fails", async () => {
    selected = null;
    recovery = payload();
    const { storage } = await import("@/lib/storage");
    await storage.initialize();
    const target = planDirectory(
      { board: normalizeBoard({}), config: { ...DEFAULT_CONFIG, layout: "canvas" } },
      emptyTree(),
    );
    for (const file of target.plan.writes) disk.set(file.path, file.text);
    commitError = "Save folder selection: failed";
    await expect(storage.connectFolder()).rejects.toThrow(commitError);
    expect(selected).toBeNull();
    expect((recovery as { config: { layout: unknown } }).config.layout).toBe(DEFAULT_CONFIG.layout);
    expect(storage.folderStatus().folder).toBeNull();
  });
  it("does not enable Android diagnostics on the website or desktop", async () => {
    platform.value = "web";
    const api = await import("@/lib/workspace-folder");
    await expect(api.checkAndroidFolder(true)).rejects.toThrow("only available in the Android app");
    expect(calls).toEqual([]);
  });
});
