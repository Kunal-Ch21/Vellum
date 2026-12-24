/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const { app, BrowserWindow, shell, dialog, Menu, ipcMain, clipboard } = require("electron");
let pendingCrash = null;
/** A plain-language reading of how the screen process ended. */
function meaningOfExit({ reason, exitCode }) {
  const code = exitCode >>> 0;
  if (reason === "oom" || code === 0xe0000008) return "It ran out of memory.";
  if (code === 0xc0000005) return "It tried to use memory it should not (a fault inside the app engine or a driver).";
  if (code === 0x80000003) return "The app engine stopped itself after an internal check failed.";
  if (reason === "killed") return "Something outside the app ended it.";
  return "The system gave no further explanation.";
}
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
// The engine writes the reason for a failed internal check to this file. Errors only.
const engineLog = path.join(app.getPath("userData"), "engine.log");
app.commandLine.appendSwitch("enable-logging", "file");
app.commandLine.appendSwitch("log-file", engineLog);
app.commandLine.appendSwitch("log-level", "2");
require("electron").crashReporter.start({ uploadToServer: false });
function engineLines() {
  try {
    return fs
      .readFileSync(engineLog, "utf8")
      .split(/\r?\n/)
      .filter((line) => /FATAL|ERROR|Check failed/.test(line) && !/CONSOLE/.test(line))
      .slice(-15)
      .map((line) => line.slice(0, 400))
      .join("\n");
  } catch {
    return "";
  }
}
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
// Decided before anything starts: a second launch (for example, double-clicking a note file)
// only hands its file to the open window and leaves.
const primary = app.requestSingleInstanceLock();
if (!primary) app.quit();
app.whenReady().then(() => {
  if (!primary) return;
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
  ipcMain.handle("vellum-crash", (event) => {
    if (!trusted(event)) throw Error("Untrusted window");
    const report = pendingCrash;
    pendingCrash = null;
    return report;
  });
  ipcMain.handle("vellum-clipboard", (event) => {
    if (!trusted(event)) throw Error("Untrusted window");
    const image = clipboard.readImage();
    return image.isEmpty() ? { text: clipboard.readText().slice(0, 100000) } : { image: image.toDataURL() };
  });
  ipcMain.handle("vellum-image-search", async (event, input) => {
    if (!trusted(event)) throw Error("Untrusted window");
    const url = new URL(String(input));
    if (url.protocol !== "https:" || !["en.wikipedia.org", "api.openverse.org"].includes(url.hostname))
      throw Error("That search address is not allowed.");
    const response = await require("electron").net.fetch(url.href, {
      headers: { "User-Agent": "Vellum notes app (image search)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error(`Image search returned ${response.status}.`);
    return response.json();
  });
  ipcMain.handle("vellum-image", async (event, input) => {
    if (!trusted(event)) throw Error("Untrusted window");
    const url = new URL(String(input));
    if (url.protocol !== "https:" || url.username || url.password)
      throw Error("Use a public HTTPS image URL.");
    const response = await fetch(url.href, {
      signal: AbortSignal.timeout(25000),
      credentials: "omit",
      headers: { "User-Agent": "Vellum notes app (image download)" },
    });
    if (new URL(response.url).protocol !== "https:") throw Error("Image redirects must use HTTPS.");
    const type = (response.headers.get("content-type") || "").split(";")[0];
    if (!response.ok || !type.startsWith("image/") || type === "image/svg+xml")
      throw Error("This URL did not return a supported image.");
    const reader = response.body.getReader(),
      chunks = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 20 * 1024 * 1024) {
        await reader.cancel();
        throw Error("Image exceeds 20 MB.");
      }
      chunks.push(Buffer.from(value));
    }
    return { type, data: Buffer.concat(chunks).toString("base64") };
  });
  require("./ai.cjs")({
    app,
    ipcMain,
    safeStorage: require("electron").safeStorage,
    net: require("electron").net,
    trusted,
  });
  require("./updates.cjs")({ app, ipcMain, dialog, trusted });
  require("./pdf.cjs")({
    app,
    ipcMain,
    dialog,
    BrowserWindow,
    trusted,
    getParent: () => mainWindow,
  });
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
        ".wasm": "application/wasm",
        ".mjs": "text/javascript",
        ".ogg": "audio/ogg",
        ".mp3": "audio/mpeg",
      };
      res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'",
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
    let closing = false,
      recoveringRenderer = false,
      lastCrash = 0;
    const window = mainWindow;
    window.webContents.on("render-process-gone", async (_event, details) => {
      if (closing || window.isDestroyed() || recoveringRenderer || details.reason === "clean-exit")
        return;
      recoveringRenderer = true;
      try {
        const log = path.join(app.getPath("userData"), "renderer-recovery.log");
        try {
          if (fs.existsSync(log) && fs.statSync(log).size > 65536) fs.writeFileSync(log, "");
          fs.appendFileSync(
            log,
            JSON.stringify({
              at: new Date().toISOString(),
              reason: details.reason,
              exitCode: details.exitCode,
              version: app.getVersion(),
            }) + "\n",
          );
        } catch (error) {
          console.error("Could not save renderer diagnostics", error);
        }
        const memory = process.getSystemMemoryInfo();
        pendingCrash = {
          at: new Date().toISOString(),
          reason: details.reason,
          exitCode: details.exitCode,
          meaning: meaningOfExit(details),
          version: app.getVersion(),
          system: `${process.platform} ${process.getSystemVersion()}, Electron ${process.versions.electron}`,
          memory: `${Math.round(memory.free / 1024)} MB free of ${Math.round(memory.total / 1024)} MB`,
          engine: engineLines(),
          dumps: app.getPath("crashDumps"),
        };
        // Reopen straight away and show the report inside the app. If it crashes again at once,
        // the app cannot show it, so use a system box that can still copy the details.
        const again = Date.now() - lastCrash < 60000;
        lastCrash = Date.now();
        let choice = { response: 0 };
        while (again) {
          choice = await dialog.showMessageBox(window, {
            type: "error",
            title: "Reopen Vellum",
            message: "Vellum’s display stopped unexpectedly again.",
            detail: Object.entries(pendingCrash)
              .map(([key, value]) => `${key}: ${value}`)
              .join("\n"),
            buttons: ["Reload Vellum", "Copy details", "Close"],
            defaultId: 0,
            cancelId: 2,
            noLink: true,
          });
          if (choice.response !== 1) break;
          clipboard.writeText(JSON.stringify(pendingCrash, null, 2));
        }
        if (window.isDestroyed()) return;
        if (choice.response === 0) window.webContents.reload();
        else {
          closing = true;
          window.destroy();
        }
      } catch (error) {
        console.error("Renderer recovery failed", error);
      } finally {
        recoveringRenderer = false;
      }
    });
    mainWindow.loadURL(origin + "/app");
    mainWindow.once("ready-to-show", () => mainWindow.show());
    mainWindow.on("maximize", () => mainWindow.webContents.send("vellum-window-state", true));
    mainWindow.on("unmaximize", () => mainWindow.webContents.send("vellum-window-state", false));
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
if (primary)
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
