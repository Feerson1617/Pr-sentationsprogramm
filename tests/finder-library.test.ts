import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { attachLibrary, LibraryStore } from "./library-adapter";
import { blank } from "../src/model";
import { visibleResult } from "../src/results";
import { command } from "../desktop/collection.cjs";
import { hash } from "../desktop/library.cjs";

const project = (name: string, folder = "") => ({
  doc: blank(name),
  favorite: true,
  folder,
  touched: 123456,
});
const change = (value: ReturnType<typeof project>) => ({
  type: "project",
  id: value.doc.id,
  value,
});
const folder = (id: string, name: string, parent = "") => ({
  type: "folder",
  id,
  value: { id, name, parent },
});
const payload = (...changes: any[]) => ({
  changes,
  active: changes.find((c) => c.type === "project")?.id ?? "",
  live: null,
});
async function fixture(t: any) {
  const home = await fs.realpath(
    await fs.mkdtemp(join(tmpdir(), "folio-ort-")),
  );
  t.after(() => fs.rm(home, { recursive: true, force: true }));
  const root = join(home, "Bisher"),
    local = join(home, "Profil"),
    target = join(home, "Neu");
  await Promise.all([root, local, target].map((p) => fs.mkdir(p)));
  const config = join(local, "material.json");
  await fs.writeFile(config, JSON.stringify({ root }));
  let dest = target;
  const calls = new Map();
  function launch() {
    const { current } = attachLibrary({
      app: { getPath: (k: string) => (k === "userData" ? local : home) },
      dialog: {
        showOpenDialog: async () => ({ canceled: !dest, filePaths: [dest] }),
      },
      handle: (key: string, fn: Function) => calls.set(key, fn),
      window: () => ({}),
    });
    return current;
  }
  const current = launch();
  const call = (name: string, ...args: any[]) =>
    calls.get("library-" + name)(...args);
  await call("open", true);
  const create = async () => {
    await call("manage", "create");
    return current();
  };
  return {
    root,
    local,
    config,
    target,
    home,
    call,
    launch,
    current,
    create,
    select: (path: string) => {
      dest = path;
    },
  };
}
test("Finder-Bibliothek – verschachtelte Ordner, Autosicherung, Umbenennen, Verschieben, Neustart und Löschen", async (t) => {
  const { call, create, target, launch } = await fixture(t);
  await create();
  const entry = project("Sinne", "klasse");
  await call(
    "save",
    payload(
      folder("bio", "Biologie"),
      folder("klasse", "Klasse 8", "bio"),
      change(entry),
    ),
  );
  const file = join(target, "Biologie", "Klasse 8", "Sinne.folio");
  assert.equal(JSON.parse(await fs.readFile(file, "utf8")).id, entry.doc.id);
  await call(
    "save",
    payload(folder("bio", "Natur"), folder("klasse", "Klasse 9")),
  );
  await assert.rejects(fs.access(file));
  entry.doc.name = "Sehen";
  await call("save", payload(change(entry)));
  let next = join(target, "Klasse 9", "Sehen.folio");
  await fs.access(next);
  entry.folder = "bio";
  await call("save", payload(change(entry)));
  await assert.rejects(fs.access(next));
  next = join(target, "Natur", "Sehen.folio");
  for (let i = 0; i < 5; i++) {
    entry.doc.slides[0].name = "Stufe " + i;
    await call("save", payload(change(entry)));
  }
  assert.deepEqual(
    (await fs.readdir(join(target, "Natur"))).filter((s) => !s.startsWith(".")),
    ["Sehen.folio"],
  );
  launch();
  const { workspace, path } = await call("open", true);
  assert.equal(await fs.realpath(path), await fs.realpath(target));
  assert.equal(workspace.entries[0].doc.slides[0].name, "Stufe 4");
  assert.equal(workspace.entries[0].folder, "bio");
  assert.equal(workspace.entries[0].favorite, true);
  assert.ok((await call("versions", entry.doc.id)).length >= 5);
  await call(
    "save",
    payload({ type: "project", id: entry.doc.id, value: null }),
  );
  await assert.rejects(fs.access(next));
  assert.equal((await call("open")).workspace.entries.length, 0);
});
test("Finder-Bibliothek – externe Ordner und Dateiänderungen, getrennte Kopien und echte Dateinamen", async (t) => {
  const { call, create, target } = await fixture(t);
  await create();
  const entry = project("Küste");
  await call("save", payload(change(entry)));
  const ext = join(target, "Neue Mappe");
  await fs.mkdir(ext);
  await fs.rename(join(target, "Küste.folio"), join(ext, "Insel.folio"));
  assert.ok(await call("changed"));
  const { workspace } = await call("open", true);
  assert.equal(workspace.entries[0].doc.name, "Insel");
  assert.equal(workspace.folders[0].id, workspace.entries[0].folder);
  await fs.copyFile(join(ext, "Insel.folio"), join(ext, "Kopie.folio"));
  const again = await call("open");
  assert.equal(
    new Set(again.workspace.entries.map((e: any) => e.doc.id)).size,
    2,
  );
  assert.deepEqual(again.workspace.entries.map((e: any) => e.doc.name).sort(), [
    "Insel",
    "Kopie",
  ]);
});
test("Finder-Bibliothek – fremder Stand, gelöschte Datei und Namenskonflikt bleiben geschützt", async (t) => {
  const { call, create, target, local } = await fixture(t);
  await create();
  const entry = project("Stunde"),
    file = join(target, "Stunde.folio");
  await call("save", payload(change(entry)));
  const other = JSON.stringify({ ...blank("Stunde"), id: entry.doc.id });
  await fs.writeFile(file, other);
  entry.doc.slides[0].name = "Mein Stand";
  await assert.rejects(
    call("save", payload(change(entry))),
    /geändert|Konflikt/,
  );
  assert.equal(await fs.readFile(file, "utf8"), other);
  assert.ok((await fs.readdir(join(local, "Notfall"))).length);
  await fs.unlink(file);
  await assert.rejects(call("save", payload(change(entry))));
  await assert.rejects(fs.access(file));
});
test("Finder-Bibliothek – keine Überschreibung bei gleicher Bezeichnung oder manipuliertem Dateinamen", async (t) => {
  const { call, create, target, home } = await fixture(t);
  await create();
  const a = project("Start"),
    b = project("Start");
  await call("save", payload(change(a), change(b)));
  const names = (await fs.readdir(target)).filter((n) => n.endsWith(".folio"));
  assert.equal(names.length, 2);
  assert.equal(
    JSON.parse(await fs.readFile(join(target, "Start.folio"), "utf8")).id,
    a.doc.id,
  );
  await call("save", payload(change(project("../Ablage"))));
  await assert.rejects(fs.access(join(home, "Ablage.folio")));
});
test("Finder-Bibliothek – nicht geladene und defekte Dateien, Offline-Bearbeitung, fehlendes Laufwerk", async (t) => {
  const { call, create, target, home } = await fixture(t);
  await create();
  await fs.writeFile(join(target, ".Ferne.folio.icloud"), "");
  await fs.writeFile(join(target, "Defekt.folio"), '{"id":');
  const ready = project("Lokal");
  await call("save", payload(change(ready)));
  const { workspace } = await call("open");
  assert.equal(workspace.entries.length, 1);
  assert.ok(workspace.issues.length >= 2);
  const away = join(home, "Ausgeworfen");
  await fs.rename(target, away);
  await assert.rejects(call("save", payload(change(ready))));
  await assert.rejects(fs.access(target));
  await fs.mkdir(target);
  await assert.rejects(call("save", payload(change(ready))));
  assert.deepEqual(await fs.readdir(target), []);
});
test("Übernahme – alter Bestand, Vorlagen, Zwischenstände, Favoriten, Farben, lokale Historie und Rückkehr", async (t) => {
  const { root, local, call, select, target } = await fixture(t);
  const a = project("Küste", "bio"),
    b = project("Runde");
  b.doc.template = { category: "Methoden", method: "full" };
  const s = a.doc.slides[0];
  s.states = [visibleResult(a.doc, s)];
  await call("save", payload(folder("bio", "Biologie"), change(a), change(b)));
  await command(root, "color", { color: "#993366" });
  const before = await new LibraryStore(root, local).scan();
  const original = before.inventory;
  await call("manage", "transfer");
  const moved = await call("open");
  assert.equal(moved.workspace.entries.length, 2);
  assert.deepEqual(
    moved.workspace.entries.find((e: any) => e.doc.id === a.doc.id).doc
      .slides[0].states,
    before.entries.find((e: any) => e.doc.id === a.doc.id)!.doc.slides[0]
      .states,
  );
  assert.equal(
    moved.workspace.entries.find((e: any) => e.doc.id === b.doc.id).doc.template
      .method,
    "full",
  );
  assert.deepEqual((await command(target, "list")).colors, ["#993366"]);
  assert.deepEqual(
    (await new LibraryStore(root, local).scan()).inventory,
    original,
  );
  assert.ok(
    (await call("versions", a.doc.id)).some(
      (v: any) => v.key === before.bases.get("project:" + a.doc.id).key,
    ),
  );
  select(root);
  await call("manage", "open");
  assert.equal((await call("open")).workspace.entries.length, 2);
});
test("Übernahme – Abbruch, unvollständiges Original und verschachteltes Ziel wechseln den aktiven Pfad nicht", async (t) => {
  const { root, config, call, select, target } = await fixture(t);
  const initial = hash(await fs.readFile(config));
  select("");
  assert.equal(await call("manage", "transfer"), null);
  select(root);
  await assert.rejects(call("manage", "transfer"));
  await fs.writeFile(join(root, ".Fehlt.folio.icloud"), "");
  select(target);
  await assert.rejects(call("manage", "transfer"));
  assert.equal(hash(await fs.readFile(config)), initial);
});
test("Transport und Notfallkopie – eingebettete Anwendung allein im Zwischenstand überlebt Laufwerksausfall", async (t) => {
  const { call, create, target, home, select } = await fixture(t);
  const { item } = await import("../src/model");
  const resources = await import("../desktop/app-resources.cjs");
  await create();
  const entry = project("Versuch");
  const source = join(home, "Experiment.html");
  await fs.writeFile(source, "<title>Experiment</title><p>Versuch</p>");
  const app = await resources.importBuild(join(target, ".folio-apps"), source);
  const s = entry.doc.slides[0];
  s.items = [
    item("app", {
      app: {
        id: "modell",
        rev: app.rev,
        entry: "Experiment.html",
        name: "Modell",
      },
    }),
  ];
  s.states = [visibleResult(entry.doc, s)];
  s.items = [];
  entry.doc.version = 4;
  await call("save", payload(change(entry)));
  const exported = join(home, "Unterwegs.folio");
  await fs.copyFile(join(target, "Versuch.folio"), exported);
  const independent = join(home, "Fremdes Profil");
  const result = await resources.importPortable(
    independent,
    exported,
    async () => {},
  );
  assert.equal(result.slides[0].states[0].items[0].app.rev, app.rev);
  await fs.rename(target, join(home, "Getrennt"));
  entry.doc.name = "Weitergearbeitet";
  await assert.rejects(call("save", payload(change(entry))));
  select(home);
  const localCopy = await call("emergency");
  const again = await resources.importPortable(
    join(home, "Anderes Gerät"),
    localCopy,
    async () => {},
  );
  assert.equal(again.name, entry.doc.name);
  assert.equal(again.slides[0].states[0].items[0].app.rev, app.rev);
});
test("Sicherung und Wiederherstellung erhalten echte Ordner und leere Unterordner", async (t) => {
  const { call, create, home, current } = await fixture(t);
  await create();
  await call(
    "save",
    payload(
      folder("a", "A"),
      folder("b", "B", "a"),
      change(project("Blatt", "a")),
    ),
  );
  const backup = await current().copyTo(home);
  const restore = await new LibraryStore(backup, join(home, "Profil")).copyTo(
    home,
    { restore: true },
  );
  await fs.access(join(restore, "A", "B"));
  await fs.access(join(restore, "A", "Blatt.folio"));
});
test("Schreibfehler vor dem Austausch lässt die letzte lesbare Datei unangetastet", async (t) => {
  const { call, create, target, local } = await fixture(t);
  await create();
  const entry = project("Ausgang");
  await call("save", payload(change(entry)));
  const file = join(target, "Ausgang.folio");
  const original = await fs.readFile(file);
  const write = fs.writeFile;
  const mock = t.mock.method(
    fs,
    "writeFile",
    async (path: any, ...args: any[]) => {
      if (String(path).startsWith(target) && String(path).endsWith(".tmp"))
        throw Object.assign(Error("Test"), { code: "ENOSPC" });
      return (write as any)(path, ...args);
    },
  );
  entry.doc.slides[0].name = "Nächster Versuch";
  await assert.rejects(call("save", payload(change(entry))), /Notfallkopie/);
  mock.mock.restore();
  assert.deepEqual(await fs.readFile(file), original);
  assert.ok((await fs.readdir(join(local, "Notfall"))).length);
  await call("save", payload(change(entry)));
  assert.equal(
    JSON.parse(await fs.readFile(file, "utf8")).slides[0].name,
    "Nächster Versuch",
  );
});
test("Eine vor der Bearbeitung ausgetauschte Ordnerverknüpfung schreibt niemals außerhalb der Bibliothek", async (t) => {
  const { call, create, target, home } = await fixture(t);
  await create();
  await call("save", payload(folder("a", "A")));
  const external = join(home, "extern");
  await fs.rename(join(target, "A"), external);
  await fs.symlink(external, join(target, "A"));
  await assert.rejects(call("save", payload(change(project("Test", "a")))));
  await assert.rejects(fs.access(join(external, "Test.folio")));
});
