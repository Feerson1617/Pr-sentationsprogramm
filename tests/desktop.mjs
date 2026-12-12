import { _electron } from "playwright-core";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  copyFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const profile = await mkdtemp(join(tmpdir(), "folio-electron-test-"));
await mkdir("evidence", { recursive: true });
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: join(profile, "Dokumente") },
  args: [
    "--user-data-dir=" + profile,
    ...(process.env.FOLIO_CONTAINER_TEST === "1"
      ? ["--no-sandbox", "--disable-gpu"]
      : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
});
let completed = false;
try {
  const p = await app.firstWindow();
  await p.locator(".paper").waitFor({ timeout: 20000 });
  assert.equal(await p.locator(".thumb").count(), 5);
  // Exercise printToPDF, replacing only the operating system's file chooser.
  const path = join(profile, "Auswahl.pdf");
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, path);
  await p
    .getByRole("button", { name: "Materialbibliothek", exact: true })
    .click();
  await p.getByRole("button", { name: "Als PDF exportieren" }).click();
  await p.getByLabel("Folien (leer für alle)").fill("2,4");
  await p.getByRole("button", { name: "Exportieren", exact: true }).click();
  await p.locator(".print-root").waitFor({ state: "detached" });
  const bytes = await readFile(path);
  await copyFile(path, resolve("evidence/Desktop-Auswahl.pdf"));
  assert.equal(bytes.subarray(0, 4).toString(), "%PDF");
  await p.getByRole("button", { name: "Schließen", exact: true }).click();
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.getByRole("button", { name: "Werkzeuge einblenden" }).click();
  const popup = app.waitForEvent("window");
  await p.getByRole("button", { name: "Referentenansicht öffnen" }).click();
  const speaker = await popup;
  await speaker.getByRole("heading", { name: "Referentenansicht" }).waitFor();
  await speaker.getByRole("button", { name: "Weiter" }).click();
  await p.waitForFunction(
    () =>
      document.querySelector(".live-navigation>.live-slide-number")?.textContent === "2 / 5",
  );
  await speaker.screenshot({ path: "evidence/06-Referentenansicht.png" });
  console.log(
    "PASS Electron: lokales App-Protokoll, 5 Beispielfolien, nativer PDF-Export (2,4), gemeinsames Referentenfenster, synchroner Folienwechsel.",
  );
  await speaker.getByRole("button", { name: "Weiter" }).click();
  await p.waitForFunction(
    () =>
      document.querySelector(".live-navigation>.live-slide-number")?.textContent === "3 / 5",
  );
  completed = true;
} finally {
  await app.close();
  if (completed) {
    const files = await readdir(join(profile, "Sitzungen"));
    const session = JSON.parse(
      await readFile(join(profile, "Sitzungen", files[0]), "utf8"),
    );
    assert.equal(session.live.index, 2);
    console.log(
      "PASS Beenden unmittelbar nach Referentenwechsel: Electron-Prozess beendet und letzter Folienstand in lokaler Sitzungsdatei verifiziert.",
    );
  }
  await rm(profile, { recursive: true, force: true });
}
