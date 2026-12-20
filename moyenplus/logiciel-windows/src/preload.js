const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mpDesktop', {
  savePDF: o => ipcRenderer.invoke('save-pdf', o),
  openDataDir: () => ipcRenderer.invoke('open-data-dir')
});
