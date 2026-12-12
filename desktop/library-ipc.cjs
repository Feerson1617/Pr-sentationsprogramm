const fs = require("node:fs/promises");
const { join, basename } = require("node:path");
const {
  LibraryStore,
  atomic,
  optional,
  hash,
  encode,
  filename,
} = require("./library.cjs");
function attachLibrary({
  app,
  dialog,
  handle,
  window,
  testRoot,
  verify = require("./verify.cjs").rendererVerifier(window, handle),
}) {
  const local = app.getPath("userData"),
    config = join(local, "material.json");
  let store,
    cfg,
    restoration,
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
        throw e;
      });
    });
  async function configure(path) {
    if (testRoot) require("./test-profile.cjs").checkTestLibrary(testRoot, path);
    await atomic(local, basename(config), JSON.stringify({ root: path }));
    cfg = { root: path };
    store = new LibraryStore(path, local, verify);
  }
  serial("library-open", async (lazy = false) => {
    cfg = JSON.parse((await optional(config)) ?? "null");
    if (testRoot) require("./test-profile.cjs").checkTestLibrary(testRoot, cfg?.root ?? testRoot);
    const path =
      testRoot ?? cfg?.root ??
      join(
        process.env.FOLIO_TEST_DOCUMENTS || app.getPath("documents"),
        "Folio-Materialbibliothek",
      );
    if (cfg) await fs.access(path); // A disconnected volume must never become an empty library.
    store = new LibraryStore(path, local, verify);
    store.lazy = lazy === true;
    return { workspace: await store.open(), first: !cfg, path };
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
  serial("library-collection", (action, p) =>
    require("./collection.cjs").command(store.root, action, p),
  );
  serial("library-project", (id, key) => store.project(id, key));
  serial("library-summary", (id) => store.summary(id));
  serial("library-save", (delta) => store.save(delta));
  serial("library-changed", () => store.changed());
  serial("library-catalog", () => store.catalog());
  serial("library-versions", (id) => store.versions(id));
  serial("library-recover", (id, key) => store.recover(id, key));
  const choose = async (title) => {
    const r = await dialog.showOpenDialog(window(), {
      title,
      properties: ["openDirectory", "createDirectory"],
    });
    return r.canceled ? null : r.filePaths[0];
  };
  serial("library-manage", async (action) => {
    if (testRoot) throw Error("FolioTest verwendet eine feste, getrennte Testbibliothek. Importiere bei Bedarf Kopien einzelner Unterrichtsdateien.");
    if (!["open", "backup", "salvage", "restore"].includes(action))
      throw Error("Unbekannte Bibliotheksaktion.");
    const path = await choose(
      {
        open: "Bibliotheksordner wählen",
        salvage: "Ziel für Material und beschädigte Originaldateien",
        backup: "Ziel für eine unabhängige Sicherung",
        restore: "Gesicherte Bibliothek auswählen",
      }[action],
    );
    if (!path) return null;
    if (action === "backup" || action === "salvage")
      return store.copyTo(path, { salvage: action === "salvage" });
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
    await configure(next);
    return next;
  });
  return { current: () => store, verify };
}
module.exports = { attachLibrary };
