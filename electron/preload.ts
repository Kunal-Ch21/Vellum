import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('vellumDesktop', {
  minimize: () => ipcRenderer.send('vellum:minimize'),
  maximize: () => ipcRenderer.send('vellum:maximize'),
  close: () => ipcRenderer.send('vellum:close'),
  getInitialTheme: () => ipcRenderer.invoke('vellum:initial-theme'),
  onOpenFile: (cb: (bytes: number[]) => void) => {
    const fn = (_event: Electron.IpcRendererEvent, bytes: number[]) => cb(bytes);
    ipcRenderer.on('vellum:open-file', fn);
    ipcRenderer.send('vellum:renderer-ready');
    return () => ipcRenderer.removeListener('vellum:open-file', fn);
  },
});
