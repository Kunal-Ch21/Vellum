/*!
 * Vellum project attribution
 * Project maintainer: KUNAL CHERALA
 * Canonical repository: https://github.com/Kunal-Ch21/Vellum
 * Third-party notices and licenses remain applicable.
 */
const { contextBridge, ipcRenderer } = require("electron");
// Deliberately narrow bridge: no Node, arbitrary IPC or filesystem exposure.
contextBridge.exposeInMainWorld("vellumWindow", {
  minimize: () => ipcRenderer.invoke("vellum-window", "minimize"),
  maximize: () => ipcRenderer.invoke("vellum-window", "maximize"),
  close: () => ipcRenderer.invoke("vellum-window", "close"),
  isMaximized: () => ipcRenderer.invoke("vellum-window", "state"),
  onState: (callback) => {
    const listener = (_event, maximized) => callback(maximized);
    ipcRenderer.on("vellum-window-state", listener);
    return () => ipcRenderer.removeListener("vellum-window-state", listener);
  },
});

contextBridge.exposeInMainWorld("vellumFiles", {
  onOpen: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("vellum-open-workspace", listener);
    return () => ipcRenderer.removeListener("vellum-open-workspace", listener);
  },
  invoke: (action, data) => ipcRenderer.invoke("vellum-files", action, data),
});
contextBridge.exposeInMainWorld("vellumUpdates", {
  invoke: (action) => ipcRenderer.invoke("vellum-updates", action),
});

contextBridge.exposeInMainWorld("vellumPdf", {
  render: (request) => ipcRenderer.invoke("vellum-render-pdf", request),
  save: (request) => ipcRenderer.invoke("vellum-save-pdf", request),
});

contextBridge.exposeInMainWorld("vellumImage", {
  fetch: (url) => ipcRenderer.invoke("vellum-image", url),
  search: (url) => ipcRenderer.invoke("vellum-image-search", url),
  clipboard: () => ipcRenderer.invoke("vellum-clipboard"),
});

contextBridge.exposeInMainWorld("vellumAi", {
  invoke: (action, data) => ipcRenderer.invoke("vellum-ai", action, data),
});

contextBridge.exposeInMainWorld("vellumCrash", {
  take: () => ipcRenderer.invoke("vellum-crash"),
});
