/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect } from "vitest";
import { packWorkspace, unpackWorkspace, blobBytes } from "@/lib/vlm-package";
import { DEMO_BOARD } from "@/lib/demo-board";
import { DEFAULT_CONFIG } from "@/lib/board-helpers";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
describe("compressed .vlm sharing package", () => {
  it("uses ZIP compression and restores notes, folders, graphics, edges and config", async () => {
    const board = {
      ...structuredClone(DEMO_BOARD),
      folders: [{ id: "f", name: "Reading & ideas" }],
    };
    board.tasks["reading"]!.folderId = "f";
    const bytes = new Uint8Array(await blobBytes(packWorkspace({ board, config: DEFAULT_CONFIG })));
    expect([...bytes.slice(0, 2)]).toEqual([80, 75]);
    const parsed = JSON.parse(unpackWorkspace(bytes));
    expect(parsed.board).toEqual(board);
    expect(parsed.config).toEqual(DEFAULT_CONFIG);
  });
  it("continues to accept legacy JSON .vlm and JSON imports", () => {
    const text = JSON.stringify({ version: "v6", board: DEMO_BOARD, config: DEFAULT_CONFIG });
    expect(unpackWorkspace(strToU8(text))).toBe(text);
  });
  it("rejects traversal entries instead of extracting them", () => {
    const bytes = zipSync({ "../outside.json": strToU8("{}") });
    expect(() => unpackWorkspace(bytes)).toThrow(/Unsafe/);
  });
  it("rejects packages without manifests or with unindexed content", () => {
    expect(() => unpackWorkspace(zipSync({ "notes/a.vnote.json": strToU8("{}") }))).toThrow(
      /manifest/,
    );
  });
  it("retains original-file links as links without embedding external files", async () => {
    const board = structuredClone(DEMO_BOARD);
    const note = Object.values(board.tasks)[0]!;
    note.blocks = [{ id: "original-link", type: "text", text: "[large.zip](#file=permission-id)" }];
    const bytes = new Uint8Array(await blobBytes(packWorkspace({ board, config: DEFAULT_CONFIG })));
    const files = unzipSync(bytes);
    expect(Object.keys(files)).toHaveLength(Object.keys(board.tasks).length + 1);
    expect(JSON.parse(unpackWorkspace(bytes)).board.tasks[note.id].blocks).toEqual(note.blocks);
    expect(Object.keys(files).some((n) => n.endsWith(".zip"))).toBe(false);
  });
  it("rejects malformed ZIP and manifest JSON", () => {
    expect(() => unpackWorkspace(new Uint8Array([80, 75, 3, 4]))).toThrow();
    expect(() => unpackWorkspace(zipSync({ "manifest.json": strToU8("{broken") }))).toThrow();
  });
  it("rejects additional unindexed notes and mismatched note identity", async () => {
    const bytes = new Uint8Array(
      await blobBytes(packWorkspace({ board: DEMO_BOARD, config: DEFAULT_CONFIG })),
    );
    const files = unzipSync(bytes);
    files["notes/unindexed.vnote.json"] = strToU8("{}");
    expect(() => unpackWorkspace(zipSync(files))).toThrow(/Unindexed/);
    delete files["notes/unindexed.vnote.json"];
    const name = Object.keys(files).find((n) => n.startsWith("notes/"))!;
    const note = JSON.parse(strFromU8(files[name]!));
    note.note.id = "wrong-id";
    files[name] = strToU8(JSON.stringify(note));
    expect(() => unpackWorkspace(zipSync(files))).toThrow(/identity/);
  });
  it("rejects unsafe archive entries beyond simple parent traversal", () => {
    for (const name of [
      "/outside.vnote.json",
      "notes/./bad.vnote.json",
      "notes//bad.vnote.json",
      "notes\\bad.vnote.json",
      "original.zip",
    ]) {
      expect(() => unpackWorkspace(zipSync({ [name]: strToU8("{}") }))).toThrow();
    }
  });
});
