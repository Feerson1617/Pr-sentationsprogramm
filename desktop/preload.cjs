const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("folioDesktop", {
  onVerify: (callback) => {
    ipcRenderer.on("verify-material", async (_event, token, kind, value) => {
      let result = true;
      try {
        result = (await callback(kind, value)) ?? true;
      } catch (e) {
        result = String(e);
      }
      await ipcRenderer.invoke("library-verified", token, result);
    });
  },
  saveProject: (name, data) => ipcRenderer.invoke("save-project", name, data),
  savePDF: (name, bytes) => ipcRenderer.invoke("save-pdf", name, bytes),
  printLayers: () => ipcRenderer.invoke("print-layers"),
  open: (...args) => ipcRenderer.invoke("library-open", ...args),
  project: (id,key)=>ipcRenderer.invoke("library-project",id,key),
  summary: id=>ipcRenderer.invoke("library-summary",id),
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
