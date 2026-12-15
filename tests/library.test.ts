import fs from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rename,
  cp,
  readdir,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { atomic } from "../desktop/library.cjs";
import { LibraryStore, attachLibrary } from "./library-adapter";
import { blank } from "../src/model";
const entry = (name: string) => ({
  doc: blank(name),
  folder: "",
  favorite: false,
  touched: 10,
});
const change = (v: ReturnType<typeof entry>) => ({
  type: "project",
  id: v.doc.id,
  value: v,
});
async function fixture(t: any) {
  const dir = await mkdtemp(join(tmpdir(), "folio-library-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = join(dir, "Material"),
    local = join(dir, "Profil"),
    lib = new LibraryStore(root, local);
  await lib.open();
  const v = entry("Ökosystem See");
  const save = (value = v, store = lib) =>
    store.save({ changes: [change(value)], active: value.doc.id, live: null });
  return { dir, root, local, lib, v, save };
}
test("Zwei getrennte Replikate behalten parallele Änderungen, auch bei verzögerter Dateilieferung", async (t) => {
  const { dir, root, lib, v, save } = await fixture(t);
  await save();
  const second = join(dir, "Replikat");
  await cp(root, second, { recursive: true });
  const other = new LibraryStore(second, join(dir, "Profil B"));
  await other.open();
  const a = structuredClone(v),
    b = structuredClone(v);
  a.doc.name = "Stand A";
  b.doc.name = "Stand B";
  await Promise.all([save(a), save(b, other)]);
  await cp(second, root, { recursive: true });
  assert.equal(await lib.changed(), true);
  const w = await lib.open();
  assert.equal(w.entries.length, 2);
  assert.equal(new Set(w.entries.map((e: any) => e.doc.id)).size, 2);
  assert.match(w.issues.join(" "), /konflikt/i);
  assert.deepEqual(
    w.entries.map((e: any) => e.doc.name.split(" – ")[0]).sort(),
    ["Stand A", "Stand B"],
  );
  assert.deepEqual((await lib.open()).entries, w.entries);
});
test("Verschobene, fremde, defekte, halbfertige und nicht heruntergeladene Dateien", async (t) => {
  const { root, lib, v, save } = await fixture(t);
  await save();
  const name = (await readdir(root)).find((f) => f.endsWith(".folio"))!;
  await mkdir(join(root, "Unterordner"));
  await rename(join(root, name), join(root, "Unterordner", "Kurs.folio"));
  await writeFile(join(root, ".folio-unfertig.tmp"), "{");
  await writeFile(join(root, ".Kurs.folio.icloud"), "");
  await writeFile(join(root, "defekt.folio"), "{");
  const neu = entry("Neu");
  await atomic(root, "extern.folio", JSON.stringify(neu.doc));
  assert.equal(await lib.changed(), true);
  const w = await lib.open();
  assert.equal(w.entries.length, 2);
  assert.equal(w.issues.length, 2);
  assert.ok(w.entries.some((e: any) => e.doc.id === v.doc.id));
});
test("Rollierende lokale Sicherungen, Wiederherstellung und unabhängige Gesamtkopie", async (t) => {
  const { dir, root, lib, v, save } = await fixture(t);
  for (let n = 0; n < 16; n++) {
    v.doc.name = "Stand " + n;
    await save();
  }
  const versions = await lib.versions(v.doc.id);
  assert.equal(versions.length, 12);
  assert.ok(
    (await lib.recover(v.doc.id, versions[4].key)).name.startsWith("Stand "),
  );
  const dst = await lib.copyTo(dir);
  const x = await new LibraryStore(dst, join(dir, "anderes Profil")).open();
  assert.equal(x.entries[0].doc.name, "Stand 15");
  assert.equal(x.live, null);
  await assert.rejects(lib.copyTo(root));
  await writeFile(join(root, ".missing.folio.icloud"), "");
  await assert.rejects(lib.copyTo(dir));
});
test("Sitzungsdaten bleiben lokal und externe Änderungen beim Übernehmen erhalten", async (t) => {
  const { dir, root, lib, v, save } = await fixture(t);
  await save();
  const live = { doc: { ...v.doc, name: "Unterricht" }, index: 0, clocks: {} };
  await lib.save({ changes: [], active: v.doc.id, live });
  const remote = new LibraryStore(root, join(dir, "anderer Mac"));
  const r = await remote.open();
  assert.equal(r.live, null);
  r.entries[0].doc.name = "Vorbereitung B";
  await save(r.entries[0], remote);
  const resumed = await lib.open();
  assert.equal(resumed.live.doc.name, "Unterricht");
  await save({ ...v, doc: live.doc });
  const result = await lib.open();
  assert.equal(result.live, null);
  assert.equal(result.entries.length, 2);
});
test("Unterbrochene Veröffentlichung und Schreibfehler lassen den letzten lesbaren Stand offen", async (t) => {
  const { root, lib, v, save } = await fixture(t);
  await save();
  const name = (await readdir(root)).find((f) => f.endsWith(".folio"))!;
  const old = await readFile(join(root, name), "utf8");
  await writeFile(join(root, ".folio-schreibvorgang.tmp"), old.slice(0, 30));
  const w = await lib.open();
  assert.equal(w.entries[0].doc.name, v.doc.name);
  await rename(root, root + "-nicht-verfügbar");
  await assert.rejects(save());
  assert.equal(
    await readFile(join(root + "-nicht-verfügbar", name), "utf8"),
    old,
  );
});
test("Verifizierte Migration von 1 und 180 Projekten, Ordnern und Favoriten, Neustart nach Unterbrechung", async (t) => {
  for (const size of [1, 180]) {
    const { dir, root, local } = await fixture(t);
    const handlers = new Map();
    const app = { getPath: (k: string) => (k === "userData" ? local : root) };
    attachLibrary({
      app,
      dialog: {},
      handle: (key: string, fn: Function) => handlers.set(key, fn),
      window: () => null,
    });
    const call = (cmd: string, ...args: any[]) =>
      handlers.get("library-" + cmd)(...args);
    const first = await call("open");
    const entries = Array.from({ length: size }, (_, i) => ({
      ...entry("Präsentation " + i),
      folder: "kurs",
      favorite: i % 2 === 0,
    }));
    const w = {
      version: 1,
      folders: [{ id: "kurs", name: "Kurs", parent: "" }],
      entries,
      active: entries[0].doc.id,
      live: null,
    };
    const legacy = { ...w, entries: [...entries, { doc: { version: 99 } }] };
    await call("legacy", legacy);
    await mkdir(join(first.path, ".migration-abgebrochen"));
    await writeFile(
      join(first.path, ".migration-abgebrochen", "fragment.folio"),
      "{",
    );
    const result = await call("init", w);
    assert.equal(result.entries.length, size);
    assert.equal(result.folders[0].name, "Kurs");
    assert.equal(
      result.entries.filter((e: any) => e.favorite).length,
      Math.ceil(size / 2),
    );
    const backup = (await readdir(join(local, "Migration")))[0];
    assert.deepEqual(
      JSON.parse(await readFile(join(local, "Migration", backup), "utf8")),
      legacy,
    );
    assert.equal((await call("open")).first, false);
    assert.equal((await call("open")).workspace.entries.length, size);
    assert.ok(dir);
  }
});
test("Volles Sicherungslaufwerk lässt Original intakt, erneutes Speichern gelingt", async (t) => {
  const { lib, v, save } = await fixture(t);
  await save();
  const original = v.doc.name;
  const snapshot = lib.snapshot.bind(lib);
  let full = true;
  lib.snapshot = async (...args: any[]) => {
    if (full) throw Object.assign(Error("Laufwerk voll"), { code: "ENOSPC" });
    return snapshot(...args);
  };
  const edited = { ...v, doc: { ...v.doc, name: "Nachgeholt" } };
  await assert.rejects(save(edited), { code: "ENOSPC" });
  assert.equal((await lib.open()).entries[0].doc.name, original);
  full = false;
  await save(edited);
  assert.equal((await lib.open()).entries[0].doc.name, "Nachgeholt");
});
test("Beschädigte lokale Sitzungsdatei blockiert die Projektbibliothek nicht", async (t) => {
  const { lib, v, save } = await fixture(t);
  await save();
  await writeFile(lib.sessionPath(), "null");
  const w = await lib.open();
  assert.equal(w.entries[0].doc.id, v.doc.id);
  assert.equal(w.live, null);
  assert.match(w.issues.join(" "), /Sitzung/);
});

test("Defekte lokale Livekopie fordert vor der Navigation das vollständige Dokument erneut an", async t => {
  const {root,local,lib,v,save}=await fixture(t);
  await save();
  const live={doc:{...v.doc,name:"Tafelbild"},index:0,step:1,clocks:{}};
  const full={changes:[],active:v.doc.id,live};
  await lib.save(full);
  const path=lib.liveDocPath(lib.liveDocKey);
  const session=await readFile(lib.sessionPath());
  for(const damage of [()=>writeFile(path,"{"),()=>rm(path)]){
    await damage();
    const result=await lib.save({...full,live:{index:0,step:2,clocks:{}},reuseLiveDoc:true});
    assert.deepEqual(result,{needLiveDoc:true});
    assert.deepEqual(await readFile(lib.sessionPath()),session);
    await lib.save(full);
    const restored=await new LibraryStore(root,local).open();
    assert.deepEqual(restored.live.doc,live.doc);
  }
});
test("Ein fehlgeschlagener Sitzungsabschluss bewahrt den letzten bestätigten Stand",async t=>{
  const {root,local,lib,v,save}=await fixture(t);
  await save();
  const live={doc:{...v.doc,name:"Unterricht"},index:0,clocks:{}};
  await lib.save({changes:[],active:v.doc.id,live});
  const base=lib.liveBase;
  const normal=lib.sessionPath.bind(lib);
  await mkdir(join(local,"Sitzungen","Blockiert"));
  lib.sessionPath=()=>join(local,"Sitzungen","Blockiert");
  await assert.rejects(lib.save({changes:[],active:v.doc.id,live:null}));
  lib.sessionPath=normal;
  assert.deepEqual(lib.liveBase,base);
  assert.deepEqual((await new LibraryStore(root,local).open()).live.doc,live.doc);
});

test("Hintergrundprüfung spart nur unveränderte Belege und erkennt Austausch, Beschädigung und Entfernung", async (t) => {
  const { lib, root, save, v } = await fixture(t);
  await save();
  const next = structuredClone(v);
  next.doc.name = "Neu";
  await save(next);
  const receipts = join(root, "Revisionen");
  const path = join(receipts, (await readdir(receipts))[0]);
  const raw = await readFile(path, "utf8");
  const read = t.mock.method(fs, "readFile");
  const count = () =>
    read.mock.calls.filter((c: { arguments: unknown[] }) => c.arguments[0] === path).length;
  assert.equal(await lib.changed(), false);
  assert.equal(count(), 0);
  await lib.open();
  assert.ok(count() > 0, "Beim Öffnen erneut von der Platte lesen");
  read.mock.resetCalls();
  const replacement = join(root, "Austausch.tmp");
  await writeFile(replacement, "!" + raw.slice(1));
  await rename(replacement, path);
  assert.equal(await lib.changed(), true);
  assert.ok(count() > 0);
  const broken = await lib.open();
  assert.ok(broken.issues.length);
  assert.ok(broken.entries.some((e: any) => e.doc.name === "Neu"));
  await writeFile(path, raw);
  assert.equal(await lib.changed(), true);
  await lib.open();
  await rm(path);
  assert.equal(await lib.changed(), true);
});
