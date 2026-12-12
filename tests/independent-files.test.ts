import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { join, basename } from "node:path";
import { tmpdir } from "node:os";
import { performance } from "node:perf_hooks";
import { atomic, hash, encode } from "../desktop/library.cjs";
import { LibraryStore, attachLibrary } from "./library-adapter";
import { blank, item } from "../src/model";
import { readDoc } from "../src/validation";
const entry = (name = "Versuch") => ({
  doc: blank(name),
  folder: "",
  favorite: false,
  touched: 10,
});
const delta = (e, live = null) => ({
  changes: [{ type: "project", id: e.doc.id, value: e }],
  active: e.doc.id,
  live,
});
const replaceName = (e, name) => ({
  ...structuredClone(e),
  doc: { ...structuredClone(e.doc), name },
});
async function fixture(t) {
  const dir = await fs.mkdtemp(join(tmpdir(), "folio-independent-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const root = join(dir, "root"),
    local = join(dir, "local");
  const store = new LibraryStore(root, local);
  await store.open();
  return { dir, root, local, store };
}
async function populated(t) {
  const f = await fixture(t);
  const e = entry("Original");
  await f.store.save(delta(e));
  return { ...f, e };
}
async function copyReplica(f, name) {
  const root = join(f.dir, name);
  await fs.cp(f.root, root, { recursive: true });
  const s = new LibraryStore(root, join(f.dir, "profile-" + name));
  await s.open();
  return { root, s };
}
function nativeAPI(dir, root, choices = []) {
  const handlers = new Map();
  attachLibrary({
    app: { getPath: (k) => (k === "userData" ? dir : root) },
    dialog: {
      showOpenDialog: async () =>
        choices.length
          ? { canceled: false, filePaths: [choices.shift()] }
          : { canceled: true },
    },
    handle: (key, fn) => handlers.set(key, fn),
    window: () => null,
  });
  return (cmd, ...args) => handlers.get("library-" + cmd)(...args);
}
test("Native: actual file, close/reopen, stable document/slide/object IDs, metadata and embedded media", async (t) => {
  const f = await fixture(t);
  const e = entry("Ökologie – Klasse 8");
  e.doc.slides[0].items.push(item("shape"));
  e.favorite = true;
  e.touched = 123;
  e.folder = "geo";
  e.doc.media.foo =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z1SgAAAAASUVORK5CYII=";
  await f.store.save({
    changes: [
      {
        type: "folder",
        id: "geo",
        value: { id: "geo", name: "Fach", parent: "" },
      },
      ...delta(e).changes,
    ],
    active: e.doc.id,
    live: null,
  });
  const w = await new LibraryStore(f.root, f.local).open();
  assert.deepEqual(w.entries, [e]);
  assert.equal(w.folders[0].name, "Fach");
  assert.equal(w.active, e.doc.id);
  assert.ok((await fs.readdir(f.root)).some((x) => x.endsWith(".folio")));
});
test("Native: parallel offline edits on physically separate replicas, after delivery both states survive", async (t) => {
  const f = await populated(t);
  const b = await copyReplica(f, "second");
  await Promise.all([
    f.store.save(delta(replaceName(f.e, "Mac A"))),
    b.s.save(delta(replaceName(f.e, "Mac B"))),
  ]);
  await fs.cp(b.root, f.root, { recursive: true });
  assert.equal(await f.store.changed(), true);
  const w = await f.store.open();
  assert.equal(w.entries.length, 2);
  assert.deepEqual(w.entries.map((e) => e.doc.name.split(" – ")[0]).sort(), [
    "Mac A",
    "Mac B",
  ]);
  assert.ok(w.issues.some((x) => x.includes("Bearbeitungskonflikt")));
  assert.equal(new Set(w.entries.map((e) => e.doc.id)).size, 2);
});
test("Native: local live session and timers not visible on the second profile; resumed live edit keeps remote preparation", async (t) => {
  const f = await populated(t);
  const live = {
    doc: replaceName(f.e, "Unterricht A").doc,
    index: 0,
    clocks: {},
  };
  await f.store.save({ changes: [], active: f.e.doc.id, live });
  const other = new LibraryStore(f.root, join(f.dir, "other"));
  assert.equal((await other.open()).live, null);
  await other.save(delta(replaceName(f.e, "Vorbereitung B")));
  const reopened = new LibraryStore(f.root, f.local);
  assert.equal((await reopened.open()).live.doc.name, "Unterricht A");
  await reopened.save(delta({ ...f.e, doc: live.doc }));
  const w = await reopened.open();
  assert.equal(w.live, null);
  assert.equal(w.entries.length, 2);
  assert.deepEqual(w.entries.map((e) => e.doc.name.split(" – ")[0]).sort(), [
    "Unterricht A",
    "Vorbereitung B",
  ]);
});
test("Native: 20 saves; recovery history capped, copy outside library and reread", async (t) => {
  const f = await populated(t);
  for (let n = 1; n <= 20; n++)
    await f.store.save(delta(replaceName(f.e, "Stand " + n)));
  const versions = await f.store.versions(f.e.doc.id);
  assert.equal(versions.length, 12);
  assert.equal(
    (await f.store.recover(f.e.doc.id, versions[0].key)).name,
    "Stand 20",
  );
  const path = await f.store.copyTo(f.dir);
  assert.equal(
    (await new LibraryStore(path, join(f.dir, "restored")).open()).entries[0]
      .doc.name,
    "Stand 20",
  );
  await assert.rejects(f.store.copyTo(f.root));
});
test("Native: missing volume rejects write, previous bytes remain unmodified", async (t) => {
  const f = await populated(t);
  const name = (await fs.readdir(f.root)).find((x) => x.endsWith(".folio"));
  const old = await fs.readFile(join(f.root, name), "utf8");
  await fs.rename(f.root, f.root + "-offline");
  await assert.rejects(
    f.store.save(delta(replaceName(f.e, "Nicht gespeichert"))),
  );
  assert.equal(await fs.readFile(join(f.root + "-offline", name), "utf8"), old);
});
test("Native: external move, broken JSON, incomplete temp and placeholder detection", async (t) => {
  const f = await populated(t);
  const name = (await fs.readdir(f.root)).find((x) => x.endsWith(".folio"));
  await fs.mkdir(join(f.root, "Unterricht"));
  await fs.rename(join(f.root, name), join(f.root, "Unterricht", name));
  await fs.writeFile(join(f.root, ".partial.tmp"), "{");
  await fs.writeFile(join(f.root, "broken.folio"), "{");
  await fs.writeFile(join(f.root, ".remote.folio.icloud"), "");
  assert.equal(await f.store.changed(), true);
  const w = await f.store.open();
  assert.equal(w.entries.length, 1);
  assert.equal(w.issues.length, 2);
  assert.ok(w.issues.some((x) => x.includes("nicht heruntergeladen")));
  await assert.rejects(f.store.copyTo(f.dir));
});
test("Native: simulated ENOSPC in backup preserves last readable revision", async (t) => {
  const f = await populated(t);
  const snapshot = f.store.snapshot.bind(f.store);
  f.store.snapshot = async () => {
    throw Object.assign(Error("disk full"), { code: "ENOSPC" });
  };
  await assert.rejects(f.store.save(delta(replaceName(f.e, "Neu"))), {
    code: "ENOSPC",
  });
  assert.equal((await f.store.open()).entries[0].doc.name, "Original");
  f.store.snapshot = snapshot;
  await f.store.save(delta(replaceName(f.e, "Neu")));
  assert.equal((await f.store.open()).entries[0].doc.name, "Neu");
});
test("Native: deletion is durable, older delivered file does not resurrect, local recovery remains", async (t) => {
  const f = await populated(t);
  const base = f.store.bases.get("project:" + f.e.doc.id);
  await f.store.save({
    changes: [{ type: "project", id: f.e.doc.id, value: null }],
    active: "",
    live: null,
  });
  await fs.writeFile(join(f.root, "late-old.folio"), base.raw);
  assert.equal((await f.store.open()).entries.length, 0);
  const versions = await f.store.versions(f.e.doc.id);
  assert.ok(versions.length);
  assert.equal(
    (await f.store.recover(f.e.doc.id, versions[0].key)).name,
    "Original",
  );
});
test("Native: migration of 200 independently created projects, exact raw backup, folder/favorite and interrupted staging", async (t) => {
  const f = await fixture(t);
  const api = nativeAPI(f.local, f.root);
  const a = await api("open");
  assert.equal(a.first, true);
  const docs = Array.from({ length: 200 }, (_, i) => ({
    ...entry("Fach " + i),
    folder: "kurs",
    favorite: i % 2 === 0,
  }));
  const w = {
    version: 1,
    entries: docs,
    folders: [{ id: "kurs", name: "Kurs", parent: "" }],
    active: docs[0].doc.id,
    live: null,
  };
  const raw = { current: w, backup: { ...w, entries: [docs[0]] } };
  await api("legacy", raw);
  await fs.mkdir(join(a.path, ".migration-abgebrochen"));
  await fs.writeFile(
    join(a.path, ".migration-abgebrochen", "fragment.folio"),
    "{",
  );
  const start = performance.now();
  const result = await api("init", w);
  console.log(
    "METRIC migration 200 documents:",
    (performance.now() - start).toFixed(0),
    "ms in Linux sandbox",
  );
  assert.equal(result.entries.length, 200);
  assert.equal(result.entries.filter((e) => e.favorite).length, 100);
  assert.equal(result.folders[0].name, "Kurs");
  const rawPath = join(
    f.local,
    "Migration",
    (await fs.readdir(join(f.local, "Migration")))[0],
  );
  assert.deepEqual(JSON.parse(await fs.readFile(rawPath, "utf8")), raw);
  const b = await api("open");
  assert.equal(b.first, false);
  assert.equal(b.workspace.entries.length, 200);
});
test("Native: full backup restored to new folder with original preserved, token checked", async (t) => {
  const f = await fixture(t);
  const choices = [];
  const api = nativeAPI(f.local, f.root, choices);
  await api("open");
  const e = entry("Unterricht");
  await api("init", {
    version: 1,
    entries: [e],
    folders: [],
    active: e.doc.id,
    live: null,
  });
  choices.push(f.dir);
  const b = await api("manage", "backup");
  const target = join(f.dir, "restore-dir");
  await fs.mkdir(target);
  choices.push(b, target);
  const r = await api("manage", "restore");
  assert.equal(r.workspace.entries[0].doc.name, "Unterricht");
  await assert.rejects(api("restored", "invalid-token"));
  await api("restored", r.token);
  assert.equal((await api("open")).workspace.entries[0].doc.id, e.doc.id);
  assert.ok(await fs.stat(b));
});
test("Native: configured library unavailable at startup must not be silently recreated", async (t) => {
  const f = await fixture(t);
  const api = nativeAPI(f.local, f.root);
  const a = await api("open");
  const e = entry();
  await api("init", {
    version: 1,
    entries: [e],
    folders: [],
    active: e.doc.id,
    live: null,
  });
  await fs.rename(a.path, a.path + "-offline");
  await assert.rejects(api("open"));
  await assert.rejects(fs.stat(a.path));
});
// Regression expectations: a failed assertion below documents a reproduced defect.
test("DEFECT-01: receipt arriving before successor should keep previous project available or flag pending sync", async (t) => {
  const f = await populated(t);
  const b = await copyReplica(f, "second");
  await b.s.save(delta(replaceName(f.e, "Neue Fassung")));
  await fs.cp(join(b.root, "Revisionen"), join(f.root, "Revisionen"), {
    recursive: true,
  });
  const w = await f.store.open();
  console.log(
    "OBS receipt-only:",
    w.entries.length,
    "projects; issues:",
    JSON.stringify(w.issues),
  );
  assert.ok(
    w.entries.length === 1 || w.issues.length > 0,
    "Only receipt arrived: existing locally readable project disappears with no issue",
  );
});
test("DEFECT-02: malformed successor must not suppress a valid predecessor", async (t) => {
  const f = await populated(t);
  const base = f.store.bases.get("project:" + f.e.doc.id);
  await fs.writeFile(
    join(f.root, "malformed.folio"),
    JSON.stringify({
      version: 2,
      id: f.e.doc.id,
      revision: { parent: base.key },
    }),
  );
  const w = await f.store.open();
  const valid = w.entries.filter((e) => {
    try {
      readDoc(e.doc);
      return true;
    } catch {
      return false;
    }
  });
  console.log(
    "OBS malformed successor:",
    valid.length,
    "valid of",
    w.entries.length,
    "entries; issues:",
    JSON.stringify(w.issues),
  );
  assert.equal(
    valid.length,
    1,
    "Incomplete successor retired intact predecessor before validation",
  );
});
test("DEFECT-03: backup with invalid but parseable project should not report verified success", async (t) => {
  const f = await populated(t);
  await fs.writeFile(
    join(f.root, "bad.folio"),
    JSON.stringify({ version: 2, id: "invalid-project" }),
  );
  const w = await f.store.open();
  assert.equal(w.entries.length, 1);
  assert.match(w.issues.join(" "), /bad.folio/);
  await assert.rejects(f.store.copyTo(f.dir), /Sicherung|fehler|beschädigt/i);
});
test("DEFECT-04: a concurrent deletion and edit should preserve edit and explicitly indicate conflict", async (t) => {
  const f = await populated(t);
  const b = await copyReplica(f, "second");
  await f.store.save({
    changes: [{ type: "project", id: f.e.doc.id, value: null }],
    active: "",
    live: null,
  });
  await b.s.save(delta(replaceName(f.e, "Offline bearbeitet")));
  await fs.cp(b.root, f.root, { recursive: true });
  const w = await f.store.open();
  console.log(
    "OBS delete/edit:",
    w.entries.map((e) => e.doc.name),
    w.issues,
  );
  assert.equal(w.entries.length, 1);
  assert.ok(
    w.issues.some((x) => /Konflikt/i.test(x)),
    "Deleted project reappears silently after offline edit",
  );
});
test("DEFECT-05: conflict branch document IDs should remain stable when third independently edited sibling arrives", async (t) => {
  const f = await populated(t);
  const base = f.store.bases.get("project:" + f.e.doc.id);
  const siblings = Array.from({ length: 3 }, (_, i) => {
    const raw = encode(
      "project",
      f.e.doc.id,
      replaceName(f.e, "Stand " + i),
      base.key,
    );
    return { raw, key: hash(raw) };
  }).sort((a, b) => a.key.localeCompare(b.key));
  await fs.writeFile(join(f.root, "branch-2.folio"), siblings[1].raw);
  await fs.writeFile(join(f.root, "branch-3.folio"), siblings[2].raw);
  const before = await f.store.open();
  const primaryBefore = before.entries.find((e) => e.doc.id === f.e.doc.id).doc
    .name;
  await fs.writeFile(join(f.root, "branch-1.folio"), siblings[0].raw);
  const after = await f.store.open();
  const primaryAfter = after.entries.find((e) => e.doc.id === f.e.doc.id).doc
    .name;
  console.log("OBS primary ID:", primaryBefore, "->", primaryAfter);
  assert.equal(
    primaryAfter,
    primaryBefore,
    "Same stable project ID now identifies different revision branch",
  );
});
test("DEFECT-06: foreign parent hash must not retire a different project", async (t) => {
  const f = await populated(t);
  const base = f.store.bases.get("project:" + f.e.doc.id);
  const other = entry("Fremdes Projekt");
  const raw = encode("project", other.doc.id, other, base.key);
  await fs.writeFile(join(f.root, "other.folio"), raw);
  const w = await f.store.open();
  console.log(
    "OBS cross-project parent:",
    w.entries.map((e) => e.doc.name),
  );
  assert.ok(
    w.entries.some((e) => e.doc.id === f.e.doc.id),
    "Unrelated file retired valid project",
  );
});
