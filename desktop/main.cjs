const {
  app,
  BrowserWindow,
  session,
  protocol,
  net,
  ipcMain,
  dialog,
  Menu,
} = require("electron");
const { join, resolve, sep, extname } = require("node:path");
const { pathToFileURL } = require("node:url");
const { atomic } = require("./library.cjs");
const { dirname, basename } = require("node:path");
const testProfile = require("./test-profile.cjs").configureTestProfile(
  app,
  require("../package.json").folioVariant,
);
app.commandLine.appendSwitch(
  "force-webrtc-ip-handling-policy",
  "disable_non_proxied_udp",
);
protocol.registerSchemesAsPrivileged([
  {
    scheme: "folio-app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
  {
    scheme: "folio",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      codeCache: true,
      corsEnabled: true,
    },
  },
]);
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let instances, library;
  let main,
    quitting = false;
  const inbox = require("./open-files.cjs").finderInbox(() => {
    if (!library || quitting) return;
    if (!main || main.isDestroyed()) create();
    else main.webContents.send("finder-open");
  });
  if (!testProfile) app.on("open-file", (event, path) => {
    event.preventDefault();
    inbox.add(path);
  });
  app.on("before-quit", () => {
    quitting = true;
  });
  function create() {
    main = new BrowserWindow({
      width: 1500,
      height: 940,
      minWidth: 750,
      minHeight: 540,
      title: testProfile ? "FolioTest – Testversion" : "Folio",
      backgroundColor: "#f6f6f3",
      webPreferences: {
        preload: join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
    main.webContents.setWebRTCIPHandlingPolicy("disable_non_proxied_udp");
    main.webContents.setWindowOpenHandler(({ url }) =>
      url === "about:blank"
        ? {
            action: "allow",
            overrideBrowserWindowOptions: {
              width: 840,
              height: 640,
              title: "Referentenansicht",
              webPreferences: {
                sandbox: true,
                nodeIntegration: false,
                contextIsolation: true,
              },
            },
          }
        : { action: "deny" },
    );
    main.webContents.on("will-navigate", (e, url) => {
      if (url !== "folio://studio/index.html") e.preventDefault();
    });
    const win = main;
    let closing = false,
      allowClose = false;
    win.on("close", async (e) => {
      if (
        allowClose ||
        win.webContents.isCrashed() ||
        win.webContents.getURL() !== "folio://studio/index.html"
      )
        return;
      e.preventDefault();
      if (closing) return;
      closing = true;
      // Await the renderer's serialized writer with the IPC event loop free.
      // A synchronous modal here would block the very save it is waiting for.
      let saved = false;
      try {
        saved = await win.webContents.executeJavaScript(
          "window.folioFlushForClose?.() ?? true",
        );
      } catch {}
      if (!saved) {
        const { response } = await dialog.showMessageBox(win, {
          type: "warning",
          message: "Der letzte Stand konnte nicht gespeichert werden.",
          buttons: [
            "Weiterarbeiten",
            "Ungesicherte Änderungen verwerfen und schließen",
          ],
          defaultId: 0,
          cancelId: 0,
        });
        if (response === 0) {
          closing = false;
          quitting = false;
          return;
        }
      }
      allowClose = true;
      if (quitting) app.quit();
      else win.close();
    });
    win.webContents.on("will-prevent-unload", (e) => {
      if (allowClose) e.preventDefault();
    });
    main.webContents.on("will-frame-navigate", (event) => {
      if (event.isMainFrame || event.url === "about:blank") return;
      const from = event.initiator?.url;
      if (event.url === "about:srcdoc" && from?.startsWith("folio-app:"))
        return;
      if (!URL.canParse(event.url)) {
        event.preventDefault();
        return;
      }
      const target = new URL(event.url);
      if (
        target.protocol !== "folio-app:" ||
        (from?.startsWith("folio-app:") &&
          new URL(from).hostname !== target.hostname)
      )
        event.preventDefault();
    });
    const stopOCR=()=>{if(process.platform==="darwin")require("./mac-image.cjs").stopRecognition();};
    main.webContents.on("did-start-navigation", (details) => {
      if (details.isMainFrame && !details.isSameDocument) {stopOCR();void instances.clear();}
    });
    win.webContents.on("render-process-gone",stopOCR);
    win.webContents.on("destroyed",()=>{stopOCR();void instances.clear();});
    main.loadURL("folio://studio/index.html");
  }
  app.whenReady().then(async () => {
    // All supported desktop resources have local protocol handlers. Route any
    // residual proxy-aware traffic to a loopback listener that refuses every connection.
    const unavailable = require("node:net").createServer((socket) =>
      socket.destroy(),
    );
    await new Promise((ok, fail) => {
      unavailable.once("error", fail);
      unavailable.listen(0, "127.0.0.1", ok);
    });
    unavailable.unref();
    app.once("will-quit", () => unavailable.close());
    await session.defaultSession.setProxy({
      mode: "fixed_servers",
      proxyRules: "127.0.0.1:" + unavailable.address().port,
      proxyBypassRules: "<-loopback>",
    });
    const root = resolve(__dirname, "../dist");
    protocol.handle("folio", (req) => {
      const u = new URL(req.url);
      const path = resolve(root, "." + decodeURIComponent(u.pathname));
      if (u.host !== "studio" || !path.startsWith(root + sep))
        return new Response(null, { status: 404 });
      return net.fetch(pathToFileURL(path).href);
    });
    session.defaultSession.setPermissionRequestHandler((_wc, permission, cb) =>
      cb(permission === "fullscreen"),
    );
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        { role: "appMenu" },
        { role: "editMenu" },
        { role: "viewMenu" },
        { role: "windowMenu" },
      ]),
    );
    const handle = (channel, fn) =>
      ipcMain.handle(channel, async (e, ...args) => {
        if (
          e.sender !== main?.webContents ||
          e.senderFrame !== main.webContents.mainFrame ||
          e.senderFrame.url !== "folio://studio/index.html"
        )
          throw Error("Unbekannte Ansicht.");
        return fn(...args);
      });
    if (process.platform === "darwin") {
      handle("presentation-screen", (mode) =>
        require("./presentation-screen.cjs").change(main, mode),
      );
      const { decodeHEIF, pasteImages, recognizeText, cancelRecognition, generateQR } = require("./mac-image.cjs");
      handle("decode-heif", (bytes) => decodeHEIF(app.isPackaged, bytes));
      handle("paste-images", () => pasteImages(app.isPackaged));
      handle("recognize-text", (bytes, token) => recognizeText(app.isPackaged, bytes, token));
      handle("recognize-text-cancel", (token) => cancelRecognition(token));
      handle("generate-qr", (value) => generateQR(app.isPackaged, value));
    }
    const camera = require("./document-camera.cjs").documentCamera(
      () => main,
      handle,
    );
    instances = require("./app-host.cjs").appHost(() => main, camera);
    library = require("./library-ipc.cjs").attachLibrary({
      app,
      inbox,
      testRoot: testProfile?.material,
      dialog,
      handle,
      window: () => main,
    });
    require("./app-library.cjs").attachApps({
      handle,
      dialog,
      window: () => main,
      library: library.current,
      scratch: join(app.getPath("userData"), "Ausstehende-Webimporte"),
      verify: library.verify,
      instances,
    });
    const printOptions = {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false,
    };
    handle("render-pdf", () => main.webContents.printToPDF(printOptions));
    handle("print-layers", async () => {
      const color = main.getBackgroundColor();
      main.setBackgroundColor("#00000000");
      try {
        return await main.webContents.printToPDF({
          ...printOptions,
          printBackground: false,
        });
      } finally {
        main.setBackgroundColor(color);
      }
    });
    handle("save-project", async (name, data) => {
      const result = await dialog.showSaveDialog(main, {
        defaultPath: String(name).replace(/[/\\:]/g, "-") + ".folio",
        filters: [{ name: "Folio-Projekt", extensions: ["folio"] }],
      });
      if (result.canceled || !result.filePath) return;
      const project = JSON.parse(data);
      if (require("./app-resources.cjs").appRefs(project).length) {
        await require("./app-resources.cjs").portable(
          join(library.current().root, ".folio-apps"),
          project,
          result.filePath,
        );
        return;
      }
      await atomic(dirname(result.filePath), basename(result.filePath), data);
    });
    handle("save-pdf", async (name, composed) => {
      const { canceled, filePath } = await dialog.showSaveDialog(main, {
        defaultPath: String(name).replace(/[/\\:]/g, "-") + ".pdf",
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (canceled || !filePath) return false;
      const bytes = composed
        ? Buffer.from(composed)
        : await main.webContents.printToPDF(printOptions);
      const target = extname(filePath) ? filePath : filePath + ".pdf";
      await atomic(dirname(target), basename(target), bytes);
      return true;
    });
    create();
    app.on("activate", () => {
      if (!BrowserWindow.getAllWindows().length) create();
    });
  });
  // WebView focus can briefly change during a drag on macOS. A transfer
  // to a different Folio window is a genuine interruption.
  app.on("browser-window-focus", (_event, focused) => {
    if (main && focused !== main && !main.isDestroyed() && !main.webContents.isDestroyed())
      main.webContents.send("other-window-focused");
  });
  app.on("second-instance", () => main?.focus());
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
