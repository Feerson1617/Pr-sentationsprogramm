import { _electron } from "playwright-core";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash, randomUUID } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  readdir,
  rm,
} from "node:fs/promises";
import assert from "node:assert/strict";
const tmp = await mkdtemp(join(tmpdir(), "folio-codec-")),
  profile = join(tmp, "Profil"),
  root = join(tmp, "Material");
let app;
try {
  await mkdir(profile);
  await mkdir(root);
  await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
  const raw = await readFile(
    "public/examples/Licht-und-Schatten.folio",
    "utf8",
  );
  await writeFile(join(root, "Unterricht.folio"), raw);
  const old = JSON.parse(raw),
    parent = createHash("sha256").update(raw).digest("hex");
  for (const [name, media] of [
    ["Bild", "data:image/png;base64,iVBORw0KGgoAAAAA"],
    [
      "Quelle",
      "data:application/pdf;base64," +
        Buffer.from("%PDF-1.7\ntruncated").toString("base64"),
    ],
  ]) {
    const bad = {
      ...old,
      name: "Fehlerhafter Nachfolger",
      revision: { id: randomUUID(), parent },
      media: { ...old.media, defekt: media },
    };
    await writeFile(join(root, name + ".folio"), JSON.stringify(bad));
  }
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: [
      "--user-data-dir=" + profile,
      ...(process.env.FOLIO_CONTAINER_TEST === "1"
        ? ["--no-sandbox", "--disable-gpu"]
        : []),
      process.env.FOLIO_APP_PATH || ".",
    ],
  });
  const p = await app.firstWindow();
  await p.locator(".paper").waitFor();
  const notice = p.getByRole("dialog", { name: "Hinweis" });
  assert.match(await notice.innerText(), /Bild\.folio/);
  assert.match(await notice.innerText(), /Quelle\.folio.*eingebettetes PDF/);
  assert.equal(await p.locator(".thumb").count(), 5);
  await p.screenshot({ path: "evidence/Revisionspruefung.png" });
  await notice.getByText("Schließen", { exact: true }).click();
  await app.evaluate(({ dialog }, target) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [target],
    });
  }, tmp);
  await assert.rejects(
    p.evaluate(() => window.folioDesktop.manage("backup")),
    /Sicherung unvollständig/,
  );
  const path = await p.evaluate(() => window.folioDesktop.manage("salvage"));
  const originals = JSON.parse(
    await readFile(join(path, "Bergungsbericht.json"), "utf8"),
  );
  assert.equal(originals.length, 2);
  for (const { datei, sha256 } of originals)
    assert.deepEqual(
      await readFile(join(root, datei)),
      await readFile(join(path, "Originale", sha256 + ".bin")),
    );
  assert.ok(
    !(await readdir(tmp)).some((name) => name.startsWith("Folio-Sicherung-")),
  );
  console.log(
    "PASS Electron-Bundle: Blink verwirft beschädigtes PNG, PDF.js verwirft unvollständiges PDF. Beide Nachfolger im Dialog gemeldet. Die fünf ursprünglichen Folien bleiben verfügbar.",
  );
  console.log(
    "PASS Gesamtsicherung abgewiesen. Material in frischem Profil rekonstruiert, beide beschädigten Dateien bei der gesonderten Bergung bytegleich erhalten.",
  );
} finally {
  await app?.close();
  await rm(tmp, { recursive: true, force: true });
}
