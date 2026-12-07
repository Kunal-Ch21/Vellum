/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import type { Board, Config } from "@/types/board";
import { DEFAULT_BOARD, DEFAULT_CONFIG } from "./board-helpers";
import { parseNote } from "./nlm-note";
import { blobBytes, readWorkspacePackage } from "./vlm-package";
import { validateImport, type ImportResult } from "./import-validate";
import { mergeImportedTasks } from "./import-merge";
/** Imports are always additive. Folder selection applies only to standalone notes. */
export async function importNotes(
  file: File,
  board: Board,
  config: Config,
): Promise<{ result: ImportResult; imported?: { board: Board; config: Config } }> {
  if (file.size > 64 * 1024 * 1024) throw Error("File exceeds the 64 MiB import limit.");
  const single = /\.nlm$/i.test(file.name);
  let result: ImportResult;
  if (single) {
    if (file.size > 32 * 1024 * 1024) throw Error("Note exceeds the 32 MiB limit.");
    const note = parseNote(new TextDecoder("utf-8", { fatal: true }).decode(await blobBytes(file)));
    result = validateImport(
      JSON.stringify({
        board: { ...DEFAULT_BOARD, tasks: { [note.id]: note } },
        config: DEFAULT_CONFIG,
      }),
    );
  } else result = validateImport(await readWorkspacePackage(file), true);
  if (!result.ok || !result.board) return { result };
  const source = result.board;
  if (single) {
    const selected = config.activeFolder;
    const target = board.folders?.some((f) => f.id === selected && !f.deleted) ? selected! : null;
    source.folders = [];
    for (const n of Object.values(source.tasks)) {
      n.deleted = false;
      n.deletedAt = null;
      n.previousFolderId = undefined;
    }
    return { result, imported: mergeImportedTasks(board, source, config, target) };
  }
  // A package is a portable collection, not a request to recreate nested folders.
  const base =
    file.name
      .replace(/\.(vlm|json)$/i, "")
      .trim()
      .slice(0, 90) || "Imported package";
  let name = base,
    suffix = 2;
  const names = new Set(board.folders?.map((f) => f.name.toLocaleLowerCase()));
  while (names.has(name.toLocaleLowerCase())) name = base + " (" + suffix++ + ")";
  const id = crypto.randomUUID();
  source.folders = [{ id, name }];
  for (const n of Object.values(source.tasks)) {
    n.folderId = id;
    n.previousFolderId = undefined;
    n.deleted = false;
    n.deletedAt = null;
  }
  return { result, imported: mergeImportedTasks(board, source, config) };
}
