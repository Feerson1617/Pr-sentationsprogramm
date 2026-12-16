const fs = require("node:fs/promises");
const { extname, relative, sep, join, isAbsolute } = require("node:path");
const { hash, unpack } = require("./revisions.cjs");
const finder = require("./finder-library.cjs");
const resources = require("./app-resources.cjs");

// Only the main process can enqueue a filesystem path. A renderer may ask
// for the next document, never supply a path or discover its location.
function finderInbox(notify) {
  const paths = new Set();
  return {
    add(path) {
      if (
        typeof path !== "string" ||
        !isAbsolute(path) ||
        extname(path).toLowerCase() !== ".folio"
      )
        return;
      paths.add(path);
      notify();
    },
    async next(store) {
      const [path] = paths;
      if (!path) return null;
      paths.delete(path);
      try {
        await finder.check(store);
        if (!(await fs.lstat(path)).isFile()) throw Error();
        const file = await fs.realpath(path);
        const inside = relative(await fs.realpath(store.root), file);
        if (
          !inside.startsWith(".." + sep) &&
          inside !== ".." &&
          !isAbsolute(inside)
        ) {
          for (const [view, f] of store.bases) {
            if (!view.startsWith("project:") || !f.path) continue;
            if (
              f.path !== path &&
              (await fs.realpath(f.path).catch(() => null)) !== file
            )
              continue;
            if ((await finder.digest(file)) === (f.fileHash ?? f.key))
              return { id: view.slice(8) };
            return {
              error:
                "Die Datei hat sich geändert. Bitte zuerst die Dateiänderungen laden.",
            };
          }
          if (store.tree)
            return {
              error:
                "Neue Bibliotheksdatei erkannt. Bitte die Dateiänderungen laden.",
            };
        }
        const { raw, fileHash } = await finder.publication(
          { root: store.root, tree: true, verify: store.verify },
          file,
        );
        const record = unpack(raw);
        if (record.type !== "project" || record.removed) throw Error();
        const doc = record.value.doc;
        await store.verify("project", doc);
        const issues = await resources.availability(
          join(store.root, ".folio-apps"),
          resources.documentApps(doc),
        );
        if (issues.length) throw Error();
        await finder.cacheResources(store, resources.appRefs(doc));
        return {
          doc,
          key: hash(JSON.stringify([file, fileHash ?? hash(raw)])),
        };
      } catch {
        return {
          error:
            "Die Folio-Datei oder ihre Medien sind nicht vollständig verfügbar. Download und Speicherort prüfen.",
        };
      }
    },
  };
}
module.exports = { finderInbox };
