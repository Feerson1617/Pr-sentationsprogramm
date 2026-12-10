import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, readFile, rm, cp } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const [from, to] = process.argv.slice(2);
if (!from || !to) throw Error("Zwei Folio.app-Bundles angeben.");
const temp = await mkdtemp(join(tmpdir(), "folio-updatetest-")),
  profile = join(temp, "Profil"),
  root = join(temp, "Fachschaft"),
  file = join(root, "Unterricht.folio");
let app;
try {
  await mkdir(profile);
  await mkdir(root);
  await cp("public/examples/Licht-und-Schatten.folio", file);
  const config = JSON.stringify({ root });
  await writeFile(join(profile, "material.json"), config);
  const digest = (b) => createHash("sha256").update(b).digest("hex"),
    original = digest(await readFile(file));
  async function launch(path) {
    app = await _electron.launch({
      executablePath: join(resolve(path), "Contents/MacOS/Folio"),
      args: ["--user-data-dir=" + profile],
      env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
    });
    const p = await app.firstWindow();
    await p.locator(".paper").waitFor();
    return p;
  }
  const old = await launch(from);
  await old.evaluate(() =>
    localStorage.setItem("folio-pruefwert", "Profil bleibt erhalten"),
  );
  await old.getByTitle("Präsentation umbenennen").click();
  await old
    .getByLabel("Name", { exact: true })
    .fill("Vor dem Update vorbereitet");
  await old.getByRole("button", { name: "Speichern", exact: true }).click();
  async function state(p) {
    return p.evaluate(async () => {
      if (!(await window.folioFlushForClose())) throw Error();
      const v = await window.folioDesktop.open();
      return {
        root: v.path,
        active: v.workspace.active,
        entries: v.workspace.entries.map((e) => ({
          doc: e.doc,
          folder: e.folder,
          favorite: e.favorite,
        })),
        folders: v.workspace.folders,
      };
    });
  }
  const before = await state(old),
    oldVersion = await app.evaluate(({ app }) => app.getVersion());
  await app.close();
  app = null;
  const next = await launch(to);
  assert.deepEqual(await state(next), before);
  assert.equal(
    await next.evaluate(() => localStorage.getItem("folio-pruefwert")),
    "Profil bleibt erhalten",
  );
  assert.equal(await readFile(join(profile, "material.json"), "utf8"), config);
  assert.equal(digest(await readFile(file)), original);
  assert.equal(
    await next.locator(".crumb-doc").innerText(),
    "Vor dem Update vorbereitet",
  );
  console.log(
    "PASS Native Folio.app " +
      oldVersion +
      " → " +
      (await app.evaluate(({ app }) => app.getVersion())) +
      " im selben isolierten Profil. Bearbeitete Präsentation, aktive ID, Ordner, Favoritenstatus, Materialpfad, Testwert im lokalen Speicher und unveränderte Originaldatei geprüft.",
  );
} finally {
  await app?.close().catch(() => {});
  await rm(temp, { recursive: true, force: true });
}
