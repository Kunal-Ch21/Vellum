/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { isAndroidApp } from "./android-storage";
import { normalizeConfig } from "./board-helpers";
import { validateImport } from "./import-validate";
import {
  META,
  emptyTree,
  readDirectory,
  planDirectory,
  type TreeSnapshot,
  type TreePlan,
} from "./directory-workspace";
import { Capacitor, registerPlugin } from "@capacitor/core";
interface FolderHandle {
  name: string;
  kind?: string;
  values: () => AsyncIterableIterator<
    FolderHandle & { kind: string; getFile: () => Promise<File> }
  >;
  getDirectoryHandle: (name: string, options?: { create: boolean }) => Promise<FolderHandle>;
  removeEntry: (name: string, options?: { recursive: boolean }) => Promise<void>;
  queryPermission: (o: { mode: string }) => Promise<string>;
  requestPermission: (o: { mode: string }) => Promise<string>;
  getFileHandle: (
    n: string,
    o?: { create: boolean },
  ) => Promise<{
    getFile: () => Promise<File>;
    createWritable: () => Promise<{
      write: (v: string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}
export interface UpdateState {
  phase: string;
  automatic?: boolean;
  version?: string;
  build?: number;
  message?: string;
  releaseVersion?: string;
  releaseBuild?: number;
  totalBytes?: number;
  downloadedBytes?: number;
}
export interface FolderStatus {
  folder: string | null;
  available: boolean;
  displayName?: string;
  provider?: string;
  readGranted?: boolean;
  writeGranted?: boolean;
  persisted?: boolean;
  canCreate?: boolean;
  probePassed?: boolean;
  testedAt?: number;
  stage?: string;
  error?: string | undefined;
}
export interface WorkspacePayload {
  savedAt?: number;
  folderPending?: boolean;
  folderName?: string | null;
  version: string;
  board: unknown;
  config: unknown;
}
interface NativeFiles {
  onOpen?: (callback: () => void) => () => void;
  invoke: (action: string, data?: unknown) => Promise<unknown>;
}
declare global {
  interface Window {
    vellumFiles?: NativeFiles;
    vellumUpdates?: { invoke: (action: string) => Promise<UpdateState> };
    showDirectoryPicker?: () => Promise<FolderHandle>;
  }
}
const native = Capacitor.isNativePlatform()
  ? registerPlugin<{ invoke: (options: { action: string; data?: unknown }) => Promise<unknown> }>(
      "VellumFiles",
    )
  : null;
let handle: FolderHandle | null = null;
let diskTree: TreeSnapshot = emptyTree();
let folderStatus: FolderStatus = { folder: null, available: false };
function metadata<T = unknown>(mode: "get" | "put", value?: unknown, key = "folder"): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("vellum-file-grants", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("grants");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction("grants", mode === "get" ? "readonly" : "readwrite"),
        s = tx.objectStore("grants"),
        r = mode === "get" ? s.get(key) : s.put(value, key);
      r.onsuccess = () => resolve(r.result as T);
      r.onerror = () => reject(r.error);
      tx.oncomplete = () => db.close();
    };
  });
}
const bridge = () => {
  const api =
    window.vellumFiles ??
    (native
      ? { invoke: (action: string, data?: unknown) => native.invoke({ action, data }) }
      : null);
  // Native/IPC is an untyped trust boundary; callers name the expected response.
  return api
    ? {
        invoke: <T = unknown>(action: string, data?: unknown) =>
          api.invoke(action, data) as Promise<T>,
      }
    : null;
};
export async function initializeFolder() {
  const api = bridge();
  if (api) folderStatus = await api.invoke<FolderStatus>("status");
  else {
    handle = await metadata<FolderHandle | null>("get").catch(() => null);
    if (handle)
      folderStatus = {
        folder: handle.name,
        available: (await handle.queryPermission({ mode: "readwrite" })) === "granted",
      };
  }
  folderChanged();
  return folderStatus;
}
export const getFolderStatus = () => folderStatus;
function folderChanged() {
  if (isAndroidApp()) window.dispatchEvent(new Event("vellum:folder-status"));
}
export const markFolderUnavailable = (error?: unknown) => {
  folderStatus.available = false;
  if (isAndroidApp() && error && !folderStatus.error)
    folderStatus.error = error instanceof Error ? error.message : String(error);
  folderChanged();
};
export async function checkAndroidFolder(probe = false) {
  if (!isAndroidApp()) throw Error("Folder diagnostics are only available in the Android app.");
  const api = bridge();
  if (!api)
    throw Error("Android folder bridge is unavailable. Open the installed APK, not the website.");
  const previous = { ...folderStatus };
  try {
    const status: FolderStatus = await api.invoke<FolderStatus>(probe ? "probeFolder" : "status");
    // A successful grant check must not erase a workspace conflict or failed write.
    folderStatus = {
      ...status,
      available: status.available && previous.available,
      error: previous.error ?? status.error,
    };
    if (probe && status.available) folderStatus = { ...status, error: previous.error };
    folderChanged();
    return { ...folderStatus };
  } catch (error) {
    markFolderUnavailable(error);
    throw error;
  }
}
let androidSelection: { status: FolderStatus; tree: TreeSnapshot } | null = null;
export async function finishAndroidFolder(commit: boolean) {
  const saved = androidSelection;
  if (!saved) return;
  if (commit) await bridge()!.invoke("commitFolder");
  else {
    await bridge()!.invoke("cancelFolder");
    folderStatus = saved.status;
    diskTree = saved.tree;
  }
  androidSelection = null;
  folderChanged();
}
export async function chooseFolder(): Promise<{
  folder: string;
  existing: WorkspacePayload | null;
} | null> {
  const api = bridge();
  if (api) {
    const previousStatus = { ...folderStatus },
      previousTree = diskTree;
    const r = await api.invoke<{
      cancelled?: boolean;
      folder: string;
      existing?: WorkspacePayload | null;
    } | null>("choose");
    if (!r || r.cancelled || !r.folder) return null;
    try {
      if (isAndroidApp()) {
        androidSelection = { status: previousStatus, tree: previousTree };
        const status: FolderStatus = await api.invoke<FolderStatus>("probeFolder");
        folderStatus = { ...status };
        if (!status.available || !status.probePassed)
          throw Error(status.error ?? "Folder access test was not confirmed by Android.");
      } else folderStatus = { folder: r.folder, available: true };
      r.existing = await readFolder();
      if (!isAndroidApp()) await api.invoke("commitFolder");
      folderChanged();
      return { folder: r.folder, existing: r.existing ?? null };
    } catch (e) {
      await api.invoke("cancelFolder").catch(() => {});
      androidSelection = null;
      folderStatus = previousStatus;
      diskTree = previousTree;
      if (isAndroidApp()) {
        // Preserve the attempted folder's failure for the UI, not a fake success.
        window.dispatchEvent(
          new CustomEvent("vellum:folder-connect-error", {
            detail: e instanceof Error ? e.message : String(e),
          }),
        );
        folderChanged();
      }
      throw e;
    }
  }
  if (!window.showDirectoryPicker)
    throw Error(
      "Folder access is not supported in this browser. Use the desktop app or a browser with the system folder picker.",
    );
  const chosen = await window.showDirectoryPicker();
  if ((await chosen.requestPermission({ mode: "readwrite" })) !== "granted")
    throw Error("Folder access was not granted.");
  const previous = handle,
    previousTree = diskTree;
  handle = chosen;
  const previousStatus = { ...folderStatus };
  folderStatus = { folder: chosen.name, available: true };
  let existing: WorkspacePayload | null = null;
  try {
    existing = await readFolder();
    if (existing && (!existing.board || !existing.config))
      throw Error("Unrecognized workspace file. Choose another folder.");
    await metadata("put", handle);
    folderStatus = { folder: handle.name, available: true };
    return { folder: handle.name, existing };
  } catch (e) {
    handle = previous;
    diskTree = previousTree;
    folderStatus = previousStatus;
    throw e;
  }
}
export async function preserveBeforeSwitch(payload: WorkspacePayload) {
  const api = bridge();
  if (api) {
    await api.invoke("preserve", payload);
    return;
  }
  if (!handle) throw Error("Reconnect your notes folder.");
  const file = await handle.getFileHandle(
      "Vellum-before-switch-" + Date.now() + ".workspace.json",
      {
        create: true,
      },
    ),
    writer = await file.createWritable();
  await writer.write(JSON.stringify(payload));
  await writer.close();
}
async function directoryAt(path: string, create = false) {
  if (!handle) throw Error("Reconnect your notes folder.");
  let dir = handle;
  for (const name of path.split("/").filter(Boolean))
    dir = await dir.getDirectoryHandle(name, { create });
  return dir;
}
async function browserTree(): Promise<TreeSnapshot> {
  const tree: TreeSnapshot = emptyTree();
  let total = 0;
  const file = async (dir: FolderHandle, name: string, path: string) => {
    const f = await (await dir.getFileHandle(name)).getFile();
    if (
      f.size > 32 * 1024 * 1024 ||
      (total += f.size) > 128 * 1024 * 1024 ||
      tree.files.length >= 10000
    )
      throw Error("Notes directory exceeds safe loading limits.");
    tree.files.push({ path, text: await f.text() });
  };
  const scan = async (dir: FolderHandle, prefix: string) => {
    for await (const e of dir.values()) {
      if (e.kind === "file" && /\.nlm$/i.test(e.name)) await file(dir, e.name, prefix + e.name);
    }
  };
  if (!handle) return tree;
  await scan(handle, "");
  for await (const e of handle.values()) {
    if (e.kind === "directory" && !e.name.startsWith(".")) {
      tree.directories.push(e.name);
      await scan(e, e.name + "/");
    }
  }
  try {
    const meta = await directoryAt(".vellum");
    await file(meta, "workspace.json", META);
    try {
      await scan(await directoryAt(".vellum/trash"), ".vellum/trash/");
    } catch (e) {
      if ((e as DOMException).name !== "NotFoundError") throw e;
    }
  } catch (e) {
    if ((e as DOMException).name !== "NotFoundError") throw e;
  }
  return tree;
}
async function browserWrite(plan: TreePlan) {
  const current = async (path: string) => {
    try {
      const i = path.lastIndexOf("/"),
        dir = await directoryAt(path.slice(0, i < 0 ? 0 : i));
      return await (await (await dir.getFileHandle(path.slice(i + 1))).getFile()).text();
    } catch (e) {
      if ((e as DOMException).name === "NotFoundError") return null;
      throw e;
    }
  };
  for (const f of [...plan.writes, ...plan.remove])
    if ((await current(f.path)) !== ("expected" in f ? f.expected : null))
      throw Error(
        "A note was changed outside Vellum. Reconnect the folder before saving; your edits remain in recovery storage.",
      );
  for (const p of plan.directories) await directoryAt(p, true);
  for (const f of [...plan.writes, ...plan.remove])
    if (f.expected !== null) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(f.path));
      const key = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(
        "",
      );
      const recovery = await directoryAt(".vellum/recovery", true),
        h = await recovery.getFileHandle(key + ".bak", { create: true }),
        w = await h.createWritable();
      await w.write(f.expected);
      await w.close();
    }
  for (const f of plan.writes) {
    const i = f.path.lastIndexOf("/"),
      dir = await directoryAt(f.path.slice(0, i < 0 ? 0 : i), true),
      h = await dir.getFileHandle(f.path.slice(i + 1), { create: true }),
      w = await h.createWritable();
    await w.write(f.text);
    await w.close();
  }
  for (const f of plan.remove) {
    if ((await current(f.path)) !== f.expected)
      throw Error("A note changed during saving. Original retained.");
    const i = f.path.lastIndexOf("/"),
      dir = await directoryAt(f.path.slice(0, i < 0 ? 0 : i));
    await dir.removeEntry(f.path.slice(i + 1));
  }
  for (const p of plan.removeDirectories)
    try {
      await handle?.removeEntry(p);
    } catch {
      /* Optional browser capability or preference storage is unavailable; retain the current state. */
    } // Never recursively remove user directories.
}
export async function readFolder(): Promise<WorkspacePayload | null> {
  const api = bridge();
  diskTree = api ? await api.invoke<TreeSnapshot>("readTree") : await browserTree();
  if (diskTree.files.some((f) => f.path === META || /\.nlm$/i.test(f.path)))
    return readDirectory(diskTree);
  let legacy: WorkspacePayload | null = null;
  if (api) {
    legacy = await api.invoke<WorkspacePayload | null>("read");
    if (isAndroidApp() && (legacy as unknown as { empty?: boolean })?.empty) legacy = null;
  } else if (handle)
    for (const name of ["Vellum.workspace.json", "Vellum.vlm"]) {
      try {
        legacy = JSON.parse(await (await (await handle.getFileHandle(name)).getFile()).text());
        break;
      } catch (e) {
        if ((e as DOMException).name !== "NotFoundError") throw e;
      }
    }
  if (legacy) {
    const result = validateImport(JSON.stringify(legacy), true);
    if (!result.ok || !result.board || !result.config)
      throw Error("Legacy workspace is unreadable. The original has not been changed.");
    const migrated = {
      version: "v6",
      board: result.board,
      config: normalizeConfig({ ...result.config, ...(legacy.config as object) }),
    };
    await performWriteFolder(migrated);
    return migrated;
  } // Original legacy file is retained unchanged.
  return null;
}
async function performWriteFolder(payload: WorkspacePayload) {
  if (!folderStatus.folder && !handle) return;
  if (!folderStatus.available)
    throw Error(
      isAndroidApp()
        ? (folderStatus.error ??
            "Folder access is not verified. Tap Grant folder access inside Vellum Settings. Device recovery is separate.")
        : "Reconnect your notes folder before saving. Changes remain in recovery storage.",
    );
  const api = bridge();
  try {
    const { plan, snapshot } = planDirectory(
      payload as { board: import("@/types/board").Board; config: import("@/types/board").Config },
      diskTree,
    );
    if (api) await api.invoke("writeTree", plan);
    else await browserWrite(plan);
    diskTree = snapshot;
    folderStatus.available = true;
    if (isAndroidApp()) {
      delete folderStatus.error;
      folderChanged();
    }
  } catch (e) {
    if (isAndroidApp()) markFolderUnavailable(e);
    else folderStatus.available = false;
    window.dispatchEvent(new Event("vellum:folder-unavailable"));
    throw e;
  }
}
interface OriginalFileHandle {
  name: string;
  getFile: () => Promise<File>;
  requestPermission: (options: { mode: string }) => Promise<string>;
}
export interface OriginalLink {
  id: string;
  name: string;
}
export interface OriginalPreview {
  name: string;
  kind: string;
  text: string;
}
export function originalFile(action: "pickFile", id?: string): Promise<OriginalLink | null>;
export function originalFile(action: "filePreview", id?: string): Promise<OriginalPreview>;
export function originalFile(action: "reveal", id?: string): Promise<unknown>;
export function originalFile(action: "openAssociated", id?: string): Promise<OriginalLink | null>;
export async function originalFile(
  action: "pickFile" | "filePreview" | "reveal" | "openAssociated",
  id?: string,
) {
  const api = bridge();
  if (!api) {
    if (action === "openAssociated") return null;
    if (action === "reveal")
      throw Error(
        "Browsers cannot reveal originals in the system file manager. Use the native app.",
      );
    const browser = window as typeof window & {
      showOpenFilePicker?: () => Promise<OriginalFileHandle[]>;
    };
    if (action === "pickFile") {
      if (!browser.showOpenFilePicker)
        throw Error("This browser does not support live original-file links. Use the native app.");
      const picks = await browser.showOpenFilePicker(),
        handle = picks[0];
      if (!handle) return null;
      const key = id || crypto.randomUUID();
      await metadata("put", handle, "file-" + key);
      return { id: key, name: handle.name };
    }
    const fileHandle = await metadata<OriginalFileHandle | null>("get", undefined, "file-" + id);
    if (!fileHandle) throw Error("File permission missing; link the original again.");
    if ((await fileHandle.requestPermission({ mode: "read" })) !== "granted")
      throw Error("File access was not granted.");
    const file: File = await fileHandle.getFile();
    if (file.size > 4 * 1024 * 1024)
      return {
        name: file.name,
        kind: "unsupported",
        text: "This original is too large to preview. It has not been copied.",
      };
    if (/^image\/(png|jpeg|gif|webp)$/.test(file.type)) {
      const data = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(r.error);
        r.readAsDataURL(file);
      });
      return { name: file.name, kind: "image", text: data };
    }
    if (file.type.startsWith("text/") || /\.(md|txt|json|vlm|nlm|csv)$/i.test(file.name))
      return { name: file.name, kind: "text", text: await file.text() };
    return {
      name: file.name,
      kind: "unsupported",
      text: "No safe preview for this original file type.",
    };
  }
  return api.invoke(action, id);
}

let folderWrites: Promise<void> = Promise.resolve();
export function writeFolder(payload: WorkspacePayload) {
  folderWrites = folderWrites.catch(() => {}).then(() => performWriteFolder(payload));
  return folderWrites;
}
const nativeUpdates = Capacitor.isNativePlatform()
  ? registerPlugin<{ invoke: (options: { action: string }) => Promise<UpdateState> }>(
      "VellumUpdates",
    )
  : null;
export const updateBridge = () =>
  window.vellumUpdates ??
  (nativeUpdates ? { invoke: (action: string) => nativeUpdates.invoke({ action }) } : null);
