// Immutable publications. A receipt retires the exact bytes that an edit was
// based on. Two computers can publish children of the same bytes independently.
const fs = require("node:fs/promises");
const { join, basename, resolve, relative, sep } = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const hash = (data) => createHash("sha256").update(data).digest("hex");
const isKey = (s) => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const missing = (e) => e.code === "ENOENT";
async function optional(path) {
  try {
    return await fs.readFile(path, "utf8");
  } catch (e) {
    if (!missing(e)) throw e;
  }
}
async function atomic(dir, name, data) {
  await fs.mkdir(dir, { recursive: true });
  // Refuse to follow a substituted storage directory.
  if ((await fs.lstat(dir)).isSymbolicLink())
    throw Error("Speicherordner ist ein symbolischer Link.");
  const tmp = join(dir, ".folio-" + randomUUID() + ".tmp");
  let handle;
  try {
    handle = await fs.open(tmp, "wx", 0o600);
    await handle.writeFile(data);
    await handle.sync();
    await handle.close();
    handle = null;
    await fs.rename(tmp, join(dir, name));
    const directory = await fs.open(dir, "r");
    try {
      await directory.sync();
    } finally {
      await directory.close();
    }
  } finally {
    await handle?.close();
    await fs.unlink(tmp).catch((e) => {
      if (!missing(e)) throw e;
    });
  }
}
function unpack(raw) {
  const value = JSON.parse(raw);
  if (
    !value ||
    typeof value.id !== "string" ||
    !value.id ||
    ![1, 2].includes(value.version)
  )
    throw Error("Unbekanntes Dateiformat");
  const { library, revision, ...doc } = value;
  const type = value.record === "folder" ? "folder" : "project";
  const parent = revision?.parent;
  if (parent != null && !isKey(parent))
    throw Error("Ungültige Vorgängerrevision");
  if (value.removed === true)
    return { type, id: value.id, parent, removed: true };
  if (type === "folder")
    return {
      type,
      id: value.id,
      parent,
      value: { id: value.id, name: value.name, parent: value.parent },
    };
  return {
    type,
    id: doc.id,
    parent,
    value: {
      doc,
      folder: library?.folder ?? "",
      favorite: library?.favorite ?? false,
      touched: library?.touched ?? 0,
    },
  };
}
function encode(type, id, value, parent) {
  let record =
    value == null
      ? { version: 2, id, removed: true }
      : type === "folder"
        ? { version: 2, ...value }
        : {
            ...value.doc,
            library: {
              folder: value.folder,
              favorite: value.favorite,
              touched: value.touched,
            },
          };
  if (type === "folder") record.record = "folder";
  return JSON.stringify({
    ...record,
    revision: { id: randomUUID(), parent: parent ?? null },
  });
}
const filename = (type, id, label = "") => {
  const stem = String(label)
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .trim()
    .replace(/^[. -]+/, "")
    .slice(0, 48);
  return (
    (stem ? stem + " -- " : "") +
    hash(id).slice(0, 12) +
    "-" +
    randomUUID() +
    (type === "folder" ? ".folder.json" : ".folio")
  );
};
class LibraryStore {
  constructor(root, local) {
    this.root = resolve(root);
    this.local = resolve(local);
    this.bases = new Map();
    this.cache = new Map();
    this.signature = "";
  }
  async scan() {
    const receipts = new Set(),
      retired = new Set(),
      files = [],
      issues = [],
      stamps = [],
      previous = this.cache,
      cache = new Map();
    const walk = async (dir) => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name),
          rel = relative(this.root, path);
        if (entry.isSymbolicLink()) continue;
        if (entry.name.endsWith(".icloud")) {
          issues.push(rel + " · noch nicht heruntergeladen");
          stamps.push(rel);
          continue;
        }
        if (entry.name.startsWith(".")) continue;
        if (entry.isDirectory()) {
          await walk(path);
          continue;
        }
        if (!entry.isFile()) continue;
        if (entry.name.endsWith(".retired") && isKey(entry.name.slice(0, -8))) {
          receipts.add(entry.name.slice(0, -8));
          retired.add(entry.name.slice(0, -8));
          continue;
        }
        if (!/\.folio$|\.folder\.json$/i.test(entry.name)) continue;
        try {
          const st = await fs.stat(path, { bigint: true });
          const stamp = [st.ino, st.size, st.mtimeNs, st.ctimeNs].join("-");
          stamps.push(rel + " " + stamp);
          if (st.blocks === 0n && st.size > 0n) {
            issues.push(rel + " · lokal nicht verfügbar");
            continue;
          }
          let f = previous.get(path);
          if (!f || f.stamp !== stamp) {
            const raw = await fs.readFile(path, "utf8");
            f = { ...unpack(raw), raw, key: hash(raw), stamp, path };
          }
          files.push(f);
          cache.set(path, f);
          if (f.parent) retired.add(f.parent);
        } catch (e) {
          if (!missing(e)) issues.push(rel + " · " + e.message);
        }
      }
    };
    await walk(this.root);
    this.cache = cache;
    const groups = new Map();
    for (const f of files) {
      if (retired.has(f.key) || f.removed) continue;
      const key = f.type + ":" + f.id,
        group = groups.get(key) ?? new Map();
      group.set(f.key, f);
      groups.set(key, group);
    }
    const entries = [],
      folders = [],
      bases = new Map();
    for (const group of groups.values()) {
      const sorted = [...group.values()].sort((a, b) =>
        a.key.localeCompare(b.key),
      );
      sorted.forEach((f, i) => {
        const id = i ? hash(f.id + " " + f.key) : f.id;
        let value = f.value;
        if (i) {
          issues.push(
            "Bearbeitungskonflikt · " +
              (value.doc?.name ?? value.name) +
              " · beide Fassungen sind erhalten.",
          );
          value =
            f.type === "folder"
              ? { ...value, id, name: value.name + " – Konfliktfassung" }
              : {
                  ...value,
                  doc: {
                    ...value.doc,
                    id,
                    name: value.doc.name + " – Konfliktfassung",
                  },
                };
        }
        bases.set(f.type + ":" + id, f);
        (f.type === "folder" ? folders : entries).push(value);
      });
    }
    return {
      entries,
      folders,
      issues,
      bases,
      receipts,
      signature: hash(
        JSON.stringify([
          stamps.sort(),
          [...retired].sort(),
          issues.slice().sort(),
        ]),
      ),
    };
  }
  async open() {
    await fs.mkdir(this.root, { recursive: true });
    const result = await this.scan();
    this.bases = result.bases;
    this.signature = result.signature;
    const sessionRaw = await optional(this.sessionPath());
    let session = {};
    try {
      const parsed = JSON.parse(sessionRaw ?? "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        throw Error();
      session = parsed;
    } catch {
      result.issues.push(
        "Lokale Sitzung beschädigt. Die Projekte sind weiterhin verfügbar.",
      );
    }
    this.recent = session.recent ?? {};
    for (const entry of result.entries)
      entry.touched = this.recent[entry.doc.id] ?? entry.touched;
    // Keep the original base of a resumed lesson, even if a remote edit arrived.
    if (session.live?.doc?.id && isKey(session.liveBase)) {
      this.liveBase = { key: session.liveBase, id: session.live.doc.id };
    } else this.liveBase = null;
    return {
      version: 1,
      entries: result.entries,
      folders: result.folders,
      issues: result.issues,
      active: session.active,
      live: session.live ?? null,
    };
  }
  sessionPath() {
    return join(this.local, "Sitzungen", hash(this.root) + ".json");
  }
  async changed() {
    return (await this.scan()).signature !== this.signature;
  }
  async snapshot(type, id, key, raw) {
    const dir = join(
      this.local,
      "Sicherungen",
      hash(this.root),
      hash(type + ":" + id),
    );
    const record = join(dir, key + ".json");
    if (
      !(await fs.stat(record).catch((e) => {
        if (!missing(e)) throw e;
      }))
    )
      await atomic(dir, key + ".json", raw);
    const all = await fs.readdir(dir);
    const dated = [];
    for (const f of all.filter((f) => f.endsWith(".json")))
      dated.push([Number((await fs.stat(join(dir, f))).mtimeMs), f]);
    dated.sort((a, b) => b[0] - a[0]);
    for (const [, f] of dated.slice(12)) await fs.unlink(join(dir, f));
  }
  async save({ changes, active, live, recent }) {
    await fs.access(this.root);
    this.recent = { ...this.recent, ...recent };
    for (const { type, id, value } of changes) {
      if (
        !["project", "folder"].includes(type) ||
        typeof id !== "string" ||
        !id
      )
        throw Error("Ungültiger Speichervorgang.");
      const token = type + ":" + id,
        base = this.bases.get(token);
      const parent =
        this.liveBase?.id === id && !live ? this.liveBase.key : base?.key;
      const raw = encode(type, id, value, parent),
        key = hash(raw);
      if (base?.raw) await this.snapshot(type, id, base.key, base.raw);
      if (value) await this.snapshot(type, id, key, raw);
      const name = filename(type, id, value?.doc?.name ?? value?.name);
      await atomic(this.root, name, raw);
      const path = join(this.root, name);
      this.bases.set(token, { key, path, raw, id, parent });
      if (parent) {
        await atomic(join(this.root, "Revisionen"), parent + ".retired", "");
        // Only collect files published by Folio. An ordinary imported file or
        // a sync provider's conflicting copy remains available on disk.
        if (
          base?.path &&
          base.key === parent &&
          /(?:^| -- )[a-f0-9]{12}-[a-f0-9-]{36}\.(folio|folder\.json)$/.test(
            basename(base.path),
          )
        ) {
          if (base.parent)
            await atomic(
              join(this.root, "Revisionen"),
              base.parent + ".retired",
              "",
            );
          // Move first, then inspect the captured inode. A simultaneous editor
          // replacing the old path cannot have its new file unlinked by us.
          const captured = join(this.root, filename(type, id, "Revision"));
          try {
            await fs.rename(base.path, captured);
            const bytes = await fs.readFile(captured);
            if (hash(bytes) === parent) await fs.unlink(captured);
          } catch (e) {
            if (!missing(e)) throw e;
          }
        }
      }
    }
    if (!live) this.liveBase = null;
    else if (!this.liveBase)
      this.liveBase = {
        id: live.doc.id,
        key: this.bases.get("project:" + live.doc.id)?.key,
      };
    await atomic(
      join(this.local, "Sitzungen"),
      basename(this.sessionPath()),
      JSON.stringify({
        active,
        live,
        recent: this.recent,
        liveBase: this.liveBase?.key,
      }),
    );
    // Do not acknowledge concurrent external publications until the renderer
    // actually reloads them.
    const state = await this.scan();
    const visible = [...state.bases]
      .map(([k, v]) => k + " " + v.key)
      .sort()
      .join();
    const known = [...this.bases]
      .filter(
        ([key]) =>
          !changes.some((c) => !c.value && c.type + ":" + c.id === key),
      )
      .map(([k, v]) => k + " " + v.key)
      .sort()
      .join();
    for (const c of changes)
      if (!c.value) this.bases.delete(c.type + ":" + c.id);
    if (visible === known && !state.issues.length)
      this.signature = state.signature;
  }
  async catalog() {
    const base = join(this.local, "Sicherungen", hash(this.root)),
      out = [];
    for (const dir of await fs.readdir(base).catch((e) => {
      if (missing(e)) return [];
      throw e;
    })) {
      if (!isKey(dir)) continue;
      for (const f of await fs.readdir(join(base, dir))) {
        if (!isKey(f.slice(0, -5))) continue;
        try {
          const item = unpack(await fs.readFile(join(base, dir, f), "utf8"));
          if (item.value?.doc) {
            out.push({ id: item.id, name: item.value.doc.name });
            break;
          }
        } catch {
          /* Another local version can still be intact. */
        }
      }
    }
    return out;
  }
  async versions(id) {
    const dir = join(
      this.local,
      "Sicherungen",
      hash(this.root),
      hash("project:" + id),
    );
    const out = [];
    try {
      for (const f of await fs.readdir(dir)) {
        const key = f.slice(0, -5);
        if (isKey(key))
          out.push({ key, time: (await fs.stat(join(dir, f))).mtimeMs });
      }
    } catch (e) {
      if (!missing(e)) throw e;
    }
    return out.sort((a, b) => b.time - a.time);
  }
  async recover(id, key) {
    if (!isKey(key)) throw Error("Ungültige Sicherung.");
    const raw = await fs.readFile(
      join(
        this.local,
        "Sicherungen",
        hash(this.root),
        hash("project:" + id),
        key + ".json",
      ),
      "utf8",
    );
    if (hash(raw) !== key) throw Error("Die Sicherung ist beschädigt.");
    return unpack(raw).value.doc;
  }
  async copyTo(parent) {
    const resolved = await fs.realpath(parent),
      root = await fs.realpath(this.root);
    if (resolved === root || resolved.startsWith(root + sep))
      throw Error("Bitte einen Ort außerhalb der Bibliothek wählen.");
    const temp = await fs.mkdtemp(join(resolved, ".folio-sicherung-"));
    const target = join(resolved, "Folio-Sicherung-" + randomUUID());
    try {
      const before = await this.scan();
      if (before.issues.some((i) => !i.startsWith("Bearbeitungskonflikt")))
        throw Error(
          "Vor der Gesamtsicherung alle Dateien lokal bereitstellen und Lesefehler beheben.",
        );
      for (const [path, f] of this.cache) {
        const rel = relative(this.root, path);
        await atomic(
          join(temp, require("node:path").dirname(rel)),
          basename(path),
          f.raw,
        );
      }
      for (const key of before.receipts)
        await atomic(join(temp, "Revisionen"), key + ".retired", "");
      const copy = await new LibraryStore(temp, this.local).scan();
      const keys = (s) =>
        [...s.bases]
          .map(([k, v]) => k + v.key)
          .sort()
          .join();
      if (
        keys(before) !== keys(copy) ||
        (await this.scan()).signature !== before.signature
      )
        throw Error(
          "Bibliothek während der Sicherung geändert. Bitte erneut sichern.",
        );
      await fs.rename(temp, target);
      return target;
    } finally {
      await fs.rm(temp, { recursive: true, force: true });
    }
  }
}
module.exports = { LibraryStore, atomic, hash, encode, filename, optional };
