const { contextBridge, ipcRenderer, webUtils } = require("electron");
async function libraryCall(name, ...args) {
  try {
    return await ipcRenderer.invoke(name, ...args);
  } catch (e) {
    throw Error(
      String(e.message).replace(
        /^Error invoking remote method '[^']+': (Error: )?/,
        "",
      ),
    );
  }
}
contextBridge.exposeInMainWorld("folioDesktop", {
  ...(process.platform === "darwin"
    ? {
        presentationScreen: (mode) =>
          ipcRenderer.invoke("presentation-screen", mode),
        decodeHEIF: (bytes) => ipcRenderer.invoke("decode-heif", bytes),
        pasteImages: () => ipcRenderer.invoke("paste-images"),
        recognizeText: (bytes, token) =>
          ipcRenderer.invoke("recognize-text", bytes, token),
        cancelRecognition: (token) =>
          ipcRenderer.invoke("recognize-text-cancel", token),
        generateQR: (value) => ipcRenderer.invoke("generate-qr", value),
      }
    : {}),
  camera: {
    acquire: () => ipcRenderer.invoke("camera-acquire"),
    release: (token) => ipcRenderer.invoke("camera-release", token),
  },
  apps: {
    permissions: (callback) => {
      const handler = (_event, token, types) => callback(token, types);
      ipcRenderer.on("apps-permissions", handler);
      return () => ipcRenderer.removeListener("apps-permissions", handler);
    },
    list: () => ipcRenderer.invoke("apps-list"),
    catalog: () => ipcRenderer.invoke("apps-list", true),
    cancel: (token) => ipcRenderer.invoke("apps-cancel", token),
    check: (refs) => ipcRenderer.invoke("apps-availability", refs),
    startMedia: (ref) => ipcRenderer.invoke("media-start", ref),
    fromFile: (file, media = false) =>
      ipcRenderer.invoke("apps-drop", webUtils.getPathForFile(file), media),
    builtin: (name) => ipcRenderer.invoke("apps-builtin", name),
    embed: (selections) => ipcRenderer.invoke("apps-embed", selections),
    choose: (kind) => ipcRenderer.invoke("apps-choose", kind),
    card: (data, token) => ipcRenderer.invoke("apps-card", data, token),
    usage: (id) => ipcRenderer.invoke("apps-usage", id),
    remove: (id, version) => ipcRenderer.invoke("apps-delete", id, version),
    start: (ref) => ipcRenderer.invoke("apps-start", ref),
    stop: (token) => ipcRenderer.invoke("apps-stop", token),
    project: (file) =>
      ipcRenderer.invoke("apps-import-project", webUtils.getPathForFile(file)),
  },
  finderNext: () => libraryCall("finder-next"),
  onFinderOpen: (callback) => {
    const handler = () => callback();
    ipcRenderer.on("finder-open", handler);
    return () => ipcRenderer.removeListener("finder-open", handler);
  },
  onOtherWindowFocus: (callback) => {
    const handler = () => callback();
    ipcRenderer.on("other-window-focused", handler);
    return () => ipcRenderer.removeListener("other-window-focused", handler);
  },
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
  renderPDF: () => ipcRenderer.invoke("render-pdf"),
  open: (...args) => libraryCall("library-open", ...args),
  project: (id, key) => ipcRenderer.invoke("library-project", id, key),
  summary: (id) => ipcRenderer.invoke("library-summary", id),
  init: (...args) => ipcRenderer.invoke("library-init", ...args),
  preserve: (...args) => ipcRenderer.invoke("library-legacy", ...args),
  save: (...args) => libraryCall("library-save", ...args),
  changed: (...args) => libraryCall("library-changed", ...args),
  finder: (type, id) => libraryCall("library-finder", type, id),
  emergency: () => libraryCall("library-emergency"),
  manage: (...args) => libraryCall("library-manage", ...args),
  restored: (token) => ipcRenderer.invoke("library-restored", token),
  protect: (ids) => ipcRenderer.invoke("library-protect", ids),
  collection: (action, p) =>
    ipcRenderer.invoke("library-collection", action, p),
  catalog: () => ipcRenderer.invoke("library-catalog"),
  versions: (...args) => ipcRenderer.invoke("library-versions", ...args),
  recover: (...args) => ipcRenderer.invoke("library-recover", ...args),
});
