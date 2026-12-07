/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const { app, BrowserWindow, shell, dialog, Menu, ipcMain } = require("electron");
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
let server, mainWindow;
let incomingWorkspace = process.argv.find(
  (arg) => path.isAbsolute(arg) && /\.(vlm|nlm)$/i.test(arg),
);
app.setAppUserModelId("com.kcstudio.vellum");
function external(url) {
  try {
    const parsed = new URL(url);
    if (["https:", "mailto:"].includes(parsed.protocol)) void shell.openExternal(url);
  } catch {}
}
app.whenReady().then(() => {
  const trusted = (event) =>
    event.sender === mainWindow?.webContents &&
    event.senderFrame?.url === "http://127.0.0.1:45873/app";
  require("./workspace.cjs")({
    app,
    ipcMain,
    dialog,
    shell,
    trusted,
    takeIncoming: () => {
      const file = incomingWorkspace;
      incomingWorkspace = null;
      return file;
    },
  });
  require("./updates.cjs")({ app, ipcMain, dialog, trusted });
  const root = path.join(__dirname, "native-web");
  server = http.createServer((req, res) => {
    try {
      const raw = new URL(req.url, "http://127.0.0.1").pathname;
      let file = path.resolve(root, "." + decodeURIComponent(raw));
      if (!file.startsWith(root + path.sep) && file !== root) {
        res.writeHead(403);
        res.end();
        return;
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        if (path.extname(file)) {
          res.writeHead(404);
          res.end();
          return;
        }
        file = path.join(root, "index.html");
      }
      const types = {
        ".js": "text/javascript",
        ".css": "text/css",
        ".html": "text/html",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".woff2": "font/woff2",
        ".json": "application/json",
        ".ogg": "audio/ogg",
        ".mp3": "audio/mpeg",
      };
      res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'",
      );
      fs.createReadStream(file).pipe(res);
    } catch {
      res.writeHead(400);
      res.end();
    }
  });
  // Fixed loopback origin retains the local board between app restarts.
  const createWindow = () => {
    mainWindow = new BrowserWindow({
      width: 1380,
      height: 900,
      minWidth: 700,
      minHeight: 500,
      title: "Vellum",
      frame: false,
      autoHideMenuBar: true,
      icon: path.join(__dirname, "icon-512.png"),
      backgroundColor: "#f4f7fa",
      show: false,
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });
    const origin = "http://127.0.0.1:45873";
    mainWindow.loadURL(origin + "/app");
    mainWindow.once("ready-to-show", () => mainWindow.show());
    mainWindow.on("maximize", () => mainWindow.webContents.send("vellum-window-state", true));
    mainWindow.on("unmaximize", () => mainWindow.webContents.send("vellum-window-state", false));
    let closing = false;
    mainWindow.on("close", async (event) => {
      if (closing) return;
      event.preventDefault();
      try {
        await mainWindow.webContents.executeJavaScript(
          "window.vellumFlush ? window.vellumFlush() : Promise.resolve()",
        );
        closing = true;
        mainWindow.close();
      } catch {
        dialog.showErrorBox(
          "Your latest changes could not be saved",
          "Please export a backup before closing Vellum.",
        );
      }
    });
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      external(url);
      return { action: "deny" };
    });
    mainWindow.webContents.on("will-navigate", (event, url) => {
      if (new URL(url).origin !== origin) {
        event.preventDefault();
        external(url);
      }
    });
    mainWindow.webContents.session.on("will-download", (event, item) => {
      item.setSaveDialogOptions({
        title: "Save Vellum export",
        defaultPath: path.join(app.getPath("downloads"), item.getFilename()),
        filters: [
          {
            name:
              path.extname(item.getFilename()) === ".vlm"
                ? "Vellum package"
                : path.extname(item.getFilename()) === ".nlm"
                  ? "Vellum rich note"
                  : "Exported document",
            extensions: [path.extname(item.getFilename()).slice(1) || "vlm"],
          },
          { name: "All files", extensions: ["*"] },
        ],
      });
    });
    mainWindow.webContents.session.setPermissionRequestHandler((wc, permission, callback) =>
      callback(permission === "clipboard-sanitized-write"),
    );
  };
  server.on("error", () => {
    dialog.showErrorBox(
      "Vellum could not start",
      "The local app port 45873 is in use. Close other copies of Vellum and try again.",
    );
    app.quit();
  });
  server.listen(45873, "127.0.0.1", createWindow);
  Menu.setApplicationMenu(null);
  ipcMain.handle("vellum-window", (event, action) => {
    if (
      event.sender !== mainWindow.webContents ||
      !event.senderFrame ||
      event.senderFrame.url !== "http://127.0.0.1:45873/app"
    )
      throw new Error("Untrusted window");
    if (action === "minimize") mainWindow.minimize();
    else if (action === "maximize") {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === "close") mainWindow.close();
    else if (action === "state") return mainWindow.isMaximized();
    else throw new Error("Unsupported window action");
  });
});
const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else
  app.on("second-instance", (_event, args) => {
    incomingWorkspace = args.find((arg) => path.isAbsolute(arg) && /\.(vlm|nlm)$/i.test(arg));
    if (incomingWorkspace && mainWindow) mainWindow.webContents.send("vellum-open-workspace");
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
app.on("window-all-closed", () => {
  server?.close();
  app.quit();
});
