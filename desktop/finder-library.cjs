// The directory tree is the source of names and membership. All document
// validation, session state, previews and local revisions stay in LibraryStore.
const fs = require("node:fs/promises");
const { createReadStream } = require("node:fs");
const {
  dirname,
  basename,
  relative,
  join,
  sep,
  resolve,
} = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const exec = require("node:util").promisify(
  require("node:child_process").execFile,
);
const { hash, unpack } = require("./revisions.cjs");
const resources = require("./app-resources.cjs");
const marker = ".folio-bibliothek.json",
  folderInfo = ".folio-ordner.json";
const conflict = () =>
  Error(
    "Die Datei oder ihr Ordner wurde außerhalb von Folio geändert. Bitte eine separate Kopie sichern und die Dateien neu laden.",
  );
const offline = () =>
  Error(
    "Bibliothek nicht verfügbar. Laufwerk oder Download prüfen und erneut versuchen.",
  );
async function stat(path) {
  try {
    return await fs.lstat(path);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
async function info(path) {
  const st = await stat(path);
  if (!st) return;
  if (!st.isFile() || st.size > 4096) throw Error("Ungültige Ordnerkennung.");
  const d = JSON.parse(await fs.readFile(path, "utf8"));
  if (
    d?.version !== 1 ||
    typeof d.id !== "string" ||
    !d.id.trim() ||
    ["__proto__", "prototype", "constructor"].includes(d.id)
  )
    throw Error("Ungültige Ordnerkennung.");
  return d.id;
}
async function check(store) {
  const root = store.root;
  if (!(await stat(root))?.isDirectory()) throw offline();
  const id = await info(join(root, marker));
  if (store.tree && store.tree !== id) throw offline();
  if (!id && (await stat(join(root, marker + ".icloud")))) throw offline();
  if (id) store.tree = id;
  return id;
}
function safeName(name) {
  const cleaned = String(name)
    .normalize("NFC")
    .replace(/[\x00-\x1f\x7f/:\\]/gu, "-")
    .trim()
    .replace(/^[. ]+|[. ]+$/g, "");
  let stem = "";
  for (const ch of cleaned) {
    if (Buffer.byteLength(stem + ch) > 180) break;
    stem += ch;
  }
  return stem || "Ohne Titel";
}
const keyName = (s) => s.normalize("NFC").toLocaleLowerCase("de");
async function available(dir, label, suffix = "", prior) {
  const stem = safeName(label);
  const entries = await fs.readdir(dir);
  const reserved = new Set(
    entries
      .filter((n) => join(dir, n) !== prior)
      .map((n) => keyName(n.replace(/^\.(.+)\.icloud$/i, "$1"))),
  );
  for (let k = 1; ; k++) {
    const name = stem + (k === 1 ? "" : " " + k) + suffix;
    if (!reserved.has(keyName(name))) return join(dir, name);
  }
}
async function inside(store, dir) {
  const rel = relative(store.root, dir);
  if (rel === ".." || rel.startsWith(".." + sep) || resolve(dir) !== dir)
    throw conflict();
  let p = store.root;
  for (const n of rel.split(sep).filter(Boolean)) {
    p = join(p, n);
    if (!(await stat(p))?.isDirectory()) throw conflict();
  }
}
async function digest(path) {
  if (!(await stat(path))?.isFile()) throw conflict();
  const h = createHash("sha256");
  for await (const bytes of createReadStream(path)) h.update(bytes);
  return h.digest("hex");
}
function rescueRoot(store) {
  return join(store.local, "Sicherungen", hash(store.root), "Medien");
}
async function cacheResources(store, refs, recheck = false) {
  if (!store.tree || !refs.length) return;
  const root = rescueRoot(store);
  const pending = refs.filter((k) => recheck || !store.protectedMedia?.has(k));
  if (!pending.length) return;
  await check(store);
  await fs.mkdir(root, { recursive: true });
  await resources.publish(
    join(root, ".folio-apps"),
    join(store.root, ".folio-apps"),
    pending,
  );
  store.protectedMedia ??= new Set();
  for (const k of pending) store.protectedMedia.add(k);
}
async function publication(store, path) {
  if (!store.tree) return { raw: await fs.readFile(path, "utf8") };
  const file = await fs.open(path, "r");
  const header = Buffer.alloc(2);
  try {
    await file.read(header, 0, 2, 0);
  } finally {
    await file.close();
  }
  if (header.toString() !== "PK")
    return { raw: await fs.readFile(path, "utf8") };
  const fileHash = await digest(path);
  const project = await resources.importPortable(
    join(store.root, ".folio-apps"),
    path,
    store.verify,
  );
  if ((await digest(path)) !== fileHash) throw conflict();
  return { raw: JSON.stringify(project), fileHash };
}
async function rawOf(store, f) {
  if (f.raw) return f.raw;
  if (f.fileHash) {
    const backup = join(
      store.local,
      "Sicherungen",
      hash(store.root),
      hash("project:" + f.id),
      f.key + ".json",
    );
    const raw = await require("./library.cjs").optional(backup);
    if (raw && hash(raw) === f.key && (await digest(f.path)) === f.fileHash)
      return raw;
  }
  return (await publication(store, f.path)).raw;
}
function directoryIndex(store) {
  const map = new Map([[store.root, ""]]),
    folders = [],
    bases = new Map();
  return {
    async directory(path) {
      const rawId = await info(join(path, folderInfo));
      let id = rawId || hash("folder:" + relative(store.root, path));
      if (bases.has("folder:" + id))
        id = hash(id + " " + relative(store.root, path));
      const value = {
        id,
        name: basename(path).normalize("NFC"),
        parent: map.get(dirname(path)),
      };
      const raw = JSON.stringify({ ...value, version: 2, record: "folder" });
      folders.push(value);
      map.set(path, id);
      bases.set("folder:" + id, {
        ...unpack(raw),
        raw,
        key: hash(raw),
        path,
        rawId,
      });
    },
    finish(cache, issues) {
      const entries = [];
      // An exact copy made in Finder must not take over the identity of its original.
      const byName = (f) =>
        basename(f.path).slice(0, -6).normalize("NFC") ===
        safeName(f.value?.doc?.name)
          ? 0
          : 1;
      for (const f of [...cache.values()].sort(
        (a, b) => byName(a) - byName(b),
      )) {
        if (f.type !== "project" || f.removed) continue;
        const filename = basename(f.path).slice(0, -6).normalize("NFC");
        let id = f.id;
        if (bases.has("project:" + id) || bases.has("folder:" + id)) {
          id = hash("copy:" + id + ":" + relative(store.root, f.path));
          issues.push(
            "Kopie mit gleicher Projektkennung · " +
              filename +
              " · als eigenes Projekt geöffnet.",
          );
        }
        const value = {
          ...f.value,
          folder: map.get(dirname(f.path)),
          doc: {
            ...f.value.doc,
            id,
            name:
              safeName(f.value.doc.name) === filename
                ? f.value.doc.name
                : filename,
          },
        };
        entries.push(value);
        bases.set("project:" + id, { ...f, value });
      }
      return { entries, folders, bases };
    },
  };
}
async function commit(stage, path, prior) {
  // The signed helper serializes replacement with macOS file presenters.
  if (
    process.platform === "darwin" &&
    process.versions.electron &&
    __dirname.includes("app.asar")
  ) {
    try {
      await exec(
        join(process.resourcesPath, "folio-publication"),
        [stage, path, prior || "-"],
        { timeout: 60000 },
      );
    } catch (e) {
      if (e.code === 2) throw conflict();
      if (e.code === 3 || e.killed)
        throw Object.assign(
          Error("Der Dateiaustausch wurde unterbrochen. Beide Stände prüfen."),
          { retain: true },
        );
      throw Error(
        "macOS konnte die Datei nicht sicher schreiben. Speicherort und Zugriffsrechte prüfen.",
      );
    }
  } else if (!prior) {
    try {
      await fs.link(stage, path);
    } catch (e) {
      if (e.code === "EEXIST") throw conflict();
      throw e;
    }
  } else {
    if ((await digest(path)) !== prior) throw conflict();
    await fs.rename(stage, path);
  }
}
async function write(store, path, raw, previous) {
  const dir = dirname(path),
    stage = join(dir, ".folio-" + randomUUID() + ".tmp");
  const doc = JSON.parse(raw);
  if (store.tree) await cacheResources(store, resources.appRefs(doc));
  let keep = false;
  try {
    if (resources.appRefs(doc).length)
      await resources.portable(join(store.root, ".folio-apps"), doc, stage);
    else await fs.writeFile(stage, raw, { flag: "wx", mode: 0o600 });
    const handle = await fs.open(stage, "r");
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
    if (store.tree) await check(store);
    await commit(stage, path, previous);
    const handleDir = await fs.open(dir, "r");
    try {
      await handleDir.sync();
    } finally {
      await handleDir.close();
    }
  } catch (e) {
    keep = e.retain;
    throw e;
  } finally {
    if (!keep) await fs.rm(stage, { force: true });
  }
}
async function erase(store, base) {
  await inside(store, dirname(base.path));
  const expected = base.fileHash || base.key;
  if ((await digest(base.path)) !== expected) throw conflict();
  const parked = join(dirname(base.path), ".folio-" + randomUUID() + ".tmp");
  await fs.rename(base.path, parked);
  if ((await digest(parked)) === expected) {
    await fs.unlink(parked);
    return;
  }
  // Never unlink a raced external edit, even if its old name is occupied.
  const rescued = await available(
    dirname(base.path),
    basename(base.path).slice(0, -6),
    ".folio",
  );
  await commit(parked, rescued);
  await fs.rm(parked, { force: true });
  throw conflict();
}
async function publish(store, change, value, base, next) {
  const { id, type } = change;
  const parent = type === "folder" ? value?.parent : value?.folder;
  const dir = parent ? store.bases.get("folder:" + parent)?.path : store.root;
  if (!dir) throw conflict();
  await check(store);
  await inside(store, dir);
  if (base) await inside(store, dirname(base.path));
  if (type === "folder") {
    if (
      base &&
      (!(await stat(base.path))?.isDirectory() ||
        base.rawId !== (await info(join(base.path, folderInfo))))
    )
      throw conflict();
    if (!value) {
      const remaining = (await fs.readdir(base.path,{withFileTypes:true})).filter(
        (n) => n.name !== folderInfo,
      );
      if (remaining.length === 1 && remaining[0].isFile() && remaining[0].name === ".DS_Store") {
        await fs.unlink(join(base.path, ".DS_Store"));
        remaining.pop();
      }
      if (remaining.length)
        throw Error("Der Ordner enthält noch Dateien. Bitte im Finder prüfen.");
      if (base.rawId) await fs.unlink(join(base.path, folderInfo));
      await fs.rmdir(base.path);
      return;
    }
    const path = await available(dir, value.name, "", base?.path);
    if (base) {
      if (dir === base.path || dir.startsWith(base.path + sep))
        throw conflict();
      if (path !== base.path) {
        if ((await stat(path)) && keyName(base.path) !== keyName(path))
          throw conflict();
        await fs.rename(base.path, path);
        for (const f of store.bases.values())
          if (f.path.startsWith(base.path + sep))
            f.path = join(path, relative(base.path, f.path));
      }
    } else await fs.mkdir(path);
    const rawId = base?.rawId || id;
    if (!base?.rawId)
      await fs.writeFile(
        join(path, folderInfo),
        JSON.stringify({ version: 1, id: rawId }),
        { flag: "wx" },
      );
    next.path = path;
    next.rawId = rawId;
    return;
  }
  if (base) {
    if (store.liveBase?.id === id && store.liveBase.key !== base.key)
      throw conflict();
    if ((await digest(base.path)) !== (base.fileHash || base.key))
      throw conflict();
  }
  if (!value) return erase(store, base);
  const path = await available(dir, value.doc.name, ".folio", base?.path);
  const replace =
    base &&
    (path === base.path ||
      (keyName(path) === keyName(base.path) && (await stat(path))));
  await write(
    store,
    path,
    next.raw,
    replace ? base.fileHash || base.key : undefined,
  );
  next.path = path;
  if (base && !replace) await erase(store, base);
  if (replace && path !== base.path) await fs.rename(base.path, path);
}
function order(changes, bases) {
  const input = changes.filter((c) => c.type === "folder" && c.value),
    pending = new Map(input.map((c) => [c.id, c]));
  const ordered = [];
  while (pending.size) {
    const count = pending.size;
    for (const [id, c] of pending)
      if (!pending.has(c.value.parent)) {
        ordered.push(c);
        pending.delete(id);
      }
    if (pending.size === count) throw Error("Zyklische Ordnerstruktur.");
  }
  return [
    ...ordered,
    ...changes.filter((c) => c.type !== "folder"),
    ...changes.filter((c) => c.type === "folder" && !c.value)
      .sort((a,b) => (bases.get("folder:"+b.id)?.path.length ?? 0)
                    - (bases.get("folder:"+a.id)?.path.length ?? 0)),
  ];
}
module.exports = {
  rescueRoot,
  cacheResources,
  marker,
  folderInfo,
  info,
  check,
  available,
  inside,
  digest,
  publication,
  rawOf,
  directoryIndex,
  publish,
  order,
  write,
  stat,
};
