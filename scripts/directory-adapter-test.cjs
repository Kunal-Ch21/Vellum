/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const assert = require("node:assert/strict"),
  fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path");
const directory = require("../desktop/directory.cjs");
(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "vellum-tree-")),
    outside = await fs.mkdtemp(path.join(os.tmpdir(), "vellum-outside-"));
  try {
    const api = directory(() => root);
    await fs.mkdir(path.join(root, "Unrelated"));
    await fs.writeFile(path.join(root, "Unrelated/keep.txt"), "not a note");
    await api.write({
      writes: [
        { path: "Project/Idea.nlm", text: "one", expected: null },
        { path: ".vellum/workspace.json", text: "index", expected: null },
      ],
      remove: [],
      directories: ["Project", ".vellum"],
      removeDirectories: [],
    });
    let tree = await api.scan();
    assert.equal(tree.files.find((f) => f.path === "Project/Idea.nlm").text, "one");
    await fs.writeFile(path.join(root, "Project/Idea.nlm"), "external");
    await assert.rejects(
      api.write({
        writes: [{ path: "Project/Idea.nlm", text: "two", expected: "one" }],
        remove: [],
        directories: [],
        removeDirectories: [],
      }),
      /changed outside/,
    );
    assert.equal(await fs.readFile(path.join(root, "Project/Idea.nlm"), "utf8"), "external");
    for (const p of [
      "../escape.nlm",
      "a/../../escape.nlm",
      "/absolute.nlm",
      "C:/escape.nlm",
      ".vellum/other.nlm",
    ])
      await assert.rejects(
        api.write({
          writes: [{ path: p, text: "x", expected: null }],
          remove: [],
          directories: [],
          removeDirectories: [],
        }),
        /Unsafe/,
      );
    await fs.symlink(outside, path.join(root, "Link"));
    await assert.rejects(
      api.write({
        writes: [{ path: "Link/escape.nlm", text: "x", expected: null }],
        remove: [],
        directories: [],
        removeDirectories: [],
      }),
      /symbolic/,
    );
    await fs.unlink(path.join(root, "Link"));
    await api.write({
      writes: [{ path: "Renamed/Idea.nlm", text: "external", expected: null }],
      remove: [{ path: "Project/Idea.nlm", expected: "external" }],
      directories: ["Renamed"],
      removeDirectories: ["Project", "Unrelated"],
    });
    await assert.rejects(fs.stat(path.join(root, "Project")));
    assert.equal(await fs.readFile(path.join(root, "Unrelated/keep.txt"), "utf8"), "not a note");
    assert.ok((await fs.readdir(path.join(root, ".vellum/recovery"))).length);
    assert.deepEqual(await fs.readdir(outside), []);
    console.log(
      "PASS Electron filesystem adapter: real scans, files, atomic replacement, recovery-before-removal, conservative empty-directory cleanup, external-write conflict, traversal and symlink rejection.",
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
    await fs.rm(outside, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
