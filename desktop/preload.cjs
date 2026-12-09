const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("folioDesktop", {
  savePDF: (name) => ipcRenderer.invoke("save-pdf", name),
});
