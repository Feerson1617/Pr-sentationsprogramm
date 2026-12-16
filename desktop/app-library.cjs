const fs = require("node:fs/promises");
const { join, basename } = require("node:path");
const { randomUUID } = require("node:crypto");
const {
  key,
  revision,
  verifyBlob,
  writeAtomic,
  ordinary,
  prepareBuild,
  publish,
  hash,
  appRefs,
  importPortable,
} = require("./app-resources.cjs");
const cardId = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
function validCard(card) {
  if (
    !cardId(card?.id) ||
    !key(card.rev) ||
    typeof card.name !== "string" ||
    !card.name.trim() ||
    typeof card.category !== "string" ||
    typeof card.favorite !== "boolean" ||
    typeof card.entry !== "string" ||
    (card.preview &&
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
        card.preview,
      ))
  )
    throw Error("Ungültige Anwendungskarte.");
  return card;
}
const namesIn = (dir) =>
  fs.readdir(dir).catch((error) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
async function cardVersions(root, id) {
  const file = await ordinary(root, join(root, "cards", id));
  const baseline = await fs.readFile(file, "utf8"),
    card = validCard(JSON.parse(baseline));
  if (!cardId(id) || card.id !== id) throw Error("Falsche Anwendungskennung.");
  const baselineKey = hash(baseline),
    versions = new Map([[baselineKey, { card, parents: [] }]]),
    issues = [];
  const files = [["cards/" + id, baseline]];
  const rel = "card-history/" + id;
  for (const name of (await namesIn(join(root, rel)))
    .filter((n) => !n.startsWith("."))
    .sort()) {
    try {
      const data = await fs.readFile(
        await ordinary(root, join(root, rel, name)),
        "utf8",
      );
      const entry = JSON.parse(data);
      if (
        !key(name) ||
        hash(data) !== name ||
        !Array.isArray(entry.parents) ||
        !entry.parents.length ||
        !entry.parents.every(key) ||
        (entry.card !== null && validCard(entry.card).id !== id)
      )
        throw Error("Ungültige Kartenrevision.");
      versions.set(name, entry);
      files.push([rel + "/" + name, data]);
    } catch {
      issues.push(
        id +
          " · Kartenrevision " +
          name +
          " unlesbar. Originaldatei ist erhalten.",
      );
    }
  }
  const parents = new Set(
    [...versions.values()].flatMap((entry) => entry.parents),
  );
  if ([...parents].some((id) => !versions.has(id)))
    issues.push(
      card.name + " · Kartenverlauf noch nicht vollständig synchronisiert.",
    );
  const heads = [...versions.keys()].filter((v) => !parents.has(v)).sort();
  const items = heads.flatMap((v) => {
    const value = versions.get(v).card;
    return value
      ? [
          {
            ...value,
            cardVersion: v,
            conflict: heads.length > 1,
            conflictSet:
              heads.length > 1 ? hash(JSON.stringify(heads)) : undefined,
          },
        ]
      : [];
  });
  return {
    heads,
    items,
    issues,
    files,
    missingParents: [...parents].filter((key) => !versions.has(key)),
  };
}
async function readCards(root, damaged) {
  const items = [],
    issues = [],
    files = [];
  const ids = (await namesIn(join(root, "cards")))
    .filter((n) => !n.startsWith("."))
    .sort();
  for (const id of await namesIn(join(root, "card-history")))
    if (!id.startsWith(".") && !ids.includes(id))
      issues.push(id + " · Basiskarte noch nicht synchronisiert.");
  for (const id of ids) {
    try {
      const result = await cardVersions(root, id);
      items.push(...result.items);
      issues.push(...result.issues);
      for (const key of result.missingParents)
        damaged?.set(
          ".folio-apps/card-history/" + id + "/" + key,
          "Übergeordnete Kartenrevision fehlt.",
        );
      files.push(...result.files);
    } catch {
      issues.push(
        id +
          " · Anwendungskarte beschädigt. Das Original bleibt erhalten. Der Build kann erneut importiert werden.",
      );
    }
  }
  return { items, issues, files };
}
async function writeCard(root, id, value, previous, resolveSet) {
  const state = await cardVersions(root, id).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!state) {
    if (previous || !value)
      throw Error("Anwendungskarte fehlt. Bitte Sammlung erneut öffnen.");
    const dir = join(root, "cards");
    await fs.mkdir(dir, { recursive: true });
    if (!(await fs.lstat(dir)).isDirectory())
      throw Error("Ungültiger Kartenordner.");
    const tmp = join(dir, "." + randomUUID());
    try {
      await fs.writeFile(tmp, JSON.stringify(value), { flag: "wx" });
      await fs.link(tmp, join(dir, id));
    } finally {
      await fs.rm(tmp, { force: true });
    }
    return;
  }
  if (
    state.issues.length ||
    !state.heads.includes(previous) ||
    (resolveSet !== undefined &&
      resolveSet !== hash(JSON.stringify(state.heads)))
  )
    throw Error(
      "Die Anwendungskarte wurde zwischenzeitlich geändert. Bitte die Sammlung erneut öffnen.",
    );
  const data = JSON.stringify({
    parents: resolveSet ? state.heads : [previous],
    card: value,
  });
  const history = join(root, "card-history");
  await fs.mkdir(history, { recursive: true });
  if (!(await fs.lstat(history)).isDirectory())
    throw Error("Ungültiger Verlaufsordner.");
  await writeAtomic(join(history, id), hash(data), data);
}
function attachApps({
  handle,
  dialog,
  window,
  library,
  verify,
  instances,
  scratch,
}) {
  const root = () => join(library().root, ".folio-apps"),
    pending = new Map();
  let workspace;
  async function localStage() {
    if (!workspace)
      workspace = (async () => {
        if (!scratch)
          return fs.mkdtemp(join(require("node:os").tmpdir(), "folio-builds-"));
        // The desktop holds the exclusive instance lock for this profile.
        await fs.rm(scratch, { recursive: true, force: true });
        await fs.mkdir(scratch, { recursive: true });
        return scratch;
      })();
    return workspace;
  }
  async function cancel(token) {
    const build = pending.get(token);
    if (build) {
      pending.delete(token);
      await fs.rm(build.stage, { recursive: true, force: true });
    }
  }
  let writes = Promise.resolve();
  function serial(channel, fn) {
    handle(channel, (...args) => {
      const job = writes.then(() => fn(...args));
      writes = job.catch(() => {});
      return job;
    });
  }
  handle("apps-list", async (report = false) => {
    const result = await readCards(root());
    return report
      ? { items: result.items, issues: result.issues }
      : result.items;
  });
  handle("apps-cancel", cancel);
  handle("apps-choose", async (kind) => {
    if (!["file", "folder", "zip"].includes(kind))
      throw Error("Unbekannter Import.");
    const choice = await dialog.showOpenDialog(window(), {
      properties: [kind === "folder" ? "openDirectory" : "openFile"],
      ...(kind === "folder"
        ? {}
        : {
            filters: [
              {
                name: "Webanwendung",
                extensions: kind === "zip" ? ["zip"] : ["html", "htm"],
              },
            ],
          }),
    });
    if (choice.canceled) return null;
    return prepareSource(choice.filePaths[0]);
  });
  async function prepareSource(source, media = false) {
    const target = root(),
      token = randomUUID();
    const prepared = await prepareBuild(await localStage(), source, media);
    pending.set(token, { ...prepared, target });
    return {
      token,
      rev: prepared.rev,
      pages: prepared.pages,
      name: basename(source).replace(/\.(zip|html?)$/i, ""),
    };
  }
  // Built-ins are imported with exactly the same resource validation as local lessons.
  // Never interpret renderer input as a filesystem path.
  const builtins = new Set(["stoppuhr", "arbeitsphasen", "sozialform", "gruppen"]);
  handle("apps-builtin", async (name) => {
    if (!builtins.has(name)) throw Error("Unbekanntes Unterrichtswerkzeug.");
    const temp = await fs.mkdtemp(join(await localStage(), ".builtin-"));
    try {
      const file = name + ".html";
      const bytes = await fs.readFile(join(__dirname, "..", "dist", "unterricht", file));
      if (!bytes.length || bytes.length > 200000) throw Error("Ungültiges Unterrichtswerkzeug.");
      const source = join(temp, file);
      await fs.writeFile(source, bytes, { flag: "wx" });
      return await prepareSource(source);
    } finally { await fs.rm(temp, { recursive: true, force: true }); }
  });
  handle("apps-drop", (source, media) => prepareSource(source, media === true));
  handle("media-start", (ref) => instances.start(root(), ref, true));
  serial("apps-embed", async (selections) => {
    const sources = new Map(),
      target = root();
    for (const { token, entry } of selections) {
      const build = pending.get(token);
      if (!build || build.target !== target || !build.pages.includes(entry))
        throw Error("Importauswahl ist abgelaufen.");
      sources.set(build.rev, build.stage);
    }
    const store = library();
    const finder = require("./finder-library.cjs");
    if (store.tree) await finder.check(store);
    const revisions = [...sources.keys()];
    await publish(target, sources, revisions);
    if (store.tree) await finder.cacheResources(store, revisions, true);
  });
  serial("apps-card", async (raw, token) => {
    const build = token ? pending.get(token) : undefined,
      target = root();
    try {
      if (token && (!build || build.target !== target || build.rev !== raw.rev))
        throw Error("Importauswahl abgelaufen.");
      const { cardVersion, conflict, conflictSet, resolveConflict, ...card } =
        validCard(raw);
      const m = await revision(build?.stage ?? target, card.rev);
      if (
        !m.files.some(([path]) => path === card.entry && /\.html?$/i.test(path))
      )
        throw Error("Unbekannter Einstiegspunkt.");
      const save = () =>
        writeCard(
          target,
          card.id,
          card,
          cardVersion,
          resolveConflict === true ? conflictSet : undefined,
        );
      if (build) await publish(target, build.stage, [build.rev], save);
      else await save();
    } finally {
      if (token) await cancel(token);
    }
  });
  handle("apps-usage", async (id) => {
    if (!cardId(id)) throw Error("Unbekannte Anwendung.");
    return [...library().views.values()]
      .filter((e) =>
        (
          e.deferred?.applications ??
          e.doc.slides.flatMap(s=>[s,...(s.states??[])]).flatMap((s) => s.items.map((it) => it.app?.id))
        ).includes(id),
      )
      .map((e) => e.doc.name);
  });
  serial("apps-delete", async (id, version) => {
    if (!cardId(id)) throw Error("Unbekannte Anwendung.");
    await writeCard(root(), id, null, version);
  });
  handle("apps-start", async (ref) => instances.start(root(), ref));
  handle("apps-stop", (token) => instances.stop(token));
  serial("apps-import-project", async (path) => {
    const store = library();
    const finder = require("./finder-library.cjs");
    if (store.tree) await finder.check(store);
    const doc = await importPortable(root(), path, verify);
    if (store.tree) await finder.cacheResources(store, appRefs(doc), true);
    return doc;
  });
}
async function copyResources(source, target, expected, damaged) {
  const root = join(source, ".folio-apps"),
    out = target && join(target, ".folio-apps"),
    required = new Set(expected);
  const { items: list, issues, files } = await readCards(root, damaged);
  if (issues.length && !damaged)
    throw Error("Sicherung unvollständig · " + issues.join(" · "));
  const reject = (rel, error) => {
    if (!damaged) throw error instanceof Error ? error : Error(String(error));
    damaged.set(".folio-apps/" + rel, String(error.message ?? error));
  };
  if (damaged && issues.length) {
    const healthy = new Set(files.map(([rel]) => rel));
    for (const id of await namesIn(join(root, "cards")))
      if (!id.startsWith(".") && !healthy.has("cards/" + id))
        reject("cards/" + id, "Beschädigte Basiskarte");
    for (const id of await namesIn(join(root, "card-history"))) {
      if (id.startsWith(".")) continue;
      if (!healthy.has("cards/" + id))
        reject("cards/" + id, "Fehlende oder beschädigte Basiskarte");
      for (const name of await namesIn(join(root, "card-history", id)))
        if (
          !name.startsWith(".") &&
          !healthy.has("card-history/" + id + "/" + name)
        )
          reject(
            "card-history/" + id + "/" + name,
            "Unlesbare oder nicht zuordenbare Kartenrevision",
          );
    }
  }
  for (const c of list) required.add(c.rev);
  // Retain inactive revisions too. Local history and exported lesson copies may still use them.
  const stored = await fs.readdir(join(root, "revisions")).catch((e) => {
    if (e.code === "ENOENT") return [];
    throw e;
  });
  for (const name of stored) if (!name.startsWith(".")) required.add(name);
  const inventory = [],
    blobs = new Set();
  for (const rev of required) {
    let raw;
    try {
      const m = await revision(root, rev);
      for (const [, d] of m.files) blobs.add(d);
      for (const c of list.filter((card) => card.rev === rev))
        if (!m.files.some(([name]) => name === c.entry))
          reject("cards/" + c.id, "HTML-Einstiegspunkt fehlt.");
      raw = await fs.readFile(
        await ordinary(root, join(root, "revisions", rev)),
      );
      if (hash(raw) !== rev)
        throw Error("Manifest während der Sicherung geändert.");
    } catch (error) {
      reject("revisions/" + rev, error);
      continue;
    }
    if (out) await writeAtomic(join(out, "revisions"), rev, raw);
    inventory.push(["revisions/" + rev, rev]);
  }
  if (damaged)
    for (const d of await namesIn(join(root, "blobs")))
      if (!d.startsWith(".")) blobs.add(d);
  for (const d of blobs) {
    let file;
    try {
      file = await verifyBlob(root, d);
    } catch (error) {
      reject("blobs/" + d, error);
      continue;
    }
    if (out) {
      await fs.mkdir(join(out, "blobs"), { recursive: true });
      await fs.copyFile(file, join(out, "blobs", d));
      await verifyBlob(out, d);
    }
    inventory.push(["blobs/" + d, d]);
  }
  for (const [rel, data] of files) {
    if (damaged?.has(".folio-apps/" + rel)) continue;
    if (out)
      await writeAtomic(
        require("node:path").dirname(join(out, rel)),
        basename(rel),
        data,
      );
    inventory.push([rel, hash(data)]);
  }
  return inventory.sort(([a], [b]) => a.localeCompare(b));
}
module.exports = { attachApps, copyResources };
