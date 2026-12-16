const fs = require("node:fs/promises");
const { constants, createReadStream, createWriteStream } = require("node:fs");
const { join, basename, dirname, relative, sep } = require("node:path");
const { createHash, randomUUID } = require("node:crypto");
const { Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const { crc32 } = require("node:zlib");
const yauzl = require("yauzl");
const yazl = require("yazl");

const hash = (data) => createHash("sha256").update(data).digest("hex");
const key = (value) =>
  typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
function resourceName(value) {
  if (
    typeof value !== "string" ||
    value.normalize("NFC") !== value ||
    /[\\:\x00-\x1f\x7f]/u.test(value) ||
    value.split("/").some((part) => !part || part === "." || part === "..")
  )
    throw Error("Ungültiger Ressourcenpfad.");
  return value;
}
async function ordinary(root, path) {
  if (!(await fs.lstat(root)).isDirectory())
    throw Error("Ungültiger Ressourcenordner.");
  const base = await fs.realpath(root);
  if (
    (await fs.realpath(path)) !== join(base, relative(root, path)) ||
    !(await fs.lstat(path)).isFile()
  )
    throw Error("Nur reguläre lokale Dateien sind zulässig.");
  return path;
}
async function walk(dir, visit, prefix = "") {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if ([".git", ".DS_Store", "__MACOSX"].includes(entry.name)) continue;
    const name = resourceName(prefix + entry.name),
      path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, visit, name + "/");
    else if (entry.isFile()) await visit(name, path);
    else throw Error("Verweis oder Spezialdatei im Anwendungsordner.");
  }
}
async function entries(zipPath, visit) {
  const zip = await new Promise((ok, fail) =>
    yauzl.open(zipPath, { lazyEntries: true, strictFileNames: true }, (e, z) =>
      e ? fail(e) : ok(z),
    ),
  );
  try {
    await new Promise((ok, fail) => {
      zip.once("error", fail);
      zip.once("end", ok);
      zip.on("entry", (entry) => {
        (async () => {
          const directory = entry.fileName.endsWith("/");
          const name = resourceName(
            directory ? entry.fileName.slice(0, -1) : entry.fileName,
          );
          const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
          if (
            (mode && mode !== (directory ? 0o040000 : 0o100000)) ||
            entry.generalPurposeBitFlag & 1
          )
            throw Error("Spezialdatei oder verschlüsselter ZIP-Eintrag.");
          if (
            !directory &&
            !name.startsWith("__MACOSX/") &&
            !name.split("/").includes(".git")
          ) {
            const stream = await new Promise((res, rej) =>
              zip.openReadStream(entry, (e, s) => (e ? rej(e) : res(s))),
            );
            try {
              await visit(name, stream, entry.uncompressedSize, entry.crc32);
            } finally {
              stream.destroy();
            }
          }
          zip.readEntry();
        })().catch(fail);
      });
      zip.readEntry();
    });
  } finally {
    zip.close();
  }
}
async function checkedFile(root, sub, name) {
  if (!key(name)) throw Error("Ungültige Ressourcennummer.");
  return ordinary(root, join(root, sub, name));
}
async function directory(dir) {
  await fs.mkdir(dir, { recursive: true });
  if (!(await fs.lstat(dir)).isDirectory())
    throw Error("Der Ressourcenordner wurde ersetzt.");
}
async function writeAtomic(dir, name, data) {
  await directory(dir);
  const tmp = join(dir, ".neu-" + randomUUID());
  try {
    await fs.writeFile(tmp, data, { flag: "wx", mode: 0o600 });
    await fs.rename(tmp, join(dir, name));
  } finally {
    await fs.rm(tmp, { force: true });
  }
}
async function storeStream(root, stage, stream, size, crc) {
  const space = await fs.statfs(root, { bigint: true });
  if (
    !Number.isSafeInteger(size) ||
    size < 0 ||
    BigInt(size) > space.bavail * space.bsize
  )
    throw Error("Zu wenig Speicherplatz für die Ressource.");
  const tmp = join(stage, randomUUID()),
    hashState = createHash("sha256");
  let bytes = 0,
    checksum = 0;
  await pipeline(
    stream,
    new Transform({
      transform(chunk, _, done) {
        bytes += chunk.length;
        if (bytes > size) {
          done(Error("Ressourcengröße stimmt nicht."));
          return;
        }
        hashState.update(chunk);
        if (crc !== undefined) checksum = crc32(chunk, checksum);
        done(null, chunk);
      },
    }),
    createWriteStream(tmp, { flags: "wx", mode: 0o600 }),
  );
  if (bytes !== size || (crc !== undefined && checksum !== crc))
    throw Error("Unvollständige Ressource.");
  const digest = hashState.digest("hex"),
    dest = join(root, "blobs", digest);
  await directory(dirname(dest));
  try {
    await verifyBlob(root, digest);
    await fs.unlink(tmp);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    await fs.rename(tmp, dest);
  }
  return digest;
}
const fileStamp = (st) => [st.dev, st.ino, st.size, st.ctimeNs].join("-");
async function verifiedFile(root, digest) {
  const path = await checkedFile(root, "blobs", digest),
    h = createHash("sha256");
  const handle = await fs.open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const stamp = fileStamp(await handle.stat({ bigint: true }));
    for await (const part of handle.createReadStream({ autoClose: false }))
      h.update(part);
    if (
      h.digest("hex") !== digest ||
      fileStamp(await handle.stat({ bigint: true })) !== stamp
    )
      throw Object.assign(Error("Beschädigte Anwendungsressource."), {
        code: "EBADHASH",
      });
    return { path, stamp };
  } finally {
    await handle.close();
  }
}
async function verifyBlob(root, digest) {
  return (await verifiedFile(root, digest)).path;
}
function manifest(data) {
  const m = JSON.parse(data);
  if (m.version !== 1 || !Array.isArray(m.files) || !m.files.length)
    throw Error("Ungültiges Anwendungsmanifest.");
  const seen = new Set();
  for (const pair of m.files) {
    if (!Array.isArray(pair) || pair.length !== 2 || !key(pair[1]))
      throw Error("Ungültige Manifestressource.");
    const name = resourceName(pair[0]).toLowerCase();
    if (seen.has(name)) throw Error("Mehrdeutiger Ressourcenname.");
    seen.add(name);
  }
  return m;
}
async function revision(root, rev) {
  const raw = await fs.readFile(await checkedFile(root, "revisions", rev));
  if (hash(raw) !== rev)
    throw Object.assign(Error("Beschädigte Anwendungsrevision."), {
      code: "EBADHASH",
    });
  return manifest(raw);
}
const mediaExtension = /\.(mp3|m4a|aac|wav|ogg|mp4|m4v|webm|mov)$/i;
async function prepareBuild(scratch, source, media = false) {
  await directory(scratch);
  const stage = await fs.mkdtemp(join(scratch, ".import-")),
    files = new Map(),
    names = new Set();
  try {
    const add = async (name, stream, size, crc) => {
      const normalized = resourceName(name).toLowerCase();
      if (names.has(normalized)) throw Error("Doppelter Ressourcenname.");
      names.add(normalized);
      files.set(name, await storeStream(stage, stage, stream, size, crc));
    };
    const fromFile = async (name, path) => {
      await ordinary(sourceDir, path);
      const stat = await fs.stat(path);
      await add(
        name,
        createReadStream(path, {
          flags: constants.O_RDONLY | constants.O_NOFOLLOW,
        }),
        stat.size,
      );
    };
    const stat = await fs.lstat(source),
      sourceDir = stat.isDirectory() ? source : dirname(source);
    if (media) {
      const ext = mediaExtension.exec(basename(source))?.[1].toLowerCase();
      if (!ext || !stat.isFile()) throw Error("Unbekannte Mediendatei.");
      await fromFile("clip." + ext, source);
    } else if (stat.isDirectory()) await walk(source, fromFile);
    else if (stat.isFile() && /\.zip$/i.test(source))
      await entries(source, add);
    else if (stat.isFile() && /\.html?$/i.test(source))
      await fromFile(basename(source), source);
    else throw Error("Bitte HTML-Datei, Webordner oder ZIP wählen.");
    const pages = [...files.keys()]
      .filter((n) => media || /\.html?$/i.test(n))
      .sort(
        (a, b) =>
          Number(!/(^|\/)index\.html?$/i.test(a)) -
            Number(!/(^|\/)index\.html?$/i.test(b)) ||
          a.length - b.length ||
          a.localeCompare(b),
      );
    if (!pages.length) throw Error("Kein HTML-Einstiegspunkt gefunden.");
    const data = JSON.stringify({
        version: 1,
        files: [...files].sort(([a], [b]) => (a < b ? -1 : 1)),
      }),
      rev = hash(data);
    await writeAtomic(join(stage, "revisions"), rev, data);
    return { stage, rev, pages };
  } catch (error) {
    await fs.rm(stage, { recursive: true, force: true });
    throw error;
  }
}
async function importBuild(root, source) {
  const prepared = await prepareBuild(root, source);
  const { stage, rev, pages } = prepared;
  try {
    await publish(root, stage, [rev]);
    return { rev, pages };
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}
// Copy and verify the whole transaction before changing any published name.
const publications = new Map();
async function publish(root, source, revisions, finish) {
  const before = publications.get(root) ?? Promise.resolve();
  const next = before
    .catch(() => {})
    .then(() => publishVerified(root, source, revisions, finish));
  publications.set(root, next);
  try {
    return await next;
  } finally {
    if (publications.get(root) === next) publications.delete(root);
  }
}
async function publishVerified(
  root,
  source,
  revisions,
  finish = async () => {},
) {
  await directory(root);
  const stage = await fs.mkdtemp(join(root, ".publikation-")),
    files = new Map(),
    created = [];
  try {
    for (const rev of revisions) {
      const from = source instanceof Map ? source.get(rev) : source;
      const m = await revision(from, rev);
      for (const [, d] of m.files) files.set("blobs/" + d, from);
    }
    for (const rev of revisions)
      files.set(
        "revisions/" + rev,
        source instanceof Map ? source.get(rev) : source,
      );
    const pending = [];
    for (const [rel, from] of files) {
      const [area, digest] = rel.split("/"),
        dest = join(root, rel);
      await directory(dirname(dest));
      let existed = true;
      try {
        if (area === "revisions") await revision(root, digest);
        else await verifyBlob(root, digest);
        continue;
      } catch (e) {
        if (e.code === "ENOENT") existed = false;
        else if (e.code !== "EBADHASH") throw e;
      }
      const tmp = join(stage, rel);
      await directory(dirname(tmp));
      await fs.copyFile(await checkedFile(from, area, digest), tmp);
      if (area === "blobs") await verifyBlob(stage, digest);
      else await revision(stage, digest);
      pending.push({ tmp, dest, existed, area, digest });
    }
    for (const file of pending) {
      const stamp = await fs.stat(file.tmp, { bigint: true });
      if (file.existed) await fs.rename(file.tmp, file.dest);
      else {
        try {
          await fs.link(file.tmp, file.dest);
          created.push({ ...file, stamp });
        } catch (error) {
          if (error.code !== "EEXIST") throw error;
          if (file.area === "blobs") await verifyBlob(root, file.digest);
          else await revision(root, file.digest);
        }
      }
    }
    await finish();
  } catch (error) {
    // Undo only new inode publications. Repairs and previously shared blobs stay.
    for (const f of created.reverse()) {
      const st = await fs.lstat(f.dest, { bigint: true }).catch(() => null);
      if (st?.dev !== f.stamp.dev || st?.ino !== f.stamp.ino) continue;
      if (f.area === "blobs") {
        let shared = false;
        for (const name of await fs
          .readdir(join(root, "revisions"))
          .catch((error) => {
            if (error.code === "ENOENT") return [];
            throw error;
          })) {
          if (!key(name)) continue;
          try {
            if (
              (await revision(root, name)).files.some(([, d]) => d === f.digest)
            )
              shared = true;
          } catch {
            shared = true;
          }
          if (shared) break;
        }
        if (shared) continue;
      }
      await fs.unlink(f.dest).catch(() => {});
    }
    throw error;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}
async function availability(root, refs, cache = new Map()) {
  const issues = [],
    manifests = new Map(),
    checked = new Map();
  for (const ref of refs) {
    try {
      if (!manifests.has(ref.rev))
        manifests.set(ref.rev, await revision(root, ref.rev));
      const m = manifests.get(ref.rev);
      if (!m.files.some(([name]) => name === ref.entry))
        throw Error("HTML-Einstiegspunkt fehlt.");
      for (const [name, digest] of m.files) {
        if (!checked.has(digest)) {
          try {
            const path = await checkedFile(root, "blobs", digest),
              st = fileStamp(await fs.stat(path, { bigint: true }));
            if (cache.get(path) !== st) {
              cache.set(path, (await verifiedFile(root, digest)).stamp);
              if (cache.size > 4096) cache.delete(cache.keys().next().value);
            }
            checked.set(digest, "");
          } catch {
            checked.set(
              digest,
              "fehlt, ist beschädigt oder noch nicht synchronisiert",
            );
          }
        }
        if (checked.get(digest))
          issues.push(ref.name + " · " + name + " " + checked.get(digest));
      }
    } catch {
      issues.push(
        ref.name + " · Anwendungsrevision oder Einstiegspunkt nicht verfügbar",
      );
    }
  }
  return [...new Set(issues)];
}
function documentApps(doc) {
  return doc.slides.flatMap(sl=>[sl,...(Array.isArray(sl.states)?sl.states:[])]).flatMap((sl) =>
    sl.items
      .filter((it) => ["app", "audio", "video"].includes(it.kind))
      .map((it) => it.app),
  );
}
function appRefs(doc) {
  return [
    ...new Set(
      doc.slides.flatMap(sl=>[sl,...(Array.isArray(sl.states)?sl.states:[])]).flatMap((s) =>
        s.items
          .filter((it) => ["app", "audio", "video"].includes(it.kind))
          .map((it) => it.app.rev),
      ),
    ),
  ];
}
async function projectManifests(root, doc) {
  const found = new Map(),
    entries = new Map();
  for (const sl of doc.slides.flatMap(sl=>[sl,...(Array.isArray(sl.states)?sl.states:[])]))
    for (const it of sl.items) {
      if (!["app", "audio", "video"].includes(it.kind)) continue;
      const { rev, entry } = it.app;
      if (!found.has(rev)) {
        const m = await revision(root, rev);
        found.set(rev, m);
        entries.set(rev, new Set(m.files.map(([name]) => name)));
      }
      if (!entries.get(rev).has(entry))
        throw Error("HTML-Einstiegspunkt fehlt im Anwendungsmanifest.");
    }
  return found;
}
async function portable(root, project, target) {
  const temp = join(dirname(target), ".folio-" + randomUUID());
  try {
    const zip = new yazl.ZipFile(),
      blobs = new Set();
    zip.addBuffer(Buffer.from(JSON.stringify(project)), "project.json");
    for (const [rev, m] of await projectManifests(root, project)) {
      zip.addBuffer(
        await fs.readFile(await checkedFile(root, "revisions", rev)),
        "revisions/" + rev,
      );
      for (const [, d] of m.files) blobs.add(d);
    }
    for (const d of blobs) zip.addFile(await verifyBlob(root, d), "blobs/" + d);
    const done = pipeline(
      zip.outputStream,
      createWriteStream(temp, { flags: "wx" }),
    );
    zip.end();
    await done;
    await fs.rename(temp, target);
  } finally {
    await fs.rm(temp, { force: true });
  }
}
async function importPortable(root, source, verify) {
  await directory(root);
  const stage = await fs.mkdtemp(join(root, ".paket-"));
  let doc;
  try {
    const seen = new Set();
    await entries(source, async (name, stream, size, crc) => {
      if (seen.has(name)) throw Error("Doppelter Paketeintrag.");
      seen.add(name);
      const digest = await storeStream(stage, stage, stream, size, crc);
      if (name === "project.json") {
        doc = JSON.parse(
          await fs.readFile(join(stage, "blobs", digest), "utf8"),
        );
        return;
      }
      const [area, expected] = name.split("/");
      if (
        name !== area + "/" + digest ||
        !["blobs", "revisions"].includes(area) ||
        expected !== digest
      )
        throw Error("Unbekannter Paketeintrag.");
      if (area === "revisions") {
        await fs.mkdir(join(stage, area), { recursive: true });
        await fs.copyFile(
          join(stage, "blobs", digest),
          join(stage, area, digest),
        );
      }
    });
    await verify("project", doc);
    const manifests = await projectManifests(stage, doc);
    for (const m of manifests.values())
      for (const [, d] of m.files) {
        if (!seen.has("blobs/" + d))
          throw Error("Ressource fehlt im Projektpaket.");
      }
    await publish(root, stage, [...manifests.keys()]);
    return doc;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}
module.exports = {
  verifiedFile,
  fileStamp,
  hash,
  key,
  resourceName,
  ordinary,
  walk,
  revision,
  verifyBlob,
  writeAtomic,
  importBuild,
  prepareBuild,
  publish,
  availability,
  documentApps,
  appRefs,
  projectManifests,
  portable,
  importPortable,
};
