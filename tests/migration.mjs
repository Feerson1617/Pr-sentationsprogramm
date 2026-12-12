import { _electron } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const legacy = process.env.FOLIO_LEGACY_APP;
if (!legacy)
  throw Error(
    "FOLIO_LEGACY_APP auf den gebauten Quellordner von c299ecb2 setzen.",
  );
const dir = await mkdtemp(join(tmpdir(), "folio-upgrade-")),
  docs = join(dir, "Dokumente"),
  profile = join(dir, "Profil");
await mkdir(docs);
let app;
async function launch(path) {
  app = await _electron.launch({
    executablePath: path === legacy ? undefined : process.env.ELECTRON_PATH,
    args: [
      "--user-data-dir=" + profile,
      ...(process.env.FOLIO_CONTAINER_TEST === "1"
        ? ["--no-sandbox", "--disable-gpu"]
        : []),
      path,
    ],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: docs },
  });
  const page = await app.firstWindow();
  await page.locator(".paper").waitFor();
  return page;
}
try {
  const old = await launch(legacy);
  await old.getByTitle("Präsentation umbenennen").click();
  await old.getByLabel("Name", { exact: true }).fill("Bestand der Fachschaft");
  await old.getByRole("button", { name: "Speichern", exact: true }).click();
  await old.getByLabel("Lokal gespeichert", { exact: true }).waitFor();
  const original = await old.evaluate(async () => {
    const db = await new Promise((r) => {
      const q = indexedDB.open("folio-studio-v1");
      q.onsuccess = () => r(q.result);
    });
    const tx = db.transaction("workspace", "readwrite"),
      s = tx.objectStore("workspace"),
      q = s.get("current");
    let raw;
    q.onsuccess = () => {
      raw = q.result;
      raw.entries.push({
        doc: { id: "defekt", name: "Unlesbare Datei", version: 88 },
      });
      s.put(raw, "current");
    };
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
    return raw;
  });
  await app.close();
  app = null;
  const p = await launch(".");
  const note = p.getByRole("dialog", { name: "Hinweis" });
  await note.waitFor();
  assert.match(await note.innerText(), /Unlesbare Datei/);
  await note.getByRole("button", { name: "Schließen" }).first().click();
  assert.equal(
    await p.locator(".crumb-doc").innerText(),
    "Bestand der Fachschaft",
  );
  assert.equal(await p.locator(".thumb").count(), 5);
  const archives = await readdir(join(profile, "Migration"));
  const archive = JSON.parse(
    await readFile(join(profile, "Migration", archives[0]), "utf8"),
  );
  assert.deepEqual(archive.current, original);
  const unchanged = await p.evaluate(async () => {
    const db = await new Promise((r) => {
      const q = indexedDB.open("folio-studio-v1");
      q.onsuccess = () => r(q.result);
    });
    const v = await new Promise((r) => {
      const q = db
        .transaction("workspace")
        .objectStore("workspace")
        .get("current");
      q.onsuccess = () => r(q.result);
    });
    db.close();
    return v;
  });
  assert.deepEqual(unchanged, original);
  await p.reload();
  await p.locator(".paper img").first().waitFor();
  assert.equal(await p.getByRole("dialog", { name: "Hinweis" }).count(), 0);
  console.log(
    "PASS Echter Versionswechsel von c299ecb2 im selben Electron-Profil. Altes Projekt mit eingebettetem Bild über Oberfläche umbenannt, beschädigtes Einzelprojekt injiziert. Rohsicherung und unveränderte IndexedDB byteinhaltlich verglichen. Fünf Folien nach Migration und zweitem Start verfügbar.",
  );
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
