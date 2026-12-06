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
