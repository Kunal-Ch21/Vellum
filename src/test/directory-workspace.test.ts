/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
import { describe, it, expect } from "vitest";
import { emptyTree, planDirectory, readDirectory, META, safeName } from "@/lib/directory-workspace";
import {
  DEFAULT_BOARD,
  DEFAULT_CONFIG,
  normalizeBoard,
  normalizeConfig,
} from "@/lib/board-helpers";
import { DEMO_BOARD } from "@/lib/demo-board";
import { parseNote, noteText } from "@/lib/nlm-note";
import { importNotes } from "@/lib/import-notes";
import { packWorkspace, blobBytes, unpackWorkspace } from "@/lib/vlm-package";
import { zipSync, strToU8 } from "fflate";
const rich = () => structuredClone(Object.values(normalizeBoard(DEMO_BOARD).tasks)[0]!);
const payload = () => ({
  board: normalizeBoard(DEMO_BOARD),
  config: normalizeConfig(DEFAULT_CONFIG),
});
function sample(id: string, title: string, folderId: string | null = null) {
  return { ...rich(), id, title, folderId, deleted: false, deletedAt: null };
}
describe("normal .nlm directory workspace", () => {
  it("serializes every rich-note field in readable uncompressed JSON", () => {
    for (const n of Object.values(DEMO_BOARD.tasks)) {
      const text = noteText(n);
      expect(text.startsWith("{\n")).toBe(true);
      expect(parseNote(text)).toEqual(n);
    }
  });
  it("writes actual flat folders, root notes, empty folders, and no monolithic note payload", () => {
    const p = payload();
    p.board.folders = [
      { id: "f", name: "My research" },
      { id: "e", name: "Empty" },
    ];
    const first = Object.values(p.board.tasks)[0]!;
    first.folderId = "f";
    p.board = normalizeBoard(p.board);
    const { plan, snapshot } = planDirectory(p, emptyTree());
    expect(plan.directories).toContain("My research");
    expect(plan.directories).toContain("Empty");
    expect(
      snapshot.files.some((f) => f.path.startsWith("My research/") && f.path.endsWith(".nlm")),
    ).toBe(true);
    expect(snapshot.files.some((f) => !f.path.includes("/") && f.path.endsWith(".nlm"))).toBe(true);
    const index = JSON.parse(snapshot.files.find((f) => f.path === META)!.text);
    expect(index.board.tasks).toBeUndefined();
    const restored = readDirectory(snapshot)!;
    for (const [id, n] of Object.entries(p.board.tasks))
      expect(restored.board.tasks[id]?.blocks).toEqual(n.blocks);
    expect(restored.board.folders).toEqual(p.board.folders);
    expect(planDirectory(restored, snapshot).plan.writes).toHaveLength(0);
  });
  it("adopts loose notes and respects physical folder placement and external title edits", () => {
    const n = sample("loose", "Original");
    const tree = {
      files: [{ path: "Work/External.nlm", text: noteText({ ...n, title: "Edited outside" }) }],
      directories: ["Work"],
    };
    const loaded = readDirectory(tree)!;
    expect(loaded.board.tasks["loose"]?.title).toBe("Edited outside");
    expect(loaded.board.tasks["loose"]?.folderId).toBe(loaded.board.folders?.[0]?.id);
    expect(loaded.board.columns[n.status]).toContain(n.id);
  });
  it("makes collision-safe Windows names and never overwrites a different note", () => {
    const board = {
      ...DEFAULT_BOARD,
      folders: [
        { id: "1", name: "Work" },
        { id: "2", name: "work" },
      ],
      tasks: { a: sample("a", "CON"), b: sample("b", "CON"), c: sample("c", "../bad:name", "1") },
    };
    const { snapshot } = planDirectory({ board, config: DEFAULT_CONFIG }, emptyTree());
    const paths = snapshot.files.map((f) => f.path);
    expect(new Set(paths.map((p) => p.toLowerCase())).size).toBe(paths.length);
    expect(paths).toContain("_CON.nlm");
    expect(paths).toContain("_CON (2).nlm");
    expect(paths.some((p) => p.includes("../"))).toBe(false);
    expect(safeName("NUL.")).toBe("_NUL");
  });
  it("renames and moves files, keeps unrelated directories, and stores trash separately", () => {
    const board = {
      ...DEFAULT_BOARD,
      folders: [{ id: "f", name: "A" }],
      tasks: { n: sample("n", "Before", "f") },
    };
    const start = planDirectory({ board, config: DEFAULT_CONFIG }, emptyTree()).snapshot;
    board.folders[0]!.name = "B";
    board.tasks.n.title = "After";
    const moved = planDirectory({ board, config: DEFAULT_CONFIG }, start);
    expect(moved.plan.remove.some((f) => f.path === "A/Before.nlm")).toBe(true);
    expect(moved.plan.writes.some((f) => f.path === "B/After.nlm")).toBe(true);
    expect(moved.plan.removeDirectories).toEqual(["A"]);
    board.tasks.n.deleted = true;
    const trash = planDirectory({ board, config: DEFAULT_CONFIG }, moved.snapshot).snapshot;
    expect(trash.files.some((f) => f.path === ".vellum/trash/After.nlm")).toBe(true);
    expect(readDirectory(trash)?.board.tasks["n"]?.deleted).toBe(true);
  });
  it("refuses malformed, future-version, unknown-block and duplicate-identity notes before writes", () => {
    const n = sample("n", "Note");
    for (const text of [
      "{",
      JSON.stringify({ format: "vellum-note", version: 99, note: n }),
      noteText({ ...n, blocks: [{ id: "x", type: "future" } as never] }),
    ])
      expect(() =>
        readDirectory({ files: [{ path: "Note.nlm", text }], directories: [] }),
      ).toThrow();
    expect(() =>
      readDirectory({
        files: [
          { path: "A.nlm", text: noteText(n) },
          { path: "B.nlm", text: noteText(n) },
        ],
        directories: [],
      }),
    ).toThrow(/Duplicate/);
  });
  it("retains settings, note order, folder identity and canvas edges without putting note bodies in metadata", () => {
    const p = payload();
    p.board.noteOrder = Object.keys(p.board.tasks).reverse();
    const tree = planDirectory(p, emptyTree()).snapshot,
      loaded = readDirectory(tree)!;
    expect(loaded.board.edges).toEqual(p.board.edges);
    expect(loaded.board.noteOrder).toEqual(p.board.noteOrder);
    expect(loaded.config).toEqual(p.config);
  });
});
describe("additive note and package imports", () => {
  it("targets the active folder for .nlm, preserving existing notes even on repeated imports", async () => {
    const p = payload();
    p.board.folders = [{ id: "target", name: "Target" }];
    p.config.activeFolder = "target";
    const n = Object.values(p.board.tasks)[0]!;
    const f = new File([noteText(n)], "one.nlm");
    const first = await importNotes(f, p.board, p.config),
      second = await importNotes(f, first.imported!.board, p.config);
    expect(Object.keys(second.imported!.board.tasks)).toHaveLength(
      Object.keys(p.board.tasks).length + 2,
    );
    const added = Object.values(second.imported!.board.tasks).filter(
      (t) => !Object.hasOwn(p.board.tasks, t.id),
    );
    expect(added.every((t) => t.folderId === "target")).toBe(true);
    expect(second.imported!.board.tasks[n.id]).toEqual(p.board.tasks[n.id]);
  });
  it("sends standalone notes to root in All notes / Unfiled / missing folder views", async () => {
    for (const activeFolder of ["all", "unfiled", "missing"]) {
      const p = payload();
      p.config.activeFolder = activeFolder;
      const result = await importNotes(
        new File([noteText(sample("new", "N"))], "N.nlm"),
        p.board,
        p.config,
      );
      expect(result.imported?.board.tasks["new"]?.folderId).toBe(null);
    }
  });
  it("creates a separate flat top-level folder for each .vlm, independent of current folder", async () => {
    const p = payload();
    p.board.folders = [{ id: "active", name: "Existing" }];
    p.config.activeFolder = "active";
    const source = payload();
    source.board.folders = [{ id: "nested", name: "Source folder" }];
    for (const n of Object.values(source.board.tasks)) n.folderId = "nested";
    const f = new File([await blobBytes(packWorkspace(source))], "Collection.vlm");
    const a = await importNotes(f, p.board, p.config),
      b = await importNotes(f, a.imported!.board, p.config);
    expect(b.imported!.board.folders?.map((f) => f.name)).toEqual([
      "Existing",
      "Collection",
      "Collection (2)",
    ]);
    for (const folder of b.imported!.board.folders!.slice(1)) {
      expect(folder).not.toHaveProperty("parentId");
      expect(
        Object.values(b.imported!.board.tasks).filter((t) => t.folderId === folder.id),
      ).toHaveLength(Object.keys(source.board.tasks).length);
    }
  });
  it("supports an empty package as an empty top-level folder", async () => {
    const blob = packWorkspace({ board: DEFAULT_BOARD, config: DEFAULT_CONFIG });
    const result = await importNotes(
      new File([await blobBytes(blob)], "Empty.vlm"),
      DEFAULT_BOARD,
      DEFAULT_CONFIG,
    );
    expect(result.result.ok).toBe(true);
    expect(result.imported?.board.folders?.[0]?.name).toBe("Empty");
  });
  it("accepts legacy compressed packages with .vnote.json records", () => {
    const n = sample("n", "Legacy");
    const manifest = {
      format: "vellum-package",
      packageVersion: 1,
      board: DEFAULT_BOARD,
      config: DEFAULT_CONFIG,
      entries: [{ id: "n", path: "notes/a.vnote.json" }],
    };
    const bytes = zipSync({
      "manifest.json": strToU8(JSON.stringify(manifest)),
      "notes/a.vnote.json": strToU8(JSON.stringify(n)),
    });
    expect(JSON.parse(unpackWorkspace(bytes)).board.tasks.n).toEqual(n);
  });
});
