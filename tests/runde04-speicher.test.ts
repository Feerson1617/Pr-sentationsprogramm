import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { attachApps } from "../desktop/app-library.cjs";
import {
  importBuild,
  revision,
  verifyBlob,
} from "../desktop/app-resources.cjs";
import { LibraryStore } from "./library-adapter";
import { blank, item } from "../src/model";
async function fixture(t) {
  const dir = await fs.mkdtemp(join(tmpdir(), "folio04-material-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const root = join(dir, "Material"),
    local = join(dir, "Profil"),
    apps = join(root, ".folio-apps"),
    src = join(dir, "Build"),
    handles = new Map();
  await fs.mkdir(src);
  await fs.writeFile(join(src, "bild.txt"), "Gemeinsam");
  const library = new LibraryStore(root, local);
  await library.open();
  attachApps({
    handle: (k, v) => handles.set(k, v),
    library: () => library,
    dialog: { showOpenDialog: async () => ({ filePaths: [src] }) },
    window: () => null,
    scratch: join(local, "Entwürfe"),
  });
  const invoke = (k, ...args) => handles.get(k)(...args);
  return { dir, root, local, apps, src, invoke, library };
}
const card = (prepared) => ({
  id: randomUUID(),
  rev: prepared.rev,
  name: "Lernen",
  entry: "index.html",
  favorite: false,
  category: "",
});
const contents = (dir) =>
  fs.readdir(dir).catch((e) => {
    if (e.code === "ENOENT") return [];
    throw e;
  });
test("NEW-APP-01: erfolgloser Web-Build und Abbruch der Kartenwahl ändern den veröffentlichten Bestand nicht", async (t) => {
  const { apps, src, invoke } = await fixture(t);
  await assert.rejects(importBuild(apps, src));
  assert.deepEqual(await contents(join(apps, "blobs")), []);
  await fs.writeFile(join(src, "index.html"), "<title>A</title>");
  const q = await invoke("apps-choose", "folder");
  await invoke("apps-card", card(q), q.token);
  const before = await contents(join(apps, "blobs")),
    revs = await contents(join(apps, "revisions"));
  await fs.writeFile(join(src, "index.html"), "<title>B</title>");
  const other = await invoke("apps-choose", "folder");
  await invoke("apps-cancel", other.token);
  assert.deepEqual(await contents(join(apps, "blobs")), before);
  assert.deepEqual(await contents(join(apps, "revisions")), revs);
});
test("NEW-APP-02: erneuter Import repariert ausschließlich die bestätigten Hashes", async (t) => {
  const { apps, src } = await fixture(t);
  await fs.writeFile(join(src, "index.html"), "Original");
  const { rev } = await importBuild(apps, src);
  const m = await revision(apps, rev),
    d = m.files.find(([n]) => n === "bild.txt")[1];
  await fs.writeFile(join(apps, "blobs", d), "Defekt");
  await assert.rejects(verifyBlob(apps, d));
  assert.equal((await importBuild(apps, src)).rev, rev);
  await verifyBlob(apps, d);
  assert.equal(await fs.readFile(join(apps, "blobs", d), "utf8"), "Gemeinsam");
});
test("NEW-APP-03: Projekt bleibt im Katalog, fehlende und verzögert gelieferte Anwendungsdaten werden geprüft", async (t) => {
  const { apps, src, library } = await fixture(t);
  await fs.writeFile(join(src, "index.html"), "Lernen");
  const build = await importBuild(apps, src);
  const doc = blank("Stunde");
  doc.slides[0].items.push(item("app", { app: card(build) }));
  await library.save({
    changes: [
      {
        type: "project",
        id: doc.id,
        value: { doc, folder: "", favorite: false, touched: 0 },
      },
    ],
    active: doc.id,
    live: null,
  });
  const m = await revision(apps, build.rev);
  await fs.unlink(join(apps, "blobs", m.files[0][1]));
  const before = await library.open();
  assert.equal(before.entries[0].doc.id, doc.id);
  assert.match(before.issues.join(" "), /Lernen|Anwendung/);
  await importBuild(apps, src);
  assert.deepEqual((await library.open()).issues, []);
});
test("NEW-APP-04: beschädigte Karte bleibt im Original erhalten, gesunde Karte bleibt zugänglich", async (t) => {
  const { apps, src, invoke } = await fixture(t);
  await fs.writeFile(join(src, "index.html"), "Lernen");
  const build = await invoke("apps-choose", "folder");
  const good = card(build);
  await invoke("apps-card", good, build.token);
  const broken = join(apps, "cards", randomUUID());
  await fs.writeFile(broken, "unvollständig");
  const list = await invoke("apps-list");
  assert.equal(list.length, 1);
  assert.equal(list[0].id, good.id);
  const diagnostics = await invoke("apps-list", true);
  assert.equal(diagnostics.issues.length, 1);
  assert.equal(await fs.readFile(broken, "utf8"), "unvollständig");
});
test("Unabhängige Bibliotheksrepliken behalten parallele Kartenänderungen, Zusammenführung und Sicherung", async (t) => {
  const f = await fixture(t),
    g = await fixture(t);
  await fs.writeFile(join(f.src, "index.html"), "Original");
  const q = await f.invoke("apps-choose", "folder");
  await f.invoke("apps-card", card(q), q.token);
  await fs.cp(f.apps, g.apps, { recursive: true });
  const [base] = await f.invoke("apps-list");
  await Promise.all([
    f.invoke("apps-card", { ...base, name: "Kurs A" }),
    g.invoke("apps-card", { ...base, name: "Kurs B" }),
  ]);
  await fs.cp(join(g.apps, "card-history"), join(f.apps, "card-history"), {
    recursive: true,
  });
  const heads = await f.invoke("apps-list");
  assert.deepEqual(heads.map((c) => c.name).sort(), ["Kurs A", "Kurs B"]);
  assert.ok(heads.every((c) => c.conflict));
  await assert.rejects(f.invoke("apps-card", { ...base, name: "Veraltet" }));
  await f.invoke("apps-card", { ...heads[0], resolveConflict: true });
  const saved = await f.invoke("apps-list");
  assert.equal(saved.length, 1);
  assert.equal(saved[0].conflict, false);
  const { copyResources } = await import("../desktop/app-library.cjs");
  const stamp = await copyResources(f.root, join(f.dir, "Sicherung"), []);
  assert.deepEqual(
    await copyResources(join(f.dir, "Sicherung"), null, []),
    stamp,
  );
  await f.invoke("apps-delete", saved[0].id, saved[0].cardVersion);
  assert.deepEqual(await f.invoke("apps-list"), []);
});
test("Gesamtsicherung und Wiederherstellung öffnen eine Unterrichtsstunde mit alter Anwendungsrevision", async (t) => {
  const f = await fixture(t);
  await fs.writeFile(join(f.src, "index.html"), "Erste Fassung");
  const a = await f.invoke("apps-choose", "folder"),
    first = card(a);
  await f.invoke("apps-card", first, a.token);
  const doc = blank("Unterricht");
  doc.slides[0].items.push(item("app", { app: first }));
  await f.library.save({
    changes: [
      {
        type: "project",
        id: doc.id,
        value: { doc, folder: "", favorite: false, touched: 1 },
      },
    ],
    active: doc.id,
    live: null,
  });
  const [before] = await f.invoke("apps-list");
  await fs.writeFile(join(f.src, "index.html"), "Neue Fassung");
  const b = await f.invoke("apps-choose", "folder");
  await f.invoke("apps-card", { ...before, rev: b.rev }, b.token);
  const backup = await f.library.copyTo(f.dir),
    reader = new LibraryStore(backup, join(f.dir, "Sicherungsprofil"));
  const restored = await reader.copyTo(f.dir, { restore: true }),
    checked = new LibraryStore(restored, join(f.dir, "NeuesProfil")),
    w = await checked.open();
  assert.deepEqual(w.issues, []);
  assert.equal(w.entries[0].doc.slides[0].items[0].app.rev, a.rev);
  assert.deepEqual(await checked.readiness(w.entries[0].doc), []);
  await revision(join(restored, ".folio-apps"), b.rev);
});
test("CA-01 · Originalbuild repariert ein beschädigtes Manifest unter derselben Revision", async (t) => {
  const f = await fixture(t);
  await fs.writeFile(join(f.src, "index.html"), "Erste Fassung");
  const a = await importBuild(f.apps, f.src),
    file = join(f.apps, "revisions", a.rev),
    data = await fs.readFile(file);
  await fs.writeFile(join(f.src, "index.html"), "Zweite Fassung");
  const b = await importBuild(f.apps, f.src);
  await fs.writeFile(file, "abgebrochene Synchronisierung");
  await fs.writeFile(join(f.src, "index.html"), "Erste Fassung");
  assert.equal((await importBuild(f.apps, f.src)).rev, a.rev);
  assert.deepEqual(await fs.readFile(file), data);
  await revision(f.apps, b.rev);
});
test("CA-02 · Bergung trennt beschädigte Kartenoriginale von lesbaren Anwendungen und Präsentationen", async (t) => {
  const f = await fixture(t);
  await fs.writeFile(join(f.src, "index.html"), "Unterricht");
  const build = await f.invoke("apps-choose", "folder"),
    c = card(build);
  await f.invoke("apps-card", c, build.token);
  const d = blank("Kurs");
  d.slides[0].items.push(item("app", { app: c }));
  await f.library.save({
    changes: [
      {
        type: "project",
        id: d.id,
        value: { doc: d, folder: "", favorite: false, touched: 1 },
      },
    ],
    active: d.id,
    live: null,
  });
  const id = randomUUID(),
    bytes = Buffer.from([0, 255, 1]);
  await fs.writeFile(join(f.apps, "cards", id), bytes);
  await assert.rejects(f.library.copyTo(f.dir));
  const target = await f.library.copyTo(f.dir, { salvage: true });
  const report = JSON.parse(
    await fs.readFile(join(target, "Bergungsbericht.json"), "utf8"),
  );
  const issue = report.find((r) => r.datei.includes(id));
  assert.ok(issue);
  assert.deepEqual(
    await fs.readFile(join(target, "Originale", issue.sha256 + ".bin")),
    bytes,
  );
  const recovered = await new LibraryStore(
    join(target, "Material"),
    join(f.dir, "Leser"),
  ).open();
  assert.deepEqual(recovered.issues, []);
  assert.equal(recovered.entries[0].doc.id, d.id);
  await revision(join(target, "Material", ".folio-apps"), build.rev);
});
