/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
// Filesystem adapter for the shared directory workspace codec. Never follows symlinks.
const fs = require("node:fs/promises"),
  path = require("node:path"),
  crypto = require("node:crypto");
const META = ".vellum/workspace.json";
const segment = (s) =>
  typeof s === "string" && s.length > 0 && s !== "." && s !== ".." && !/[\\/\x00-\x1f:]/.test(s);
const safe = (p) =>
  p === META ||
  (/^(?:[^./\\][^/\\]*\/)?[^./\\][^/\\]*\.nlm$/i.test(p) && p.split("/").every(segment)) ||
  (/^\.vellum\/trash\/[^./\\][^/\\]*\.nlm$/i.test(p) && segment(p.split("/")[2]));
module.exports = function directory(getRoot) {
  async function resolve(p, create = false) {
    const root = getRoot();
    if (!root) throw Error("Choose your notes folder.");
    const parts = p.split("/");
    let at = root;
    const r = await fs.stat(root);
    if (!r.isDirectory()) throw Error("Reconnect your notes folder.");
    for (let i = 0; i < parts.length; i++) {
      at = path.join(at, parts[i]);
      let st;
      try {
        st = await fs.lstat(at);
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
        if (create && i < parts.length - 1) {
          await fs.mkdir(at);
          st = await fs.lstat(at);
        } else continue;
      }
      if (st?.isSymbolicLink())
        throw Error("Vellum will not follow symbolic links in the notes folder.");
      if (st && i < parts.length - 1 && !st.isDirectory())
        throw Error("A workspace directory is blocked by a file.");
    }
    return at;
  }
  async function text(p) {
    try {
      return await fs.readFile(await resolve(p), "utf8");
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  async function scan() {
    const root = getRoot();
    if (!root) throw Error("Choose a notes folder.");
    const files = [],
      directories = [];
    let total = 0;
    async function add(p) {
      const f = await resolve(p),
        st = await fs.stat(f);
      if (
        st.size > 32 * 1024 * 1024 ||
        (total += st.size) > 128 * 1024 * 1024 ||
        files.length >= 10000
      )
        throw Error("Notes directory exceeds safe loading limits.");
      files.push({ path: p, text: await fs.readFile(f, "utf8") });
    }
    async function notes(prefix) {
      for (const e of await fs.readdir(await resolve(prefix || "."), { withFileTypes: true })) {
        if (/\.nlm$/i.test(e.name)) {
          if (e.isSymbolicLink())
            throw Error("Linked note files are not supported; originals were not changed.");
          if (e.isFile()) await add(prefix ? prefix + "/" + e.name : e.name);
        }
      }
    }
    await notes("");
    for (const e of await fs.readdir(root, { withFileTypes: true }))
      if (e.isDirectory() && !e.name.startsWith(".")) {
        directories.push(e.name);
        await notes(e.name);
      }
    try {
      await add(META);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    try {
      await notes(".vellum/trash");
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    return { files, directories };
  }
  async function write(plan) {
    if (
      !plan ||
      !Array.isArray(plan.writes) ||
      !Array.isArray(plan.remove) ||
      plan.writes.length + plan.remove.length > 20002
    )
      throw Error("Invalid directory plan.");
    const all = [...plan.writes, ...plan.remove];
    let size = 0;
    for (const f of all) {
      if (
        !safe(f.path) ||
        !(f.expected === null || typeof f.expected === "string") ||
        (f.text !== undefined && typeof f.text !== "string")
      )
        throw Error("Unsafe workspace write.");
      size += f.text?.length ?? 0;
      if (size > 128 * 1024 * 1024) throw Error("Workspace write exceeds safe limits.");
      if ((await text(f.path)) !== f.expected)
        throw Error(
          "A note changed outside Vellum. Reconnect the folder before saving. Your edits remain in recovery storage.",
        );
    }
    for (const p of plan.directories ?? []) {
      if (p !== ".vellum" && p !== ".vellum/trash" && !segment(p))
        throw Error("Unsafe folder name.");
      const f = await resolve(p + "/.directory", true);
      await fs.mkdir(path.dirname(f), { recursive: true });
    }
    // Keep one previous copy per path, including records removed or renamed, before modifying originals.
    for (const f of all)
      if (f.expected !== null) {
        const key = crypto.createHash("sha256").update(f.path).digest("hex");
        const dest = await resolve(".vellum/recovery/" + key + ".bak", true);
        await fs.writeFile(dest, f.expected, "utf8");
      }
    // Commit the index last; .nlm files remain independently readable after interruption.
    const writes = [...plan.writes].sort(
      (a, b) => (a.path === META ? 1 : 0) - (b.path === META ? 1 : 0),
    );
    for (const f of writes) {
      const dest = await resolve(f.path, true),
        tmp = await resolve(".vellum/" + crypto.randomUUID() + ".tmp", true);
      const h = await fs.open(tmp, "wx");
      try {
        await h.writeFile(f.text, "utf8");
        await h.sync();
      } finally {
        await h.close();
      }
      await fs.rename(tmp, dest);
    }
    for (const f of plan.remove) {
      if ((await text(f.path)) !== f.expected)
        throw Error("A note changed during saving. Original retained.");
      await fs.unlink(await resolve(f.path));
    }
    for (const p of plan.removeDirectories ?? [])
      if (segment(p))
        try {
          await fs.rmdir(await resolve(p));
        } catch (e) {
          if (!["ENOENT", "ENOTEMPTY", "EEXIST"].includes(e.code)) throw e;
        }
    return true;
  }
  return { scan, write };
};
