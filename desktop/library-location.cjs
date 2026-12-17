const fs = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const { join, sep } = require("node:path");
const { isDeepStrictEqual: same } = require("node:util");
const { LibraryStore, atomic, hash } = require("./library.cjs");
const finder = require("./finder-library.cjs");
const { copyResources } = require("./app-library.cjs");
const collection = require("./collection.cjs");
const { appRefs, documentApps, availability } = require("./app-resources.cjs");
const meta = () => JSON.stringify({ version: 1, id: randomUUID() });
const entries = async (path) =>
  (await fs.readdir(path)).filter((n) => n !== ".DS_Store");
const nested = (a, b) => a === b || a.startsWith(b + sep);

async function prepare(store, selected, action, childName) {
  const dir = await fs.realpath(selected);
  const local = await fs.realpath(store.local);
  if (nested(dir, local))
    throw Error("Bitte einen Ordner außerhalb des Folio-Profils wählen.");
  const root = await fs.realpath(store.root).catch(() => store.root);
  if (action === "open") {
    if (nested(dir, root) && dir !== root)
      throw Error("Bitte die gesamte Bibliothek auswählen.");
    const source = new LibraryStore(dir, local, store.verify);
    const names = await entries(dir);
    if (!(await finder.info(join(dir, finder.marker)))) {
      const legacy = names.some((n) =>
        /^Import-|^Revisionen$|\.folder\.json$|(?:^| -- )[a-f0-9]{12}-[a-f0-9-]{36}\.folio$|^\.folio-(zweige|sicherungsstand)\.json$/.test(
          n,
        ),
      );
      if (!legacy) {
        if (names.some((n) => n.endsWith(".icloud")))
          throw Error(
            "Dateien unvollständig. Bitte erst vollständig herunterladen und prüfen.",
          );
        if (names.length) {
          const hasProject = async (path) => {
            for (const f of await fs.readdir(path, { withFileTypes: true })) {
              if (f.name.startsWith(".")) continue;
              if (f.isFile() && /\.folio$/i.test(f.name)) return true;
              if (f.isDirectory() && (await hasProject(join(path, f.name))))
                return true;
            }
            return false;
          };
          if (!(await hasProject(dir)))
            throw Error(
              "Bitte einen Folio-Bibliotheksordner oder einen leeren Ordner wählen.",
            );
        }
        await fs.writeFile(join(dir, finder.marker), meta(), { flag: "wx" });
      }
    }
    await source.open();
    return source;
  }
  if (nested(dir, root))
    throw Error("Bitte einen Ort außerhalb der aktuellen Bibliothek wählen.");
  let before, source;
  if (action === "transfer") {
    source = new LibraryStore(store.root, store.local, store.verify);
    source.tree = store.tree;
    if ((await fs.realpath(store.root)) !== root)
      throw Error("Speicherort nicht verfügbar.");
    const w = await source.open({ protect: false });
    before = await source.scan();
    if (w.issues.length || w.live || before.signature !== store.signature)
      throw Error(
        "Der Stand ist nicht vollständig oder wurde geändert. Sitzung beenden, Dateien laden und erneut prüfen.",
      );
  }
  // Automatic destinations are provider/home roots, never library folders.
  // Reserve a new child even if the parent is empty, without merging.
  let target = dir;
  if (childName || (await entries(dir)).length) {
    target = await finder.available(dir, childName ?? "Folio");
    await fs.mkdir(target);
  }
  const next = new LibraryStore(target, store.local, store.verify);
  await fs.writeFile(join(target, finder.marker), meta(), { flag: "wx" });
  await next.open();
  if (!before) return next;
  const expected = before.entries.flatMap((e) => appRefs(e.doc));
  const images = await collection.copy(root, target);
  const media = await copyResources(root, target, expected);
  const changes = [
    ...before.folders.map((f) => ({ type: "folder", id: f.id, value: f })),
    ...before.entries.map((v) => ({ type: "project", id: v.doc.id, value: v })),
  ];
  await next.save({
    changes,
    active: source.activeId,
    live: null,
    recent: source.recent,
  });
  // Re-read the destination, bypassing every cache built by the writer.
  const check = new LibraryStore(target, store.local, store.verify);
  const w = await check.open();
  const actual = new Map(w.entries.map((e) => [e.doc.id, e]));
  const folders = new Map(w.folders.map((f) => [f.id, f]));
  if (
    w.issues.length ||
    actual.size !== before.entries.length ||
    folders.size !== before.folders.length
  )
    throw Error(
      "Übernahme unvollständig. Die bisherige Bibliothek bleibt aktiv.",
    );
  for (const f of before.folders)
    if (folders.get(f.id)?.parent !== f.parent)
      throw Error("Ordnerstruktur unvollständig.");
  for (const old of before.entries) {
    const current = actual.get(old.doc.id);
    if (
      !current ||
      current.folder !== old.folder ||
      current.favorite !== old.favorite ||
      !same({ ...current.doc, name: old.doc.name }, old.doc)
    )
      throw Error(
        "Die Kopie einer Präsentation stimmt nicht mit dem Original überein.",
      );
    const versions = await store.versions(old.doc.id);
    for (const { key, time } of versions.reverse()) {
      const sub = join(hash("project:" + old.doc.id), key + ".json");
      const dir = join(store.local, "Sicherungen");
      const raw = await fs.readFile(join(dir, hash(store.root), sub), "utf8");
      if (hash(raw) !== key)
        throw Error("Eine lokale Sicherung ist beschädigt.");
      const dest = join(dir, hash(target), sub);
      await fs.writeFile(dest, raw, { flag: "wx" }).catch((e) => {
        if (e.code !== "EEXIST") throw e;
      });
      if (hash(await fs.readFile(dest)) !== key)
        throw Error("Lokale Sicherung unvollständig.");
      await fs.utimes(dest, time / 1000, time / 1000);
    }
  }
  await store.verify("workspace", w);
  if (
    images !== (await collection.copy(target, null)) ||
    images !== (await collection.copy(root, null)) ||
    !same(media, await copyResources(root, null, expected)) ||
    !same(media, await copyResources(target, null, expected)) ||
    before.signature !== (await source.scan()).signature ||
    check.signature !== (await check.scan()).signature
  )
    throw Error(
      "Die Bibliothek hat sich während der Übernahme geändert. Die bisherige Bibliothek bleibt aktiv.",
    );
  return check;
}

