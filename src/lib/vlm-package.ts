/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { noteText, parseNote } from "./nlm-note.ts";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import type { Board, Config, Task } from "@/types/board";
const MAX = 128 * 1024 * 1024;
const safe = (s: string) => encodeURIComponent(s).slice(0, 110) || "untitled";
export function packWorkspace(payload: {
  board: Board;
  config: Config;
  [key: string]: unknown;
}): Blob {
  const files: Record<string, Uint8Array> = Object.create(null),
    entries: { id: string; path: string }[] = [];
  for (const task of Object.values(payload.board.tasks)) {
    const folder = payload.board.folders?.find((f) => f.id === task.folderId);
    const name = `notes/${folder ? safe(folder.name) + "--" + safe(folder.id) : "Unfiled"}/${safe(task.title)}--${safe(task.id)}.nlm`;
    files[name] = strToU8(noteText(task));
    entries.push({ id: task.id, path: name });
  }
  files["manifest.json"] = strToU8(
    JSON.stringify({
      format: "vellum-package",
      packageVersion: 2,
      appVersion: "1.0.0",
      version: "v6",
      createdAt: new Date().toISOString(),
      board: { ...payload.board, tasks: undefined },
      config: payload.config,
      entries,
    }),
  );
  const sizes = Object.values(files).map((v) => v.length);
  if (
    sizes.length > 10000 ||
    sizes.some((n) => n > 32 * 1024 * 1024) ||
    sizes.reduce((a, b) => a + b, 0) > MAX
  )
    throw Error("Workspace exceeds package limits. Export a smaller selection.");
  const bytes = zipSync(files, { level: 6 });
  if (bytes.length > 64 * 1024 * 1024)
    throw Error("Compressed package exceeds the 64 MiB sharing limit.");
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/vnd.vellum.workspace" });
}
export async function blobBytes(file: Blob): Promise<ArrayBuffer> {
  if (file.arrayBuffer) return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as ArrayBuffer);
    r.onerror = () => reject(Error("Cannot read the package"));
    r.readAsArrayBuffer(file);
  });
}
/** Never extracts arbitrary paths onto disk. Only validated note records enter the workspace. */
export function unpackWorkspace(bytes: Uint8Array): string {
  if (bytes.length > 64 * 1024 * 1024) throw Error("Package exceeds the 64 MiB import limit.");
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return strFromU8(bytes); // Legacy JSON/.vlm support.
  let total = 0,
    count = 0;
  const files = unzipSync(bytes, {
    filter: (entry) => {
      if (
        ++count > 10000 ||
        entry.originalSize > 32 * 1024 * 1024 ||
        (total += entry.originalSize) > MAX
      )
        throw Error("Package expands beyond safe import limits.");
      if (
        entry.name.includes("\\") ||
        entry.name.startsWith("/") ||
        entry.name.split("/").some((p) => p === ".." || p === "." || !p)
      )
        throw Error("Unsafe package path.");
      if (entry.name !== "manifest.json" && !/^notes\/.+\.(?:nlm|vnote\.json)$/.test(entry.name))
        throw Error("Unsupported package entry.");
      return true;
    },
  });
  const manifest = files["manifest.json"];
  if (!manifest) throw Error("Missing package manifest.");
  const m = JSON.parse(strFromU8(manifest));
  if (
    m.format !== "vellum-package" ||
    ![1, 2].includes(m.packageVersion) ||
    !Array.isArray(m.entries) ||
    !m.board ||
    !m.config
  )
    throw Error("Unrecognized Vellum package.");
  const tasks: Record<string, Task> = Object.create(null),
    seen = new Set<string>();
  for (const e of m.entries) {
    if (
      typeof e.id !== "string" ||
      typeof e.path !== "string" ||
      seen.has(e.path) ||
      Object.hasOwn(tasks, e.id) ||
      !e.path.startsWith("notes/") ||
      !files[e.path]
    )
      throw Error("Invalid package note index.");
    seen.add(e.path);
    const text = strFromU8(files[e.path]!);
    const task = e.path.endsWith(".nlm") ? parseNote(text) : JSON.parse(text);
    if (task.id !== e.id) throw Error("Package note identity mismatch.");
    tasks[e.id] = task;
  }
  if (seen.size !== Object.keys(files).length - 1) throw Error("Unindexed files in package.");
  return JSON.stringify({ version: "v6", board: { ...m.board, tasks }, config: m.config });
}
export async function readWorkspacePackage(file: Blob) {
  return unpackWorkspace(new Uint8Array(await blobBytes(file)));
}
