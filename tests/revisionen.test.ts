import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { blank } from "../src/model";
import { LibraryStore } from "./library-adapter";
import { hash } from "../desktop/library.cjs";
async function fixture(t) {
  const dir = await fs.mkdtemp(join(tmpdir(), "folio-lieferung-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const root = join(dir, "A"),
    local = join(dir, "Profil-A");
  const a = new LibraryStore(root, local);
  await a.open();
  const entry = {
    doc: blank("Start"),
    folder: "",
    favorite: true,
    touched: 20,
  };
  const id = entry.doc.id;
  const save = (s, name, view = id) =>
    s.save({
      changes: [
        {
          type: "project",
          id: view,
          value:
            name === null
              ? null
              : { ...entry, doc: { ...entry.doc, id: view, name } },
        },
      ],
      active: view,
      live: null,
    });
  await save(a, "Start");
  const replica = async (name) => {
    const path = join(dir, name);
    await fs.cp(root, path, { recursive: true });
    const s = new LibraryStore(path, join(dir, "Profil-" + name));
    await s.open();
    return s;
  };
  return { a, root, local, id, save, replica, dir, entry };
}
test("Beleg vor Nutzdaten, entfernter lokaler Vorgänger, fehlerhaftes Bild, verspätete Lieferung bis zur Löschung", async (t) => {
  const { a, root, save, replica, id } = await fixture(t);
  const b = await replica("B");
  const base = a.bases.get("project:" + id);
  await save(b, "Mitte");
  await save(b, "Neu");
  const newest = b.bases.get("project:" + id);
  await fs.cp(join(b.root, "Revisionen"), join(root, "Revisionen"), {
    recursive: true,
  });
  await fs.unlink(base.path);
  assert.equal((await a.open()).entries[0].doc.id, id);
  const bad = JSON.parse(newest.raw);
  bad.media.defekt = "data:image/png;base64,iVBORw0KGgoAAAAA";
  await fs.writeFile(join(root, "schaden.folio"), JSON.stringify(bad));
  let w = await a.open();
  assert.equal(w.entries[0].doc.name, "Start");
  assert.match(w.issues.join(" "), /schaden.folio/);
  await fs.unlink(join(root, "schaden.folio"));
  await fs.copyFile(newest.path, join(root, "neu.folio"));
  w = await a.open();
  assert.deepEqual(
    w.entries.map((e) => e.doc.name),
    ["Neu"],
  );
  assert.equal(w.entries[0].doc.id, id);
  await save(b, null);
  await fs.cp(join(b.root, "Revisionen"), join(root, "Revisionen"), {
    recursive: true,
  });
  assert.equal((await a.open()).entries[0].doc.name, "Neu");
  await fs.cp(b.root, root, { recursive: true });
  await fs.writeFile(join(root, "verspaetet.folio"), base.raw);
  assert.equal((await a.open()).entries.length, 0);
});
test("Kalter Restore und Weiterbearbeitung eines einzelnen Zweigs mit Favorit, zuletzt geöffnet und eigener Versionshistorie", async (t) => {
  const { a, root, local, id, save, replica, dir } = await fixture(t);
  const b = await replica("B"),
    c = await replica("C");
  await save(a, "A");
  await save(b, "B");
  await fs.cp(b.root, root, { recursive: true });
  let w = await a.open();
  const ids = new Map(
    w.entries.map((e) => [e.doc.name.split(" – ")[0], e.doc.id]),
  );
  assert.equal(ids.get("A"), id);
  const branch = ids.get("B");
  await a.save({
    changes: [],
    recent: { [branch]: 99 },
    active: branch,
    live: null,
  });
  await save(c, "C");
  await fs.cp(c.root, root, { recursive: true });
  const restarted = new LibraryStore(root, local);
  w = await restarted.open();
  assert.equal(w.active, branch);
  assert.equal(w.entries.find((e) => e.doc.id === branch).touched, 99);
  const target = await restarted.copyTo(dir),
    restored = new LibraryStore(target, join(dir, "Neu"));
  const restoredWorkspace = await restored.open();
  assert.deepEqual(
    restoredWorkspace.entries.map((e) => [e.doc.id, e.doc.name]).sort(),
    w.entries.map((e) => [e.doc.id, e.doc.name]).sort(),
  );
  await save(restored, "Fassung B", branch);
  w = await restored.open();
  assert.ok(
    w.entries.find(
      (e) =>
        e.doc.id === branch && e.favorite && e.doc.name.startsWith("Fassung B"),
    ),
  );
  assert.ok((await restored.catalog()).some((x) => x.id === branch));
  const history = await restored.versions(branch);
  assert.equal((await restored.recover(branch, history[0].key)).id, branch);
  await save(restored, null, branch);
  w = await restored.open();
  assert.equal(w.entries.length, 2);
  assert.equal(w.entries.find((e) => e.doc.id === id).doc.name, "A");
  assert.ok(w.entries.every((e) => e.doc.id !== branch));
});
test("Echte Wiederherstellung lehnt Ordnerreparatur ab, getrennte Bergung bewahrt defekte Originalbytes", async (t) => {
  const { a, dir, root } = await fixture(t);
  const data = Buffer.from([255, 0, 65, 123]);
  await fs.writeFile(join(root, "defekt.folio"), data);
  await assert.rejects(a.copyTo(dir), /unvollständig/);
  const result = await a.copyTo(dir, { salvage: true });
  assert.deepEqual(
    await fs.readFile(join(result, "Originale", hash(data) + ".bin")),
    data,
  );
  const recovered = new LibraryStore(
    join(result, "Material"),
    join(dir, "gesund"),
  );
  assert.equal((await recovered.open()).entries.length, 1);
  await fs.unlink(join(root, "defekt.folio"));
  await fs.writeFile(
    join(root, "extern.folder.json"),
    JSON.stringify({
      id: "x",
      name: "X",
      parent: "x",
      version: 2,
      record: "folder",
    }),
  );
  await assert.rejects(a.copyTo(dir), /Ordnerstruktur/);
  assert.ok(
    !(await fs.readdir(dir)).some(
      (f) =>
        f.startsWith(".folio-sicherung-") || f.startsWith("Folio-Sicherung-"),
    ),
  );
});
test("Unterbruch während der Wiederherstellungsprüfung gibt kein Sicherungsziel frei", async (t) => {
  const { a, root, dir } = await fixture(t);
  const original = a.verify.bind(a);
  a.verify = async (kind, data) => {
    await original(kind, data);
    if (kind === "workspace")
      await fs.writeFile(join(root, ".Warten.folio.icloud"), "");
  };
  await assert.rejects(a.copyTo(dir), /geändert/);
  assert.equal((await a.open()).entries.length, 1);
  assert.ok(!(await fs.readdir(dir)).some((f) => f.includes("icherung-")));
});
test("Falscher Typ oder Zweig im Vorgängerbezug kann keine intakte Fassung ablösen", async (t) => {
  const { a, root, id, save, replica } = await fixture(t);
  const b = await replica("B");
  await save(b, "Zukunft");
  const candidate = JSON.parse(b.bases.get("project:" + id).raw);
  candidate.revision.parentScope.branch = "fremd";
  await fs.writeFile(join(root, "falsch.folio"), JSON.stringify(candidate));
  const w = await a.open();
  assert.equal(w.entries.find((e) => e.doc.id === id).doc.name, "Start");
  assert.match(w.issues.join(" "), /Revisionsverweis/);
  candidate.revision.parentScope.type = "folder";
  await fs.writeFile(join(root, "falsch.folio"), JSON.stringify(candidate));
  assert.deepEqual(
    (await a.open()).entries.map((e) => e.doc.name),
    ["Start"],
  );
});
test("Enkel vor der fehlenden Zwischenrevision behält die bekannte Projekt-ID", async (t) => {
  const { a, root, id, save, replica } = await fixture(t);
  const b = await replica("B");
  await save(b, "Mitte");
  const mid = b.bases.get("project:" + id);
  await save(b, "Ende");
  const tip = b.bases.get("project:" + id);
  await fs.writeFile(join(root, "enkel.folio"), tip.raw);
  let w = await a.open();
  assert.equal(w.entries.find((e) => e.doc.id === id).doc.name, "Start");
  assert.match(w.issues.join(" "), /Zwischenrevision/);
  await fs.writeFile(join(root, "mitte.folio"), mid.raw);
  w = await a.open();
  assert.deepEqual(
    w.entries.map((e) => [e.doc.id, e.doc.name]),
    [[id, "Ende"]],
  );
});
test("Bestehende 0.2.0-Konfliktkopie bleibt beim Übergang adressierbar", async (t) => {
  const { a, id, entry, root } = await fixture(t);
  const old = (doc, parent) =>
    JSON.stringify({ ...doc, revision: { id: crypto.randomUUID(), parent } });
  const parent = a.bases.get("project:" + id).key;
  const pairs = [
    old({ ...entry.doc, name: "Alt A" }, parent),
    old({ ...entry.doc, name: "Alt B" }, parent),
  ].sort((a, b) => hash(a).localeCompare(hash(b)));
  await fs.writeFile(join(root, "altA.folio"), pairs[0]);
  await fs.writeFile(join(root, "altB.folio"), pairs[1]);
  // Use the physical format written by 0.2.0 on editing the projected copy.
  const projected = hash(id + " " + hash(pairs[1]));
  await fs.writeFile(
    join(root, "editierte-kopie.folio"),
    old({ ...entry.doc, id: projected, name: "Überarbeitet" }, hash(pairs[1])),
  );
  const w = await a.open();
  assert.equal(w.entries.length, 2);
  assert.equal(
    w.entries.find((e) => e.doc.id === projected).doc.name,
    "Überarbeitet",
  );
  assert.ok(w.entries.find((e) => e.doc.id === id));
});
test("Eine nachträglich verlorene gesunde Datei verhindert die Freigabe der archivierten Bibliothek", async (t) => {
  const { a, dir, entry } = await fixture(t);
  const other = blank("Zweites Fach");
  await a.save({
    changes: [
      { type: "project", id: other.id, value: { ...entry, doc: other } },
    ],
    active: other.id,
    live: null,
  });
  const backup = await a.copyTo(dir);
  const saved = new LibraryStore(backup, join(dir, "Kontrolle"));
  await saved.open();
  await fs.unlink(saved.bases.get("project:" + other.id).path);
  await assert.rejects(
    saved.copyTo(dir, { restore: true }),
    /Sicherung unvollständig/,
  );
});
test("Entfernte Datei bleibt nach Neustart lokal lesbar; Einlesen schreibt keine neue Projektdatei", async (t) => {
  const { a, root, local, id, save } = await fixture(t);
  const f = a.bases.get("project:" + id);
  await fs.unlink(f.path);
  const reopened = new LibraryStore(root, local);
  const w = await reopened.open();
  assert.equal(w.entries[0].doc.id, id);
  assert.match(w.issues.join(" "), /Lokale Projektsicherung/);
  assert.ok(!(await fs.readdir(root)).some((n) => n.endsWith(".folio")));
  await save(reopened, null);
  assert.equal((await new LibraryStore(root, local).open()).entries.length, 0);
});
test("Parallele Ordner, laufende Sitzung und zuletzt geöffnet folgen ihrer tatsächlichen Bearbeitungsfassung", async (t) => {
  const { a, root, dir, entry, id, save, replica } = await fixture(t);
  const fid = "ordner";
  const folder = (s, name) =>
    s.save({
      changes: [
        { type: "folder", id: fid, value: { id: fid, name, parent: "" } },
      ],
      active: id,
      live: null,
    });
  await folder(a, "Fach");
  const b = await replica("B");
  await folder(a, "Fach A");
  await folder(b, "Fach B");
  await save(a, "Vorbereitung A");
  const e = {
    ...entry,
    folder: fid,
    doc: { ...entry.doc, name: "Vorbereitung B" },
  };
  await b.save({
    changes: [{ type: "project", id, value: e }],
    active: id,
    recent: { [id]: 202 },
    live: null,
  });
  await b.save({
    changes: [],
    active: id,
    live: { doc: e.doc, index: 0, clocks: {} },
  });
  await fs.cp(b.root, root, { recursive: true });
  await fs.cp(root, b.root, { recursive: true });
  const wa = await a.open(),
    wb = await new LibraryStore(b.root, join(dir, "Profil-B")).open();
  for (const w of [wa, wb]) {
    const project = w.entries.find((x) =>
      x.doc.name.startsWith("Vorbereitung B"),
    );
    assert.equal(
      w.folders.find((f) => f.id === project.folder).name.split(" – ")[0],
      "Fach B",
    );
  }
  const bEntry = wb.entries.find((x) =>
    x.doc.name.startsWith("Vorbereitung B"),
  );
  assert.equal(wb.active, bEntry.doc.id);
  assert.equal(wb.live.doc.id, bEntry.doc.id);
  assert.equal(bEntry.touched, 202);
  assert.deepEqual(
    wa.references["project:" + bEntry.doc.id],
    wb.references["project:" + bEntry.doc.id],
  );
});
test("Katalog lädt nur das offene Projekt und bewahrt Medien bei wiederholten Metadatenänderungen", async (t) => {
  const { a, root, local, id, entry, dir } = await fixture(t);
  const doc = blank("Zweites");
  doc.slides.push({
    ...doc.slides[0],
    id: crypto.randomUUID(),
    notes: "Nur im vollständigen Projekt",
  });
  await a.save({
    changes: [{ type: "project", id: doc.id, value: { ...entry, doc } }],
    active: id,
    live: null,
  });
  const reader = new LibraryStore(root, local);
  reader.lazy = true;
  const w = await reader.open();
  const deferred = w.entries.find((e) => e.doc.id === doc.id);
  assert.equal(deferred.deferred.count, 2);
  assert.equal(deferred.doc.slides.length, 1);
  assert.equal(w.entries.find((e) => e.doc.id === id).deferred, undefined);
  for (const name of ["Erste Änderung", "Zweite Änderung"]) {
    await reader.save({
      changes: [
        {
          type: "project",
          id: doc.id,
          value: { ...deferred, doc: { ...deferred.doc, name } },
        },
      ],
      active: id,
      live: null,
    });
  }
  assert.equal(
    (await reader.project(doc.id, deferred.deferred.key)).doc.slides[1].notes,
    doc.slides[1].notes,
  );
  const backup = new LibraryStore(
    await reader.copyTo(dir),
    join(dir, "Prüfprofil"),
  );
  const restored = (await backup.open()).entries.find(
    (e) => e.doc.id === doc.id,
  );
  assert.equal(restored.doc.name, "Zweite Änderung");
  assert.deepEqual(restored.doc.slides, doc.slides);
  const warm = new LibraryStore(root, local);
  warm.lazy = true;
  const verify = warm.verify;
  warm.verify = (kind, value) => {
    assert.notEqual(kind, "cover");
    return verify(kind, value);
  };
  assert.equal((await warm.open()).entries.length, 2);
});
