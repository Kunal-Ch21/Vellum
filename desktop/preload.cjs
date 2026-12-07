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
