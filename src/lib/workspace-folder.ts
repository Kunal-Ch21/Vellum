import { Capacitor, registerPlugin } from "@capacitor/core";
interface FolderHandle {
  name: string;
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
    const r = await api.invoke("choose");
    if (r) folderStatus = { folder: r.folder, available: true };
    return r;
  }
  if (!window.showDirectoryPicker)
    throw Error(
      "Folder access is not supported in this browser. Use the desktop app or a browser with the system folder picker.",
    );
  const chosen = await window.showDirectoryPicker();
  if ((await chosen.requestPermission({ mode: "readwrite" })) !== "granted")
    throw Error("Folder access was not granted.");
  const previous = handle;
  handle = chosen;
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
export async function readFolder(): Promise<WorkspacePayload | null> {
  const api = bridge();
  if (api) return api.invoke("read");
  if (!handle) return null;
  for (const name of ["Vellum.workspace.json", "Vellum.vlm"]) {
    try {
      return JSON.parse(await (await (await handle.getFileHandle(name)).getFile()).text());
    } catch (e) {
      if ((e as DOMException).name !== "NotFoundError") throw e;
    }
  }
  return null;
}
async function performWriteFolder(payload: WorkspacePayload) {
  if (!folderStatus.folder) return;
  if (!folderStatus.available)
    throw Error(
      "Reconnect your notes folder before saving to it. Changes are retained in the recovery cache.",
    );
  const api = bridge();
  try {
    if (api) await api.invoke("write", payload);
    else {
      if (!handle) throw Error("Reconnect your notes folder.");
      try {
        const old = await (await handle.getFileHandle("Vellum.workspace.json")).getFile();
        const backup = await handle.getFileHandle("Vellum.workspace.json.bak", { create: true });
        const backupWriter = await backup.createWritable();
        await backupWriter.write(await old.text());
        await backupWriter.close();
      } catch (e) {
        if ((e as DOMException).name !== "NotFoundError") throw e;
      }
      const file = await handle.getFileHandle("Vellum.workspace.json", { create: true }),
        writer = await file.createWritable();
      await writer.write(JSON.stringify(payload));
      await writer.close();
    }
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
    if (file.type.startsWith("text/") || /\.(md|txt|json|vlm|csv)$/i.test(file.name))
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
