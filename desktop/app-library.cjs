const fs = require("node:fs/promises");
const { join, basename } = require("node:path");
const { randomUUID } = require("node:crypto");
const {
  key,
  revision,
  verifyBlob,
  writeAtomic,
  ordinary,
  importBuild,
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
async function cards(root) {
  const dir = join(root, "cards");
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
  return Promise.all(
    names
      .filter((n) => !n.startsWith("."))
      .map(async (n) => {
        if (!cardId(n)) throw Error("Unbekannte Anwendungskarte.");
        const card = validCard(
          JSON.parse(
            await fs.readFile(await ordinary(root, join(dir, n)), "utf8"),
          ),
        );
        if (card.id !== n) throw Error("Falsche Anwendungskennung.");
        return card;
      }),
  );
}
function attachApps({ handle, dialog, window, library, verify, instances }) {
  const root = () => join(library().root, ".folio-apps");
  handle("apps-list", () => cards(root()));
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
    const source = choice.filePaths[0];
    return {
      ...(await importBuild(root(), source)),
      name: basename(source).replace(/\.(zip|html?)$/i, ""),
    };
  });
  handle("apps-card", async (raw) => {
    const card = validCard(raw);
    const m = await revision(root(), card.rev);
    if (
      !m.files.some(([path]) => path === card.entry && /\.html?$/i.test(path))
    )
      throw Error("Unbekannter Einstiegspunkt.");
    await writeAtomic(join(root(), "cards"), card.id, JSON.stringify(card));
  });
  handle("apps-usage", async (id) => {
    if (!cardId(id)) throw Error("Unbekannte Anwendung.");
    return [...library().views.values()]
      .filter((e) =>
        (
          e.deferred?.applications ??
          e.doc.slides.flatMap((s) => s.items.map((it) => it.app?.id))
        ).includes(id),
      )
      .map((e) => e.doc.name);
  });
  handle("apps-delete", async (id) => {
    if (!cardId(id)) throw Error("Unbekannte Anwendung.");
    await fs.unlink(await ordinary(root(), join(root(), "cards", id)));
  });
  handle("apps-start", async (ref) => instances.start(root(), ref));
  handle("apps-stop", (token) => instances.stop(token));
  handle("apps-import-project", async (path) =>
    importPortable(root(), path, verify),
  );
}
async function copyResources(source, target, expected) {
  const root = join(source, ".folio-apps"),
    out = target && join(target, ".folio-apps"),
    required = new Set(expected);
  const list = await cards(root);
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
    const m = await revision(root, rev);
    for (const c of list.filter((card) => card.rev === rev))
      if (!m.files.some(([name]) => name === c.entry))
        throw Error("Gesicherte Anwendung hat keinen HTML-Einstiegspunkt.");
    for (const [, d] of m.files) blobs.add(d);
    const raw = await fs.readFile(
      await ordinary(root, join(root, "revisions", rev)),
    );
    if (out) await writeAtomic(join(out, "revisions"), rev, raw);
    inventory.push(["revisions/" + rev, rev]);
  }
  for (const d of blobs) {
    const file = await verifyBlob(root, d);
    if (out) {
      await fs.mkdir(join(out, "blobs"), { recursive: true });
      await fs.copyFile(file, join(out, "blobs", d));
      await verifyBlob(out, d);
    }
    inventory.push(["blobs/" + d, d]);
  }
  for (const c of list) {
    const data = JSON.stringify(c);
    if (out) await writeAtomic(join(out, "cards"), c.id, data);
    inventory.push([
      "cards/" + c.id,
      require("./app-resources.cjs").hash(data),
    ]);
  }
  return inventory.sort(([a], [b]) => a.localeCompare(b));
}
module.exports = { attachApps, copyResources };
