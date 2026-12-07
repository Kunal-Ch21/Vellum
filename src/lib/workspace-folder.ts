/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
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
export interface FolderStatus {
  folder: string | null;
  available: boolean;
}
export interface WorkspacePayload {
  version: string;
  board: unknown;
  config: unknown;
}
interface NativeFiles {
  onOpen?: (callback: () => void) => () => void;
  invoke: (action: string, data?: unknown) => Promise<any>;
}
declare global {
  interface Window {
    vellumFiles?: NativeFiles;
    vellumUpdates?: { invoke: (action: string) => Promise<any> };
    showDirectoryPicker?: () => Promise<FolderHandle>;
  }
}
const native = Capacitor.isNativePlatform() ? registerPlugin<NativeFiles>("VellumFiles") : null;
let handle: FolderHandle | null = null;
let diskTree: TreeSnapshot = emptyTree();
let folderStatus: FolderStatus = { folder: null, available: false };
function metadata(mode: "get" | "put", value?: unknown, key = "folder"): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("vellum-file-grants", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("grants");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction("grants", mode === "get" ? "readonly" : "readwrite"),
        s = tx.objectStore("grants"),
        r = mode === "get" ? s.get(key) : s.put(value, key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      tx.oncomplete = () => db.close();
    };
  });
}
const bridge = () =>
  window.vellumFiles ??
  (native
    ? { invoke: (action: string, data?: unknown) => native.invoke({ action, data } as never) }
    : null);
export async function initializeFolder() {
  const api = bridge();
  if (api) folderStatus = await api.invoke("status");
  else {
    handle = await metadata("get").catch(() => null);
    if (handle)
      folderStatus = {
        folder: handle.name,
        available: (await handle.queryPermission({ mode: "readwrite" })) === "granted",
      };
  }
  return folderStatus;
}
export const getFolderStatus = () => folderStatus;
export const markFolderUnavailable = () => {
  folderStatus.available = false;
};
export async function chooseFolder(): Promise<{
  folder: string;
  existing: WorkspacePayload | null;
} | null> {
  const api = bridge();
  if (api) {
    const previousStatus = { ...folderStatus },
      previousTree = diskTree;
    const r = await api.invoke("choose");
    if (!r) return null;
    try {
      folderStatus = { folder: r.folder, available: true };
      r.existing = await readFolder();
      await api.invoke("commitFolder");
      return r;
    } catch (e) {
      await api.invoke("cancelFolder").catch(() => {});
      folderStatus = previousStatus;
      diskTree = previousTree;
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
    } catch {} // Never recursively remove user directories.
}
export async function readFolder(): Promise<WorkspacePayload | null> {
  const api = bridge();
  diskTree = api ? await api.invoke("readTree") : await browserTree();
  if (diskTree.files.some((f) => f.path === META || /\.nlm$/i.test(f.path)))
    return readDirectory(diskTree);
  let legacy: WorkspacePayload | null = null;
  if (api) legacy = await api.invoke("read");
  else if (handle)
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
    throw Error("Reconnect your notes folder before saving. Changes remain in recovery storage.");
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
  } catch (e) {
    folderStatus.available = false;
    window.dispatchEvent(new Event("vellum:folder-unavailable"));
    throw e;
  }
}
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
    const browser = window as typeof window & { showOpenFilePicker?: () => Promise<any[]> };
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
    const fileHandle = await metadata("get", undefined, "file-" + id);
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
  ? registerPlugin<{ invoke: (options: { action: string }) => Promise<any> }>("VellumUpdates")
  : null;
export const updateBridge = () =>
  window.vellumUpdates ??
  (nativeUpdates ? { invoke: (action: string) => nativeUpdates.invoke({ action }) } : null);
