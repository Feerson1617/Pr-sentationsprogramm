const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("folioDesktop", {
  saveProject: (name, data) => ipcRenderer.invoke("save-project", name, data),
  savePDF: (name, bytes) => ipcRenderer.invoke("save-pdf", name, bytes),
  printLayers: () => ipcRenderer.invoke("print-layers"),
  open: (...args) => ipcRenderer.invoke("library-open", ...args),
  init: (...args) => ipcRenderer.invoke("library-init", ...args),
  preserve: (...args) => ipcRenderer.invoke("library-legacy", ...args),
  save: (...args) => ipcRenderer.invoke("library-save", ...args),
  changed: (...args) => ipcRenderer.invoke("library-changed", ...args),
  manage: (...args) => ipcRenderer.invoke("library-manage", ...args),
  restored: (token) => ipcRenderer.invoke("library-restored", token),
  protect: (ids) => ipcRenderer.invoke("library-protect", ids),
  catalog: () => ipcRenderer.invoke("library-catalog"),
  versions: (...args) => ipcRenderer.invoke("library-versions", ...args),
  recover: (...args) => ipcRenderer.invoke("library-recover", ...args),
});
