// Immutable publications share a material directory. Only a locally validated
// successor or tombstone can supersede an earlier revision.
const fs = require("node:fs/promises");
const {
  join,
  basename,
  dirname,
  resolve,
  relative,
  sep,
} = require("node:path");
const { randomUUID } = require("node:crypto");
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
const {
  hash,
  isKey,
  unpack,
  encode,
  edge,
  parentIdentity,
  validEdge,
  related,
  projectHeads,
  reference,
  resolveReference,
} = require("./revisions.cjs");
const finder = require("./finder-library.cjs");
const catalogVersion = 3;
const previewVersion = 13;
const { summary } = require("./catalog.cjs");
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
  constructor(root, local, verify) {
    if (typeof verify !== "function") throw Error("Projektprüfung fehlt.");
    this.verify = verify;
    this.root = resolve(root);
    this.local = resolve(local);
    this.resourceStamps = new Map();
    this.descriptorKeys = new Map();
    this.bases = new Map();
    this.cache = new Map();
    this.receiptCache = new Map();
    this.signature = "";
  }
  async scan(publications = new Map(), { polling = false } = {}) {
    const layout = await finder.check(this) ? finder.directoryIndex(this) : null;
    const nextReceipts = new Map();
    const files = new Map(),
      receipts = new Map(),
      ambiguous = new Set(),
      legacy = new Set(),
      damaged = new Map(),
      issues = [],
      inventory = new Map(),
      stamps = [],
      cache = new Map();
    const catalogDir = join(this.local, "Katalog"),
      catalogName = hash(this.root) + ".json";
    if (this.lazy && !this.diskIndex) {
      this.diskIndex = new Map();
      try {
        const saved = JSON.parse(
          (await optional(join(catalogDir, catalogName))) ?? "null",
        );
        if (
          saved?.version === catalogVersion &&
          saved.previewVersion === previewVersion &&
          hash(JSON.stringify(saved.rows)) === saved.checksum
        )
          this.diskIndex = new Map(saved.rows);
      } catch {
        /* The index is disposable. Rebuild from validated publications. */
      }
    }
    const index = new Map();
    const walk = async (dir) => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name),
          rel = relative(this.root, path);
        if (entry.isSymbolicLink()) {
          if (layout) issues.push(rel + " · Verknüpfung wird nicht verfolgt");
          continue;
        }
        if (entry.name.endsWith(".icloud")) {
          issues.push(rel + " · noch nicht heruntergeladen");
          stamps.push(rel);
          continue;
        }
        if (entry.name.startsWith(".")) continue;
        if (entry.isDirectory()) {
          if (layout) {
            await layout.directory(path);
            stamps.push(rel + "/");
          }
          await walk(path);
          continue;
        }
        if (!entry.isFile()) continue;
        if (layout && !/\.folio$/i.test(entry.name)) continue;
        const receipt = /^([a-f0-9]{64})\.retired$/.exec(entry.name);
        if (!receipt && !/\.folio$|\.folder\.json$/i.test(entry.name)) continue;
        try {
          const st = await fs.stat(path, { bigint: true });
          const stamp = [st.dev, st.ino, st.size, st.mtimeNs, st.ctimeNs].join(
            "-",
          );
          stamps.push(rel + " " + stamp);
          if (!st.blocks && st.size > 0n) {
            issues.push(rel + " · lokal nicht verfügbar");
            continue;
          }
          if (receipt) {
            // Only reuse small immutable receipts for background change checks.
            // Every open, save, backup and recovery still reads the actual bytes.
            const known = polling && this.receiptCache.get(path);
            const raw = known && known.stamp === stamp
              ? known.raw
              : await fs.readFile(path, "utf8");
            inventory.set(rel, hash(raw));
            if (!raw) legacy.add(receipt[1]);
            else {
              const r = JSON.parse(raw);
              if (!validEdge(r) || r.key !== receipt[1])
                throw Error("Ungültiger Revisionsbeleg.");
              if (
                ambiguous.has(r.key) ||
                (receipts.has(r.key) &&
                  JSON.stringify(edge(r)) !==
                    JSON.stringify(edge(receipts.get(r.key))))
              ) {
                ambiguous.add(r.key);
                receipts.delete(r.key);
                throw Error("Widersprüchliche Revisionsbelege.");
              }
              receipts.set(r.key, r);
            }
            if (st.ino && st.ctimeNs && st.mtimeNs && raw.length <= 2048 &&
                nextReceipts.size < 8192)
              nextReceipts.set(path, { stamp, raw });
            continue;
          }
          let f =
            this.cache.get(path) ?? (this.lazy && this.diskIndex.get(rel));
          if (!f || f.stamp !== stamp || f.path !== path) {
            const {raw, fileHash} = await finder.publication(this, path);
            const key = hash(raw),
              published = publications.get(key);
            f = { ...(published ?? unpack(raw)), raw, key, stamp, path, fileHash };
            if (layout && (f.type !== "project" || f.removed)) throw Error("Keine eigenständige Präsentation.");
            if (f.type === "project" && !f.removed) {
              if (this.lazy) {
                const preview = await this.verify("cover", f.value.doc);
                f = summary(f, preview || "");
              } else if (!published) await this.verify("project", f.value.doc);
            }
          }
          if (this.lazy && f.value?.deferred) index.set(rel, f);
          files.set(f.key, f);
          cache.set(path, f);
          inventory.set(rel, f.fileHash ?? f.key);
        } catch (e) {
          if (missing(e)) continue;
          if (e.code === "ECANCELED") throw e;
          issues.push(rel + " · " + e.message);
          if (!e.code) damaged.set(rel, e.message);
        }
      }
    };
    await walk(this.root);
    this.cache = cache;
    this.receiptCache = nextReceipts;
    if (this.lazy) {
      if (
        index.size !== this.diskIndex.size ||
        [...index].some(([k, v]) => v.stamp !== this.diskIndex.get(k)?.stamp)
      ) {
        const rows = [...index];
        await atomic(
          catalogDir,
          catalogName,
          JSON.stringify({
            version: catalogVersion,
            previewVersion,
            rows,
            checksum: hash(JSON.stringify(rows)),
          }),
        );
      }
      this.diskIndex = index;
    }
    if (layout) {
      const current = layout.finish(cache, issues);
      return {
        ...current, issues, receipts, legacy, damaged, ancestry: new Map(), bindings:"[]",
        inventory: [...inventory].sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0),
        signature: hash(JSON.stringify([stamps.sort(),issues.slice().sort(),current.folders.map(f=>[f.id,f.parent,f.name]).sort()])),
      };
    }
    const bindingFile = join(this.local, "Zweige", hash(this.root) + ".json");
    const localBindings = await optional(bindingFile);
    let saved = "[]",
      pins = new Map();
    const seed = await optional(join(this.root, ".folio-zweige.json"));
    if (seed !== undefined) inventory.set(".folio-zweige.json", hash(seed));
    for (const candidate of [localBindings, seed]) {
      if (!candidate) continue;
      try {
        const rows = JSON.parse(candidate);
        if (
          !Array.isArray(rows) ||
          rows.some(
            (row) =>
              !Array.isArray(row) ||
              row.length !== 2 ||
              typeof row[0] !== "string" ||
              !/^(project|folder):.+/s.test(row[0]) ||
              typeof row[1]?.token !== "string" ||
              !row[1].token.startsWith(row[0].split(":")[0] + ":") ||
              !isKey(row[1].key),
          )
        )
          throw Error();
        pins = new Map(rows);
        if (pins.size !== rows.length) throw Error();
        saved = candidate;
        break;
      } catch {
        pins = new Map();
        issues.push(
          "Zweigzuordnung beschädigt. Die erreichbaren Projekte bleiben lesbar.",
        );
        await atomic(
          join(this.local, "Zweige"),
          hash(candidate) + ".defekt",
          candidate,
        );
      }
    }
    // A provider may withdraw the last file before it supplies its successor.
    // A verified local snapshot can bridge that gap, never a confirmed deletion.
    const knownEdges = new Map(),
      unavailable = new Map();
    for (const [view, pin] of pins) {
      if (
        validEdge(pin.head) &&
        pin.head.key === pin.key &&
        pin.token === pin.head.type + ":" + pin.head.id
      )
        knownEdges.set(pin.key, pin.head);
      if (files.has(pin.key) || pin.removed) continue;
      try {
        const raw = await optional(
          join(
            this.local,
            "Sicherungen",
            hash(this.root),
            hash(view),
            pin.key + ".json",
          ),
        );
        if (!raw || hash(raw) !== pin.key)
          throw Error("Lokale Fassung fehlt oder ist beschädigt.");
        const f = { ...unpack(raw), raw, key: pin.key, localFallback: true };
        if (f.type + ":" + f.id !== pin.token || f.removed)
          throw Error("Unpassende lokale Fassung.");
        if (f.type === "project") await this.verify("project", f.value.doc);
        files.set(pin.key, f);
      } catch (e) {
        if (e.code === "ECANCELED") throw e;
        unavailable.set(
          pin.key,
          "Bekannte Datei fehlt · " + view + " · " + e.message,
        );
      }
    }
    // Only a locally validated payload or tombstone starts a traversal.
    // Small scoped receipts can bridge missing intermediate payloads.
    const invalidEdges = new Set(),
      retired = new Set(),
      ancestry = new Map(),
      gaps = new Map(),
      links = new Map();
    for (const f of files.values()) {
      const parents = new Set();
      let child = f;
      while (child.parent && !parents.has(child.parent)) {
        const p =
          files.get(child.parent) ??
          knownEdges.get(child.parent) ??
          receipts.get(child.parent);
        if (!p) {
          parents.add(child.parent);
          if (child.parentScope?.proof) gaps.set(f.key, child.parent);
          break;
        }
        if (!files.has(p.key) && !child.parentScope?.proof) break;
        if (!related(child, p)) {
          invalidEdges.add(child.key);
          issues.push(
            "Ungültiger Revisionsverweis · " +
              (f.path ? basename(f.path) : f.id),
          );
          break;
        }
        links.set(child.key, { child, parent: p });
        parents.add(p.key);
        retired.add(p.key);
        child = p;
      }
      ancestry.set(f.key, parents);
    }
    for (const [key, issue] of unavailable)
      if (!retired.has(key)) issues.push(issue);
    for (const r of receipts.values()) {
      if (!files.has(r.key) && !retired.has(r.key)) {
        issues.push(
          "Synchronisierung ausstehend · Nachfolgefassung " +
            r.key.slice(0, 12),
        );
      }
    }
    for (const key of legacy)
      if (files.has(key) && !retired.has(key)) {
        issues.push(
          "Alter Revisionsbeleg ohne verfügbaren Nachfolger · " +
            key.slice(0, 12),
        );
      }

    const groups = new Map();
    for (const f of files.values()) {
      if (invalidEdges.has(f.key)) continue;
      if (retired.has(f.key)) {
        if (f.path && cache.has(f.path) && !f.value?.deferred)
          cache.set(f.path, {
            ...edge(f),
            removed: f.removed,
            legacy: f.legacy,
            path: f.path,
            stamp: f.stamp,
          });
        continue;
      }
      if (!f.removed && !f.value) {
        const raw = await fs.readFile(f.path, "utf8");
        if (hash(raw) !== f.key)
          throw Error(
            "Projekt während des Ladens geändert. Bitte erneut laden.",
          );
        Object.assign(f, unpack(raw), { raw });
      }
      if (f.localFallback)
        issues.push(
          "Lokale Projektsicherung verwendet · Originaldatei ausstehend · " +
            (f.value?.doc?.name ?? f.id),
        );
      const token = f.type + ":" + f.id;
      const group = groups.get(token) ?? [];
      group.push(f);
      groups.set(token, group);
    }
    const { bases, entries, folders } = projectHeads(
      groups,
      pins,
      ancestry,
      gaps,
      issues,
      links,
    );
    const bindings = JSON.stringify([...pins]);
    if (bindings !== saved || (localBindings && saved !== localBindings))
      await atomic(join(this.local, "Zweige"), basename(bindingFile), bindings);
    return {
      entries,
      folders,
      issues,
      bases,
      ancestry,
      receipts,
      legacy,
      damaged,
      bindings,
      inventory: [...inventory].sort(([a], [b]) =>
        a < b ? -1 : a > b ? 1 : 0,
      ),
      signature: hash(
        JSON.stringify([stamps.sort(), issues.slice().sort(), bindings]),
      ),
    };
  }
  async open({ protect = true } = {}) {
    if (!this.tree) await fs.mkdir(this.root, { recursive: true });
    const result = await this.scan();
    this.descriptorKeys = new Map();
    this.bases = result.bases;
    this.views = new Map(result.entries.map((e) => [e.doc.id, e]));
    this.signature = result.signature;
    this.inventory = result.inventory;
    this.references = Object.fromEntries(
      [...result.bases].map(([view, f]) => [view, reference(f)]),
    );
    if (protect) {
      for (const [view, f] of result.bases) {
        if (f.localFallback) continue;
        const id = view.slice(f.type.length + 1);
        try {
          if (this.tree && f.type==="project")
            await finder.cacheResources(this,f.value.deferred?.revisions ?? require("./app-resources.cjs").appRefs(f.value.doc));
          const dir = join(
            this.local,
            "Sicherungen",
            hash(this.root),
            hash(view),
          );
          if (
            !(await fs.stat(join(dir, f.key + ".json")).catch((e) => {
              if (!missing(e)) throw e;
            }))
          ) {
            const raw = await finder.rawOf(this,f);
            if (hash(raw) !== f.key)
              throw Error("Projektdatei hat sich geändert.");
            await this.snapshot(f.type, id, f.key, raw);
          }
        } catch (e) {
          result.issues.push(
            "Lokale Projektsicherung fehlgeschlagen · " +
              id +
              " · " +
              e.message,
          );
        }
      }
    }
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
    this.liveDocKey = null;
    this.liveStamp = null;
    this.legacyLiveDoc = null;
    if (session.live && isKey(session.liveDocKey)) {
      try {
        const raw = await fs.readFile(
          this.liveDocPath(session.liveDocKey),
          "utf8",
        );
        if (hash(raw) !== session.liveDocKey) throw Error();
        session.live.doc = JSON.parse(raw);
        this.liveDocKey = session.liveDocKey;
      } catch {
        result.issues.push(
          "Das Dokument der lokalen Sitzung ist beschädigt. Die vorbereiteten Projekte sind verfügbar.",
        );
        session.live = null;
      }
    } else this.legacyLiveDoc = session.live?.doc;
    const localId = (ref) =>
      resolveReference(ref, result.bases, result.ancestry)?.slice(
        ref.type.length + 1,
      );
    const active = localId(session.activeReference) ?? session.active;
    this.activeId = active;
    this.recent = { ...session.recent };
    for (const [id, ref] of Object.entries(session.recentReferences ?? {})) {
      const next = localId(ref);
      if (next && next !== id) {
        delete this.recent[id];
        this.recent[next] = session.recent[id];
      }
    }
    if (session.live?.doc && session.liveReference) {
      const view = localId(session.liveReference);
      if (view) session.live.doc.id = view;
    }
    for (const entry of result.entries)
      entry.touched = this.recent[entry.doc.id] ?? entry.touched;
    // Keep the original base of a resumed lesson, even if a remote edit arrived.
    if (session.live?.doc?.id && isKey(session.liveBase)) {
      const view = "project:" + session.live.doc.id;
      let source = session.liveSource ?? result.receipts.get(session.liveBase);
      if (!source) {
        const original = [...this.cache.values()].find(
          (f) => f.key === session.liveBase,
        );
        if (original) source = edge(original);
        else {
          const raw = await optional(
            join(
              this.local,
              "Sicherungen",
              hash(this.root),
              hash(view),
              session.liveBase + ".json",
            ),
          );
          if (raw && hash(raw) === session.liveBase)
            source = edge({ ...unpack(raw), key: session.liveBase });
        }
      }
      this.liveBase = {
        key: session.liveBase,
        id: session.live.doc.id,
        source,
      };
    } else this.liveBase = null;
    if (this.lazy && result.entries.length) {
      const chosen =
        result.entries.find(
          (e) =>
            !e.doc.template && e.doc.id === (session.live?.doc?.id ?? active),
        ) ?? result.entries.find((e) => !e.doc.template);
      if (chosen?.deferred)
        result.entries[result.entries.indexOf(chosen)] = await this.project(
          chosen.doc.id,
          chosen.deferred.key,
        );
    }
    for (const entry of result.entries.filter((e) => !e.deferred)) {
      const issues = await this.readiness(entry.doc);
      result.issues.push(
        ...issues.map((issue) => entry.doc.name + " · " + issue),
      );
    }
    return {
      version: 1,
      entries: result.entries,
      folders: result.folders,
      issues: result.issues,
      references: this.references,
      active,
      live: session.live ?? null,
    };
  }
  async readiness(doc) {
    const { availability, documentApps } = require("./app-resources.cjs");
    return availability(
      join(this.root, ".folio-apps"),
      documentApps(doc),
      this.resourceStamps,
    );
  }
  async project(id, expected) {
    const f = this.bases.get("project:" + id);
    if (
      !f ||
      (expected &&
        expected !== f.key &&
        !this.descriptorKeys.get(id)?.has(expected))
    )
      throw Error("Projekt wurde geändert. Bitte Dateien neu einlesen.");
    const raw = await finder.rawOf(this,f);
    if (hash(raw) !== f.key)
      throw Error("Projektdatei wurde während des Öffnens geändert.");
    const value = unpack(raw).value,
      view = this.views?.get(id);
    return {
      ...value,
      folder: view?.folder ?? value.folder,
      doc: { ...value.doc, id, name: view?.doc.name ?? value.doc.name },
    };
  }
  async summary(id) {
    const f = this.bases.get("project:" + id),
      view = this.views?.get(id);
    if (!f) throw Error("Projekt fehlt.");
    if (view?.deferred?.key === f.key) return view;
    const compact = this.cache.get(f.path);
    if (compact?.key === f.key && compact.value?.deferred)
      return {
        ...compact.value,
        folder: view?.folder ?? compact.value.folder,
        doc: {
          ...compact.value.doc,
          id,
          name: view?.doc.name ?? compact.value.doc.name,
        },
      };
    return this.project(id);
  }
  liveDocPath(key) {
    return join(
      this.local,
      "Sitzungsdokumente",
      hash(this.root),
      key + ".json",
    );
  }
  sessionPath() {
    return join(this.local, "Sitzungen", hash(this.root) + ".json");
  }
  async changed() {
    return (await this.scan(undefined, { polling: true })).signature !== this.signature;
  }
  async snapshot(type, id, key, raw) {
    const dir = join(
      this.local,
      "Sicherungen",
      hash(this.root),
      hash(type + ":" + id),
    );
    const record = join(dir, key + ".json");
    if (!(await optional(join(dir, "projekt-id"))))
      await atomic(dir, "projekt-id", id);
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
  async sessionStamp(key) {
    const st = await fs.lstat(this.liveDocPath(key), { bigint: true }).catch(e => {
      if (!missing(e)) throw e;
    });
    if (!st?.isFile()) return null;
    return [st.dev, st.ino, st.size, st.ctimeNs, st.mtimeNs].join(":");
  }
  async canReuseSession(key) {
    if (!key) return false;
    const stamp = await this.sessionStamp(key);
    if (!stamp) return false;
    if (stamp === this.liveStamp) return true;
    const raw = await optional(this.liveDocPath(key));
    if (!raw || hash(raw) !== key) return false;
    this.liveStamp = stamp;
    return true;
  }
  async save({ changes, active, live, recent, reuseLiveDoc = false }) {
    // Request a full retry before publishing any part of this delta.
    if (live && !live.doc && reuseLiveDoc && !this.legacyLiveDoc &&
        !(await this.canReuseSession(this.liveDocKey)))
      return { needLiveDoc: true };
    await fs.access(this.root);
    if(this.tree){
      await finder.check(this);
      changes=finder.order(changes,this.bases);
    }
    this.recent = { ...this.recent, ...recent };
    const publications = new Map();
    if (changes.length && !this.writer) {
      const writerDir = join(this.local, "Schreiber");
      const token = hash(this.root) + ".txt";
      this.writer = await optional(join(writerDir, token));
      if (!isKey(this.writer)) {
        this.writer = hash(randomUUID());
        await atomic(writerDir, token, this.writer);
      }
    }
    for (const change of changes) {
      const { type, id } = change;
      let { value } = change;
      if (
        !["project", "folder"].includes(type) ||
        typeof id !== "string" ||
        !id
      )
        throw Error("Ungültiger Speichervorgang.");
      const token = type + ":" + id,
        base = this.bases.get(token);
      const priorDescriptor = value?.deferred?.key;
      if (type === "project" && value?.deferred) {
        const original = await this.project(id, value.deferred.key);
        value = {
          ...original,
          doc: { ...original.doc, name: value.doc.name },
          favorite: value.favorite,
          folder: value.folder,
          touched: value.touched,
        };
      }
      if (!base && value === null) continue;
      const parent =
        type === "project" && this.liveBase?.id === id && !live
          ? this.liveBase.key
          : base?.key;
      const source =
        type === "project" && this.liveBase?.id === id && !live
          ? this.liveBase.source
          : base;
      const folder = this.bases.get(
        "folder:" + (type === "folder" ? value?.parent : value?.folder),
      );
      const raw = encode(
        type,
        this.tree ? id : source?.id ?? id,
        value,
        this.tree && value ? null : parent,
        id,
        !this.tree && source ? parentIdentity(source) : null,
        {
          writer: this.writer,
          line:
            source?.writer === this.writer &&
            source.line &&
            parent === base?.key
              ? source.line
              : hash(randomUUID()),
        },
        !this.tree && folder ? reference(folder) : undefined,
      );
      const key = hash(raw),
        next = { ...unpack(raw), key, raw };
      if (next.type === "project" && !next.removed)
        await this.verify("project", next.value.doc);
      if (base?.raw) await this.snapshot(type, id, base.key, base.raw);
      if (value) await this.snapshot(type, id, key, raw);
      if (this.tree) {
        await finder.publish(this,change,value,base,next);
      } else {
        const name = filename(type, id, value?.doc?.name ?? value?.name);
        await atomic(this.root, name, raw);
        next.path = join(this.root, name);
      }
      this.bases.set(token, next);
      if (priorDescriptor)
        this.descriptorKeys.set(id, new Set([priorDescriptor]));
      else this.descriptorKeys.delete(id);
      publications.set(key, next);
      if (parent && !this.tree) {
        const dir = join(this.root, "Revisionen");
        await atomic(dir, key + ".retired", JSON.stringify(edge(next)));
        // Keep the immediate predecessor. Compact only an older managed
        // payload whose exact bytes have been captured; keep its scoped edge.
        const ancestor =
          base &&
          base.key === parent &&
          base.parent &&
          [...this.cache.values()].find(
            (f) =>
              f.key === base.parent &&
              related(base, f) &&
              /(?:^| -- )[a-f0-9]{12}-[a-f0-9-]{36}\.(folio|folder\.json)$/.test(
                basename(f.path),
              ),
          );
        if (ancestor) {
          await atomic(
            dir,
            ancestor.key + ".retired",
            JSON.stringify(edge(ancestor)),
          );
          const captured = join(this.root, filename(type, id, "Revision"));
          try {
            await fs.rename(ancestor.path, captured);
            if (hash(await fs.readFile(captured)) === ancestor.key)
              await fs.unlink(captured);
          } catch (e) {
            if (!missing(e)) throw e;
          }
        }
      }
    }
    const previousKey = this.liveDocKey;
    let liveDocKey = null;
    if (live) {
      const doc = live.doc ?? (reuseLiveDoc && this.legacyLiveDoc);
      if (doc) {
        const data = JSON.stringify(doc);
        liveDocKey = hash(data);
        if (previousKey !== liveDocKey || !(await this.canReuseSession(liveDocKey)))
          await atomic(
            dirname(this.liveDocPath(liveDocKey)),
            liveDocKey + ".json",
            data,
          );
      } else if (reuseLiveDoc && previousKey) liveDocKey = previousKey;
      else throw Error("Dokument für die Sitzung fehlt.");
    }
    const nextStamp = liveDocKey ? await this.sessionStamp(liveDocKey) : null;
    if (liveDocKey && !nextStamp) throw Error("Sitzungsdokument fehlt.");
    const nextBase = !live ? null : this.liveBase ?? {
        id: live.doc.id,
        key: this.bases.get("project:" + live.doc.id)?.key,
        source:
          this.bases.get("project:" + live.doc.id) &&
          edge(this.bases.get("project:" + live.doc.id)),
      };
    await atomic(
      join(this.local, "Sitzungen"),
      basename(this.sessionPath()),
      JSON.stringify({
        active,
        live: live
          ? { index: live.index, clocks: live.clocks, step: live.step }
          : null,
        liveDocKey,
        recent: this.recent,
        liveBase: nextBase?.key,
        liveSource: nextBase?.source,
        liveReference: nextBase?.source && reference(nextBase.source),
        activeReference: this.bases.has("project:" + active)
          ? reference(this.bases.get("project:" + active))
          : undefined,
        recentReferences: Object.fromEntries(
          Object.keys(this.recent).flatMap((id) =>
            this.bases.has("project:" + id)
              ? [[id, reference(this.bases.get("project:" + id))]]
              : [],
          ),
        ),
      }),
    );
    this.liveBase = nextBase;
    this.liveStamp = nextStamp;
    this.liveDocKey = liveDocKey;
    this.legacyLiveDoc = null;
    if (previousKey && previousKey !== liveDocKey)
      await fs.unlink(this.liveDocPath(previousKey)).catch((e) => {
        if (!missing(e)) throw e;
      });
    if (!changes.length) return;
    // Do not acknowledge concurrent external publications until the renderer
    // actually reloads them.
    const state = await this.scan(publications);
    this.views = new Map(state.entries.map((e) => [e.doc.id, e]));
    if (this.tree) {
      for(const c of changes) if(c.type==="folder" && c.value){
        const token="folder:"+c.id;
        if(state.bases.has(token))this.bases.set(token,state.bases.get(token));
      }
    }
    if (this.lazy || this.tree)
      for (const [view, f] of this.bases) {
        const current = state.bases.get(view);
        if (current?.key === f.key) this.bases.set(view, current);
      }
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
            out.push({
              id: (await optional(join(base, dir, "projekt-id"))) ?? item.id,
              name: item.value.doc.name,
            });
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
    const doc = unpack(raw).value.doc;
    await this.verify("project", doc);
    return { ...doc, id };
  }
  async copyTo(parent, { salvage = false, restore = false } = {}) {
    const resolved = await fs.realpath(parent),
      root = await fs.realpath(this.root);
    if (resolved === root || resolved.startsWith(root + sep))
      throw Error("Bitte einen Ort außerhalb der Bibliothek wählen.");
    const temp = await fs.mkdtemp(join(resolved, ".folio-sicherung-"));
    const target = join(
      resolved,
      (salvage ? "Folio-Bergung-" : "Folio-Sicherung-") + randomUUID(),
    );
    const stage = salvage ? join(temp, "Material") : temp;
    try {
      const before = await this.scan();
      const collection = await require("./collection.cjs").copy(
        this.root,
        stage,
      );
      const expectedApps = before.entries.flatMap(
        (e) =>
          e.deferred?.revisions ??
          require("./app-resources.cjs").appRefs(e.doc),
      );
      const { copyResources } = require("./app-library.cjs");
      const appDamage = salvage ? new Map() : undefined;
      const resources = await copyResources(
        this.root,
        stage,
        expectedApps,
        appDamage,
      );
      if (restore) {
        const manifest = await optional(
          join(this.root, ".folio-sicherungsstand.json"),
        );
        if (manifest !== undefined) {
          const inventory = JSON.parse(manifest);
          if (inventory.partial)
            throw Error(
              "Teilbergung: Das geborgene Material lässt sich als Bibliotheksordner öffnen. Details stehen im Bergungsbericht.",
            );
          if (
            inventory.version !== 1 ||
            (inventory.collection ?? null) !== collection ||
            JSON.stringify(inventory.resources ?? []) !==
              JSON.stringify(resources) ||
            JSON.stringify(inventory.files) !== JSON.stringify(before.inventory)
          )
            throw Error(
              "Sicherung unvollständig oder seit der Erstellung geändert. Dateibestand stimmt nicht mit dem Sicherungsverzeichnis überein.",
            );
        } else if (
          (await optional(join(this.root, ".folio-zweige.json"))) !== undefined
        ) {
          throw Error("Das Verzeichnis der gesicherten Dateien fehlt.");
        }
      }
      const incomplete = before.issues.filter(
        (i) =>
          !i.startsWith("Bearbeitungskonflikt") &&
          !(
            salvage &&
            [...before.damaged.keys()].some((path) =>
              i.startsWith(path + " · "),
            )
          ),
      );
      if (incomplete.length)
        throw Error("Sicherung unvollständig · " + incomplete.join(" · "));
      if (salvage && !before.damaged.size && !appDamage.size)
        throw Error("Keine beschädigten Originale zur Bergung vorhanden.");
      if(this.tree){
        await atomic(stage,finder.marker,JSON.stringify({version:1,id:randomUUID()}));
        for(const [key,f] of before.bases) if(f.type==="folder")
          await atomic(join(stage,relative(this.root,f.path)),finder.folderInfo,JSON.stringify({version:1,id:key.slice(7)}));
      }
      for (const [path, f] of this.cache) {
        const rel = relative(this.root, path);
        const data = await fs.readFile(path);
        if (hash(data) !== (f.fileHash ?? f.key))
          throw Error("Quelldatei während der Sicherung geändert.");
        await atomic(join(stage, dirname(rel)), basename(path), data);
      }
      for (const [key, r] of before.receipts)
        await atomic(
          join(stage, "Revisionen"),
          key + ".retired",
          JSON.stringify(r),
        );
      for (const key of before.legacy)
        await atomic(join(stage, "Revisionen"), key + ".retired", "");
      await atomic(stage, ".folio-zweige.json", before.bindings);
      if (salvage) {
        const inventory = [];
        for (const [rel, error] of [...before.damaged, ...appDamage]) {
          const path = join(this.root, rel);
          if (appDamage.has(rel)) {
            try {
              await require("./app-resources.cjs").ordinary(this.root, path);
            } catch {
              inventory.push({ datei: rel, fehler: error });
              continue;
            }
          }
          const data = await fs.readFile(path),
            key = hash(data);
          await atomic(join(temp, "Originale"), key + ".bin", data);
          if (
            hash(await fs.readFile(join(temp, "Originale", key + ".bin"))) !==
            key
          )
            throw Error("Fehler beim Sichern des beschädigten Originals.");
          inventory.push({ datei: rel, fehler: error, sha256: key });
        }
        await atomic(
          temp,
          "Bergungsbericht.json",
          JSON.stringify(inventory, null, 2),
        );
      }
      // Restore into a fresh profile and run the actual workspace reader. A
      // repair, a missing resource or any newly lost branch invalidates backup.
      const isolated = await fs.mkdtemp(
        join(require("node:os").tmpdir(), "folio-pruefprofil-"),
      );
      try {
        const reader = new LibraryStore(stage, isolated, this.verify);
        const workspace = await reader.open({ protect: false });
        const anticipated = new Set();
        if (salvage)
          for (const entry of workspace.entries)
            for (const issue of await reader.readiness(entry.doc))
              anticipated.add(entry.doc.name + " · " + issue);
        if (
          workspace.issues.some(
            (i) => !i.startsWith("Bearbeitungskonflikt") && !anticipated.has(i),
          )
        )
          throw Error(
            "Fehler beim Wiederherstellen · " + workspace.issues.join(" · "),
          );
        await this.verify("workspace", workspace);
        if (!salvage)
          for (const entry of workspace.entries)
            await require("./app-resources.cjs").projectManifests(
              join(stage, ".folio-apps"),
              entry.doc,
            );
        await atomic(
          stage,
          ".folio-sicherungsstand.json",
          JSON.stringify({
            version: 1,
            files: reader.inventory,
            ...(collection ? { collection } : {}),
            resources,
            ...(appDamage?.size ? { partial: true } : {}),
          }),
        );
        const keys = (bases) =>
          [...bases]
            .map(([k, v]) => k + " " + v.key)
            .sort()
            .join();
        if (
          (await require("./collection.cjs").copy(this.root, null)) !==
            collection ||
          keys(before.bases) !== keys(reader.bases) ||
          JSON.stringify(resources) !==
            JSON.stringify(
              await copyResources(
                this.root,
                null,
                expectedApps,
                salvage ? new Map() : undefined,
              ),
            ) ||
          (await this.scan()).signature !== before.signature
        )
          throw Error(
            "Bibliothek während der Sicherung geändert. Bitte erneut sichern.",
          );
      } finally {
        await fs.rm(isolated, { recursive: true, force: true });
      }
      await fs.rename(temp, target);
      return target;
    } finally {
      await fs.rm(temp, { recursive: true, force: true });
    }
  }
}
module.exports = { LibraryStore, atomic, hash, encode, filename, optional };
