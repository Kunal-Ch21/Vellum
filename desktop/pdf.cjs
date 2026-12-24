/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
module.exports = ({ app, ipcMain, dialog, BrowserWindow, trusted, getParent }) => {
  let busy = false;
  const guard = (event) => {
    if (!trusted(event)) throw Error("Untrusted window");
    if (busy) throw Error("A PDF is already being prepared.");
  };
  ipcMain.handle("vellum-render-pdf", async (event, request) => {
    guard(event);
    if (typeof request?.html !== "string" || request.html.length > 96 * 1024 * 1024)
      throw Error("Invalid PDF document.");
    busy = true;
    let renderer, directory;
    try {
      directory = await fs.mkdtemp(path.join(app.getPath("temp"), "vellum-pdf-"));
      const file = path.join(directory, "document.html");
      await fs.writeFile(file, request.html);
      renderer = new BrowserWindow({
        show: false,
        width: 900,
        height: 1100,
        backgroundColor: "#00000000",
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          javascript: false,
          webSecurity: true,
          partition: "vellum-pdf",
        },
      });
      renderer.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      const allowed = pathToFileURL(file).href;
      renderer.webContents.session.webRequest.onBeforeRequest(
        { urls: ["http://*/*", "https://*/*", "file://*/*"] },
        (details, callback) => callback({ cancel: details.url !== allowed }),
      );
      await renderer.loadFile(file);
      const bytes = await renderer.webContents.printToPDF({
        printBackground: true,
        pageSize: "A4",
        preferCSSPageSize: true,
      });
      if (bytes.subarray(0, 5).toString() !== "%PDF-") throw Error("PDF conversion failed.");
      return { base64: bytes.toString("base64") };
    } finally {
      if (renderer && !renderer.isDestroyed()) renderer.destroy();
      if (directory) await fs.rm(directory, { recursive: true, force: true });
      busy = false;
    }
  });
  ipcMain.handle("vellum-save-pdf", async (event, request) => {
    guard(event);
    if (
      typeof request?.base64 !== "string" ||
      request.base64.length > 192 * 1024 * 1024 ||
      typeof request.fileName !== "string"
    )
      throw Error("Invalid PDF document.");
    const bytes = Buffer.from(request.base64, "base64");
    if (bytes.subarray(0, 5).toString() !== "%PDF-") throw Error("Invalid PDF bytes.");
    busy = true;
    try {
      const fileName =
        (request.fileName
          .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
          .slice(0, 110)
          .replace(/\.pdf$/i, "") || "Vellum notes") + ".pdf";
      const destination = await dialog.showSaveDialog(getParent(), {
        title: "Save PDF",
        defaultPath: path.join(app.getPath("documents"), fileName),
        filters: [{ name: "PDF document", extensions: ["pdf"] }],
        properties: ["showOverwriteConfirmation", "createDirectory"],
      });
      if (destination.canceled || !destination.filePath) return { cancelled: true };
      const target = /\.pdf$/i.test(destination.filePath)
        ? destination.filePath
        : destination.filePath + ".pdf";
      const temporary = path.join(
        path.dirname(target),
        `.vellum-pdf-${require("node:crypto").randomUUID()}.tmp`,
      );
      try {
        await fs.writeFile(temporary, bytes, { flag: "wx" });
        await fs.rename(temporary, target);
      } finally {
        await fs.rm(temporary, { force: true }).catch(() => {});
      }
      return { cancelled: false };
    } finally {
      busy = false;
    }
  });
};
