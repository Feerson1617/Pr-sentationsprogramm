const fs = require("node:fs/promises");
const { join, basename, sep } = require("node:path");
const {
  LibraryStore,
  atomic,
  optional,
  hash,
  encode,
  filename,
} = require("./library.cjs");
const finder = require("./finder-library.cjs");
const location = require("./library-location.cjs");
function attachLibrary({
  app,
  dialog,
  handle,
  window,
  testRoot,
  inbox,
  verify = require("./verify.cjs").rendererVerifier(window, handle),
}) {
  const local = app.getPath("userData"),
    config = join(local, "material.json");
  const cloudRoot = () =>
    join(app.getPath("home"), "Library", "Mobile Documents", "com~apple~CloudDocs");
  const inCloud = (path) => path === cloudRoot() || path.startsWith(cloudRoot() + sep);
  async function requireCloud() {
    const dir = cloudRoot();
    if (!(await finder.stat(dir))?.isDirectory() || (await fs.realpath(dir)) !== dir)
      throw Error("iCloud Drive ist auf diesem Mac nicht verfügbar. Bitte im Finder prüfen.");
    return dir;
  }
  let store,
    cfg,
    restoration,
    rescued,
    queue = Promise.resolve();
  const serial = (name, fn) =>
    handle(name, (...args) => {
      const task = queue.then(() => fn(...args));
      queue = task.catch(() => {});
      return task.catch((e) => {
        if (["ENOSPC", "EDQUOT"].includes(e.code))
          throw Error(
            "Speicherplatz erschöpft. Platz freigeben und erneut speichern.",
          );
        if (e.code && store?.tree)
          throw Error(
            "Bibliothek nicht verfügbar oder nicht beschreibbar. Speicherort und Zugriffsrechte prüfen.",
          );
        throw e;
      });
    });
  async function configure(path, prepared) {
    if (testRoot)
      require("./test-profile.cjs").checkTestLibrary(testRoot, path);
    const next = prepared ?? new LibraryStore(path, local, verify);
    const tree = await finder.check(next);
    const settings = { root: path, ...(tree ? { tree } : {}) };
    await atomic(local, basename(config), JSON.stringify(settings));
    cfg = settings;
    store = next;
  }
  if (inbox) serial("finder-next", () => inbox.next(store));
  serial("library-open", async (lazy = false) => {
    cfg = JSON.parse((await optional(config)) ?? "null");
    if (testRoot)
      require("./test-profile.cjs").checkTestLibrary(
        testRoot,
        cfg?.root ?? testRoot,
      );
    const path =
      testRoot ??
      cfg?.root ??
      join(
        process.env.FOLIO_TEST_DOCUMENTS || app.getPath("documents"),
        "Folio-Materialbibliothek",
      );
    const reader = new LibraryStore(path, local, verify);
    reader.tree = cfg?.tree;
    if (store?.root === reader.root) reader.emergency = store.emergency;
    if (!store) store = reader;
    if (cfg) await finder.check(reader);
    reader.lazy = lazy === true;
    const workspace = await reader.open();
    store = reader;
    const emergency = !!(await finder.stat(location.rescuePath(reader)));
    if (emergency)
      workspace.issues.push(
        "Es liegt eine lokale Notfallkopie vor. In der Materialbibliothek unter Bibliotheksspeicherort als Kopie sichern.",
      );
    return { workspace, first: !cfg, path, tree: !!reader.tree, icloud: inCloud(path), emergency };
  });
  serial("library-legacy", async (raw) => {
    const data = JSON.stringify(raw);
    await atomic(join(local, "Migration"), hash(data) + ".json", data);
  });
  serial("library-init", async (w) => {
    if (cfg) throw Error("Bibliothek ist bereits eingerichtet.");
    const key = hash(JSON.stringify([w.entries, w.folders]));
    const target = join(store.root, "Import-" + key);
    if (
      !(await fs.stat(target).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      }))
    ) {
      const stage = await fs.mkdtemp(join(store.root, ".migration-"));
      try {
        for (const [type, objects] of [
          ["folder", w.folders],
          ["project", w.entries],
        ]) {
          for (const obj of objects) {
            const id = type === "folder" ? obj.id : obj.doc.id;
            const raw = encode(type, id, obj, null),
              name = filename(type, id, obj.doc?.name ?? obj.name);
            await atomic(stage, name, raw);
            if ((await fs.readFile(join(stage, name), "utf8")) !== raw)
              throw Error("Migration konnte nicht verifiziert werden.");
            await store.snapshot(type, id, hash(raw), raw);
          }
        }
        await fs.rename(stage, target);
      } finally {
        await fs.rm(stage, { recursive: true, force: true });
      }
    }
    await store.open();
    await store.save({ changes: [], active: w.active, live: w.live });
    const lazy = store.lazy;
    await configure(store.root);
    store.lazy = lazy;
    return store.open();
  });
  serial("library-protect", async (ids) => {
    for (const id of ids) {
      const f = store.bases.get("project:" + id);
      if (f?.raw) await store.snapshot("project", id, f.key, f.raw);
    }
  });
  serial("library-restored", async (token) => {
    if (!restoration || token !== restoration.token)
      throw Error("Die Sicherungsauswahl ist abgelaufen.");
    const { path, signature } = restoration;
    restoration = null;
    if (
      (await new LibraryStore(path, local, verify).scan()).signature !==
      signature
    )
      throw Error("Die Wiederherstellung wurde zwischenzeitlich geändert.");
    await configure(path);
    return path;
  });
  serial("apps-availability", (refs) =>
    require("./app-resources.cjs").availability(
      join(store.root, ".folio-apps"),
      refs,
      store.resourceStamps,
    ),
  );
  serial("library-collection", async (action, p) => {
    if (store.tree) await finder.check(store);
    return require("./collection.cjs").command(store.root, action, p);
  });
  serial("library-project", (id, key) => store.project(id, key));
  serial("library-summary", (id) => store.summary(id));
  serial("library-save", async (delta) => {
    try {
      const answer = await store.save(delta);
      if (
        !answer?.needLiveDoc &&
        store.emergency &&
        (delta.changes.length || delta.live?.doc)
      ) {
        const file = location.rescuePath(store);
        if (
          JSON.parse(await fs.readFile(file, "utf8")).checksum ===
          store.emergency
        )
          await fs.unlink(file);
        store.emergency = null;
      }
      return answer;
    } catch (e) {
      if (!store.tree) throw e;
      let protectedCopy = false;
      try {
        protectedCopy = await location.protect(store, delta);
      } catch {}
      const message =
        e.code || e.message.includes("/")
          ? "Speicherort nicht verfügbar oder nicht beschreibbar."
          : e.message;
      if (protectedCopy === "incomplete")
        throw Error(message + " Lokale Notfallkopie unvollständig. Medien fehlen oder sind beschädigt. Fenster offen lassen, Speicherort wieder verbinden und erneut sichern.");
      if (protectedCopy === "folders")
        throw Error(message + " Ordneränderungen sind lokal vorgemerkt. Fenster offen lassen und nach dem Verbinden erneut speichern.");
      throw Error(
        message +
          (protectedCopy
            ? " Lokale Notfallkopie auf diesem Mac gespeichert. Mit „Kopie sichern“ separat ablegen."
            : " Bitte das Fenster offen lassen und erneut speichern."),
      );
    }
  });
  serial("library-changed", () => store.changed());
  serial("library-catalog", () => store.catalog());
  serial("library-versions", (id) => store.versions(id));
  serial("library-recover", (id, key) => store.recover(id, key));
  const choose = async (title, defaultPath) => {
    const r = await dialog.showOpenDialog(window(), {
      title,
      ...(defaultPath ? { defaultPath } : {}),
      properties: ["openDirectory", "createDirectory"],
    });
    return r.canceled ? null : r.filePaths[0];
  };
  serial("library-emergency", async () => {
    if (!store || !(await finder.stat(location.rescuePath(store))))
      throw Error("Keine lokale Notfallkopie für diese Bibliothek.");
    const dir = await choose("Separate Notfallkopie ablegen");
    if (!dir) return null;
    const { name, checksum } = await location.recover(store, await fs.realpath(dir));
    rescued = { root: store.root, checksum };
    return name;
  });
  serial("library-finder", async (type, id) => {
    await finder.check(store);
    const shell = require("electron").shell;
    if (!type) {
      if (await shell.openPath(store.root))
        throw Error("Bibliothek konnte nicht angezeigt werden.");
      return;
    }
    const base = store.bases.get(type + ":" + id);
    if (!["folder", "project"].includes(type) || !base?.path)
      throw Error("Bitte zuerst speichern und die Dateien laden.");
    await finder.inside(store, require("node:path").dirname(base.path));
    if ((await fs.lstat(base.path)).isSymbolicLink())
      throw Error("Verknüpfungen werden nicht geöffnet.");
    shell.showItemInFolder(base.path);
  });
  serial("library-manage", async (action, cloud = false) => {
    if (testRoot)
      throw Error(
        "FolioTest verwendet eine feste, getrennte Testbibliothek. Importiere bei Bedarf Kopien einzelner Unterrichtsdateien.",
      );
    if (action === "icloud" || action === "local") {
      const enable = action === "icloud";
      if (inCloud(store.root) === enable) return store.root;
      // Exporting an emergency copy deliberately retains the original.
      // Permit switching only after the current revision has been secured.
      const rescue = location.rescuePath(store);
      if (await finder.stat(rescue)) {
        const { raw, checksum } = JSON.parse(await fs.readFile(rescue, "utf8"));
        if (rescued?.root !== store.root || rescued.checksum !== checksum || hash(raw) !== checksum)
          throw Error("Bitte zuerst die lokale Notfallkopie sichern und den Bibliotheksstand prüfen.");
      }
      const destination = enable ? await requireCloud() : app.getPath("home");
      const prepared = await location.prepare(
        store, destination, "transfer", enable ? "Folio" : "Folio-Materialbibliothek",
      );
      await configure(prepared.root, prepared);
      return prepared.root;
    }
    if (
      !["open", "create", "transfer", "backup", "salvage", "restore"].includes(
        action,
      )
    )
      throw Error("Unbekannte Bibliotheksaktion.");
    const start = cloud === true ? await requireCloud() : undefined;
    const path = await choose(
      {
        open: "Bibliotheksordner wählen",
        transfer: "Ziel für die vollständige Bibliothekskopie wählen",
        create: "Ort für eine leere Bibliothek wählen",
        salvage: "Ziel für Material und beschädigte Originaldateien",
        backup: "Ziel für eine unabhängige Sicherung",
        restore: "Gesicherte Bibliothek auswählen",
      }[action],
      start,
    );
    if (!path) return null;
    if (action === "backup" || action === "salvage")
      return store.copyTo(path, { salvage: action === "salvage" });
    if (action !== "restore") {
      const prepared = await location.prepare(store, path, action);
      await configure(prepared.root, prepared);
      return prepared.root;
    }
    let next = path;
    const source = new LibraryStore(path, local, verify),
      inventory = await source.scan();
    if (action === "restore") {
      if (
        !inventory.entries.length &&
        !(await optional(join(path, ".folio-zweige.json")))
      )
        throw Error("Die Sicherung enthält keine verfügbaren Projekte.");
      const destination = await choose(
        "Zielordner für die wiederhergestellte Kopie",
      );
      if (!destination) return null;
      next = await source.copyTo(destination, { restore: true });
      const copy = new LibraryStore(next, local, verify),
        workspace = await copy.open();
      const token = require("node:crypto").randomUUID();
      restoration = { token, path: next, signature: copy.signature };
      return { workspace, token };
    }
  });
  return { current: () => store, verify };
}
module.exports = { attachLibrary };
