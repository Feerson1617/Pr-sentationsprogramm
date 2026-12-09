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
const { writeFile } = require("node:fs/promises");
protocol.registerSchemesAsPrivileged([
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
  let main;
  function create() {
    main = new BrowserWindow({
      width: 1500,
      height: 940,
      minWidth: 750,
      minHeight: 540,
      title: "Folio",
      backgroundColor: "#f6f6f3",
      webPreferences: {
        preload: join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        backgroundThrottling: false,
      },
    });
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
    main.webContents.on("will-prevent-unload", (e) => {
      const choice = dialog.showMessageBoxSync(main, {
        type: "warning",
        message: "Der letzte Stand wird noch gespeichert.",
        buttons: ["Weiterarbeiten", "Trotzdem schließen"],
        defaultId: 0,
        cancelId: 0,
      });
      if (choice === 1) e.preventDefault();
    });
    main.loadURL("folio://studio/index.html");
  }
  app.whenReady().then(() => {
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
    ipcMain.handle("save-pdf", async (e, name) => {
      if (
        e.sender !== main?.webContents ||
        e.senderFrame.url !== "folio://studio/index.html"
      )
        throw Error("Unbekannte Ansicht.");
      const { canceled, filePath } = await dialog.showSaveDialog(main, {
        defaultPath: String(name).replace(/[/\\:]/g, "-") + ".pdf",
        filters: [{ name: "PDF", extensions: ["pdf"] }],
      });
      if (canceled || !filePath) return false;
      const bytes = await main.webContents.printToPDF({
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: false,
      });
      await writeFile(extname(filePath) ? filePath : filePath + ".pdf", bytes);
      return true;
    });
    create();
    app.on("activate", () => {
      if (!BrowserWindow.getAllWindows().length) create();
    });
  });
  app.on("second-instance", () => main?.focus());
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
