/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const fs = require("node:fs/promises"),
  path = require("node:path"),
  crypto = require("node:crypto");
module.exports = function registerWorkspace({
  app,
  ipcMain,
  dialog,
  shell,
  trusted,
  takeIncoming,
}) {
  const stateFile = path.join(app.getPath("userData"), "workspace-location.json");
  let state = { folder: null, files: {} };
  let chain = Promise.resolve();
  let previousFolder;
  const ready = fs
    .readFile(stateFile, "utf8")
    .then((s) => {
      state = JSON.parse(s);
    })
    .catch(() => {});
  const persist = () => fs.writeFile(stateFile, JSON.stringify(state), "utf8");
  const workspace = () => {
    if (!state.folder) throw Error("Choose a notes folder first.");
    return path.join(state.folder, "Vellum.workspace.json");
  };
  const directory = require("./directory.cjs")(() => state.folder);
  const read = async () => {
    const file = workspace();
    try {
      return JSON.parse(await fs.readFile(file, "utf8"));
    } catch (e) {
      if (e.code === "ENOENT") {
        try {
          return JSON.parse(await fs.readFile(path.join(state.folder, "Vellum.vlm"), "utf8"));
        } catch (old) {
          if (old.code === "ENOENT") return null;
          throw old;
        }
      }
      throw e;
    }
  };
  ipcMain.handle("vellum-files", async (event, action, data) => {
    if (!trusted(event)) throw Error("Untrusted window");
    await ready;
    if (action === "openAssociated") {
      const file = takeIncoming?.();
      if (!file) return null;
      if (!path.isAbsolute(file) || !/\.(vlm|nlm)$/i.test(file))
        throw Error("Unsupported association");
      const stat = await fs.stat(file);
      if (stat.size > 64 * 1024 * 1024) throw Error("Workspace too large to open safely.");
      return {
        packageBase64: (await fs.readFile(file)).toString("base64"),
        fileName: path.basename(file),
      };
    }
    if (action === "status") {
      let available = false;
      if (state.folder)
        try {
          await fs.access(state.folder);
          available = true;
        } catch {}
      return { folder: state.folder, available };
    }
    if (action === "choose") {
      const result = await dialog.showOpenDialog({
        title: "Choose your Vellum notes folder",
        properties: ["openDirectory", "createDirectory"],
      });
      if (result.canceled) return null;
      const folder = result.filePaths[0];
      previousFolder = state.folder;
      state.folder = folder;
      return { folder, existing: null };
    }
    if (action === "commitFolder") {
      await persist();
      previousFolder = undefined;
      return true;
    }
    if (action === "cancelFolder") {
      if (previousFolder !== undefined) {
        state.folder = previousFolder;
        previousFolder = undefined;
      }
      return true;
    }
    if (action === "preserve") {
      if (!data?.board || !data?.config) throw Error("Invalid recovery workspace");
      await fs.writeFile(
        path.join(state.folder, "Vellum-before-switch-" + Date.now() + ".workspace.json"),
        JSON.stringify(data),
        { flag: "wx" },
      );
      return true;
    }
    if (action === "readTree") return directory.scan();
    if (action === "writeTree") {
      chain = chain.catch(() => {}).then(() => directory.write(data));
      return await chain;
    }
    if (action === "read") return read();
    if (action === "write") {
      if (!data || data.version !== "v6" || !data.board || !data.config)
        throw Error("Invalid workspace");
      const content = JSON.stringify(data);
      chain = chain
        .catch(() => {})
        .then(async () => {
          const file = workspace(),
            tmp = file + ".tmp";
          await fs.access(state.folder);
          await fs.writeFile(tmp, content, "utf8");
          try {
            await fs.copyFile(file, file + ".bak");
          } catch (e) {
            if (e.code !== "ENOENT") throw e;
          }
          await fs.rename(tmp, file);
        });
      await chain;
      return true;
    }
    if (action === "pickFile") {
      const picked = await dialog.showOpenDialog({
        title: "Link an original file (no copy)",
        properties: ["openFile"],
      });
      if (picked.canceled) return null;
      const file = picked.filePaths[0],
        id = typeof data === "string" && data ? data : crypto.randomUUID();
      state.files[id] = file;
      await persist();
      return { id, name: path.basename(file) };
    }
    if (action === "filePreview" || action === "reveal") {
      const file = state.files[String(data)];
      if (!file) throw Error("File permission is not available on this device. Link it again.");
      await fs.access(file);
      if (action === "reveal") {
        shell.showItemInFolder(file);
        return null;
      }
      const stat = await fs.stat(file),
        ext = path.extname(file).toLowerCase();
      if (stat.size > 4 * 1024 * 1024)
        return {
          name: path.basename(file),
          size: stat.size,
          kind: "unsupported",
          text: "This file is too large to preview. Use Show in Explorer.",
        };
      if (
        [
          ".txt",
          ".md",
          ".json",
          ".csv",
          ".log",
          ".js",
          ".ts",
          ".py",
          ".html",
          ".css",
          ".xml",
          ".nlm",
        ].includes(ext)
      )
        return {
          name: path.basename(file),
          size: stat.size,
          kind: "text",
          text: await fs.readFile(file, "utf8"),
        };
      if ([".png", ".jpg", ".jpeg", ".gif", ".webp"].includes(ext))
        return {
          name: path.basename(file),
          size: stat.size,
          kind: "image",
          text:
            "data:image/" +
            (ext === ".jpg" ? "jpeg" : ext.slice(1)) +
            ";base64," +
            (await fs.readFile(file)).toString("base64"),
        };
      return {
        name: path.basename(file),
        size: stat.size,
        kind: "unsupported",
        text: "No safe built-in preview for this file type. The file has not been copied or opened as executable content.",
      };
    }
    throw Error("Unsupported file operation");
  });
};