function rescuePath(store) {
  return join(store.local, "Notfall", hash(store.root) + ".json");
}
// A cached revision ID is not proof that its bytes are still on this Mac.
// Check the local copy first so a disconnected provider is never required.
async function ensureRescueMedia(store, docs) {
  const refs = docs.flatMap(documentApps);
  if (!refs.length) return;
  const root = join(finder.rescueRoot(store), ".folio-apps");
  if (!(await availability(root, refs)).length) return;
  try {
    await finder.cacheResources(store, [...new Set(refs.map(r => r.rev))], true);
    if (!(await availability(root, refs)).length) return;
  } catch (cause) {
    throw Error("Medien fehlen oder sind beschädigt. Speicherort wieder verbinden und die Kopie erneut sichern.", {cause});
  }
  throw Error("Medien fehlen oder sind beschädigt. Den ursprünglichen Bestand prüfen.");
}
async function protect(store, delta) {
  const docs = [];
  for (const c of delta.changes) {
    if (c.type !== "project" || !c.value) continue;
    if (!c.value.deferred) docs.push(c.value.doc);
    else {
      const base = store.bases.get("project:" + c.id);
      if (base)
        docs.push({
          ...(await store.recover(c.id, base.key)),
          name: c.value.doc.name,
        });
    }
  }
  if (delta.live?.doc) docs.push(delta.live.doc);
  if (!docs.length && !delta.changes.length) return false;
  const raw = JSON.stringify({
    docs,
    folders: delta.changes.filter((c) => c.type === "folder"),
  });
  const file = rescuePath(store);
  if (!store.emergency && (await finder.stat(file))) {
    const previous = await fs.readFile(file, "utf8");
    await atomic(
      join(store.local, "Notfall"),
      hash(previous) + ".vorher.json",
      previous,
    );
  }
  await atomic(
    join(store.local, "Notfall"),
    hash(store.root) + ".json",
    JSON.stringify({ raw, checksum: hash(raw) }),
  );
  store.emergency = hash(raw);
  if (!docs.length) return "folders";
  try {
    await ensureRescueMedia(store, docs);
    return "complete";
  } catch {
    return "incomplete";
  }
}
async function recover(store, dir) {
  const { raw, checksum } = JSON.parse(
    await fs.readFile(rescuePath(store), "utf8"),
  );
  if (hash(raw) !== checksum) throw Error("Die lokale Kopie ist beschädigt.");
  const { docs } = JSON.parse(raw);
  if (!docs.length)
    throw Error(
      "Es liegt nur eine Ordneränderung vor. Bitte das Laufwerk wieder verbinden.",
    );
  // Reject the whole request before creating the first file on a partial backup.
  for (const doc of docs) await store.verify("project", doc);
  await ensureRescueMedia(store, docs);
  const paths = [];
  for (const doc of docs) {
    const name = await finder.available(
      dir,
      doc.name + " – Sicherung",
      ".folio",
    );
    await finder.write(
      { root: finder.rescueRoot(store) },
      name,
      JSON.stringify(doc),
    );
    paths.push(name);
  }
  return { name: paths[0], checksum };
}
module.exports = { prepare, protect, recover, rescuePath };
