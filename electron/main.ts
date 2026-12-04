import { app, BrowserWindow, ipcMain, protocol, net, shell } from 'electron';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'vellum',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);
let window: BrowserWindow | null = null;
let rendererReady = false;
let pending: string[] = [];
if (!app.requestSingleInstanceLock()) app.quit();
function queue(files: string[]) {
  pending.push(...files.filter((f) => f.toLowerCase().endsWith('.vlm')));
  void deliver();
}
async function deliver() {
  if (!window || !rendererReady) return;
  for (const filename of pending.splice(0)) {
    try {
      const info = await stat(filename);
      if (!info.isFile() || info.size > 1024 * 1024 * 1024) continue;
      const bytes = await readFile(filename);
      window.webContents.send('vellum:open-file', Array.from(bytes));
    } catch (e) {
      console.error('Unable to open Vellum file', e);
    }
  }
}
app.on('second-instance', (_event, argv) => {
  queue(argv);
  if (window?.isMinimized()) window.restore();
  window?.focus();
});
app.on('open-file', (event, file) => {
  event.preventDefault();
  queue([file]);
});
queue(process.argv);
app.whenReady().then(async () => {
  protocol.handle('vellum', (request) => {
    const url = new URL(request.url);
    let relative = decodeURIComponent(url.pathname);
    if (relative.endsWith('/')) relative += 'index.html';
    if (!path.extname(relative)) relative += '/index.html';
    const root = path.resolve(__dirname, '../out');
    const target = path.resolve(root, '.' + relative);
    if (url.host !== 'studio' || !target.startsWith(root + path.sep))
      return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(target).toString());
  });
  window = new BrowserWindow({
    width: 1500,
    height: 960,
    minWidth: 420,
    minHeight: 620,
    frame: false,
    backgroundColor: '#fcfcf9',
    title: 'Vellum',
    icon: path.join(__dirname, '../public/icon-512.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  const dev = process.env.VELLUM_DEV_URL;
  if (dev && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(dev)) {
    await window.loadURL(dev);
  } else await window.loadURL('vellum://studio/');
  window.webContents.on('will-navigate', (event, url) => {
    const allowed = dev ? url.startsWith(dev + '/') : url.startsWith('vellum://studio/');
    if (!allowed) {
      event.preventDefault();
      if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    }
  });
  window.on('closed', () => {
    window = null;
    rendererReady = false;
  });
});
ipcMain.on('vellum:renderer-ready', () => {
  rendererReady = true;
  void deliver();
});
ipcMain.on('vellum:minimize', () => window?.minimize());
ipcMain.on('vellum:maximize', () => {
  if (window?.isMaximized()) window.unmaximize();
  else window?.maximize();
});
ipcMain.on('vellum:close', () => window?.close());
ipcMain.handle('vellum:initial-theme', async () => {
  try {
    const config = JSON.parse(
      await readFile(path.join(process.resourcesPath, 'initial-config.json'), 'utf8'),
    );
    return ['paper', 'midnight', 'sepia', 'nord'].includes(config.theme) ? config.theme : undefined;
  } catch {
    return undefined;
  }
});
app.on('window-all-closed', () => app.quit());
