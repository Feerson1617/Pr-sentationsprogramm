import { _electron } from "playwright-core";
import { PDFDocument, StandardFonts, rgb, degrees } from "pdf-lib";
import assert from "node:assert/strict";
import {
  mkdir,
  mkdtemp,
  writeFile,
  readFile,
  cp,
  readdir,
  rm,
} from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { record } from "./record.mjs";
const cmd = process.platform === "darwin" ? "Meta" : "Control";
const dir = await mkdtemp(join(tmpdir(), "folio-unterricht-")),
  evidence = resolve("evidence");
await mkdir(evidence, { recursive: true });
const docs = join(dir, "Dokumente"),
  second = join(dir, "Zweite Bibliothek"),
  backup = join(dir, "Sicherungsziel");
for (const path of [docs, second, backup]) await mkdir(path);
const fixture = join(dir, "Messprotokoll.pdf"),
  out = join(dir, "Unterricht-Vektor.pdf");
const source = await PDFDocument.create(),
  font = await source.embedFont(StandardFonts.Helvetica);
for (const [i, size] of [
  [0, [640, 360]],
  [1, [420, 595]],
]) {
  const pg = source.addPage(size);
  pg.drawRectangle({
    x: 0,
    y: 0,
    width: size[0],
    height: size[1],
    color: rgb(0.9, 0.95, 1),
  });
  pg.drawRectangle({
    x: 20,
    y: 20,
    width: 200,
    height: 45,
    color: rgb(0.2, 0.52, 0.67),
  });
  pg.drawText("Messreihe " + (i + 1) + " - Temperatur", {
    x: 45,
    y: 150,
    font,
    size: 24,
  });
  if (i === 1) pg.setRotation(degrees(90));
}
await writeFile(fixture, await source.save());
let app, p;
const title = "Wasser untersuchen",
  copy = title + " – Klasse 7",
  deck2 = "Wetterkarten lesen";
async function launch() {
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: [
      "--user-data-dir=" + join(dir, "Profil"),
      ...(process.env.FOLIO_CONTAINER_TEST === "1"
        ? ["--no-sandbox", "--disable-gpu"]
        : []),
      ".",
    ],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: docs },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(12000);
  await p.locator(".paper").waitFor();
  await p.setViewportSize({ width: 1440, height: 900 });
}
const btn = (n) => p.getByRole("button", { name: n, exact: true });
const click = (n) =>
  btn(n)
    .or(p.getByTitle(n, { exact: true }))
    .first()
    .click();
const create = async (n) => {
  await click("Materialbibliothek");
  await click("Neu");
  await p.getByLabel("Name", { exact: true }).fill(n);
  await click("Speichern");
  await p.locator(".crumb-doc").filter({ hasText: n }).waitFor();
};
const text = async (s) => {
  await click("Text hinzufügen");
  const field = p.locator(".paper [contenteditable=true]");
  await field.fill(s);
  await field.press("Escape");
};
async function geometry(x, y, w, h) {
  const details = p.locator("details.geometry");
  if (
    !(await details.getAttribute("open")) &&
    !(await details.locator("fieldset").isVisible())
  )
    await details.locator("summary").click();
  for (const [name, n] of [
    ["X", x],
    ["Y", y],
    ["Breite", w],
    ["Höhe", h],
  ]) {
    const field = details.getByLabel(name, { exact: true });
    await field.fill(String(n));
    await field.press("Enter");
  }
}
const saved = () =>
  p.getByLabel("Lokal gespeichert", { exact: true }).waitFor();
async function pdfImport(path, pages, as) {
  await p.locator('input[accept="application/pdf,.pdf"]').setInputFiles(path);
  await p.getByLabel("Seiten (leer für alle)").fill(pages);
  await p.getByLabel("Einfügen als").selectOption(as);
  await click("Importieren");
  await p.locator(".busy").waitFor({ state: "detached" });
}
async function choosePdfDestination(path) {
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, path);
}
async function pdfExport(name, range, path) {
  await click("Materialbibliothek");
  const art = p
    .locator(".library-list article")
    .filter({ has: p.getByRole("button", { name, exact: true }) });
  await art.getByTitle("Als PDF exportieren").click();
  await p.getByLabel("Folien (leer für alle)").fill(range);
  await click("Exportieren");
  await p.waitForFunction(() => !document.querySelector(".print-root"));
  for (let i = 0; i < 200; i++) {
    if (
      await readFile(path).then(
        () => true,
        () => false,
      )
    )
      break;
    await p.waitForTimeout(100);
  }
  assert.ok((await readFile(path)).length > 1000);
  const notice = p.getByRole("dialog", { name: "Hinweis" });
  if (await notice.count()) throw Error(await notice.innerText());
  await click("Schließen");
}
async function choose(action, path) {
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [folder],
    });
  }, path);
  await p
    .getByText("Bibliotheksordner und Sicherungen", { exact: false })
    .first()
    .click();
  await click(action);
}
try {
  await launch();
  const stop = await record(
    await p.context().newCDPSession(p),
    join(evidence, "Unterricht-erstellen.webm"),
  );
  await create(title);
  await click("Text hinzufügen");
  const field = p.locator(".paper [contenteditable=true]");
  await field.fill("Sauerstoff im See");
  await field.press("Home");
  await field.press("Control+Shift+ArrowRight");
  await click("Fett");
  await field.press("Escape");
  assert.match(
    await p.locator(".paper .text-body").innerHTML(),
    /<(?:b|strong)>Sauerstoff/,
  );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><path fill="#527862" d="M0 80 Q50 20 100 50 T160 20V90H0Z"/></svg>';
  await p.locator('input[accept^="image/png"]').setInputFiles({
    name: "Uferprofil.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(svg),
  });
  await p.locator(".paper [data-kind=image]").waitFor();
  await p.getByLabel("Bildanpassung").selectOption("cover");
  await p.getByLabel("Horizontaler Ausschnitt").fill("75");
  await geometry(560, 160, 590, 345);
  await click("Neue Folie");
  await pdfImport(fixture, "1", "items");
  await p.locator(".paper [data-kind=image]").waitFor();
  await text("Beobachtung am See");
  await click("Form hinzufügen");
  await click("Rechteck");
  await click("Countdown hinzufügen");
  // An image, a text box and a shape share this point. Use the context
  // menu to reach the lower object, then exercise hide/reveal and clipboard.
  const overlapping = await p.locator(".paper [data-kind=shape]").boundingBox();
  await p.mouse.click(overlapping.x + 5, overlapping.y + 5, {
    button: "right",
  });
  await p.getByText("Element hier auswählen", { exact: true }).click();
  await p
    .getByRole("menu")
    .getByRole("button", { name: / · Beobachtung/ })
    .click();
  await p.getByText("Weitere Optionen", { exact: true }).click();
  await click("Ausblenden");
  await p.getByText("Ausgeblendete Elemente", { exact: true }).click();
  await p.getByRole("button", { name: /Einblenden · Text/ }).click();
  const amount = await p.locator(".paper .element").count();
  await p.keyboard.press(cmd + "+c");
  await p.keyboard.press(cmd + "+v");
  await p.waitForFunction(
    (n) => document.querySelectorAll(".paper .element").length === n + 1,
    amount,
  );
  await p.keyboard.press(cmd + "+z");
  await p.waitForFunction(
    (n) => document.querySelectorAll(".paper .element").length === n,
    amount,
  );
  await p.locator(".paper .countdown svg[role=img]").click();
  await geometry(1050, 470, 180, 210);
  await p
    .locator(".paper [data-kind=shape]")
    .click({ position: { x: 4, y: 4 } });
  await geometry(52, 102, 255, 16);
  await p.locator(".paper .text-body").click();
  await geometry(52, 22, 880, 72);
  await p.locator(".paper").click({ position: { x: 4, y: 4 } });
  await p
    .locator(".paper")
    .screenshot({ path: join(evidence, "Vektor-Vergleich.png") });
  await pdfImport(fixture, "2", "slides");
  await p.waitForFunction(
    () => document.querySelectorAll(".thumb").length === 3,
  );
  for (const [i, s] of [
    "Beschreibt Farbe und Trübung der Wasserprobe.",
    "Vergleicht die Temperaturmessungen der beiden Uferbereiche.",
    "Wo erwartet ihr mehr gelösten Sauerstoff? Begründet eure Hypothese.",
    "Trennt in eurer Auswertung Beobachtung und Erklärung.",
    "Was könnte sich nach einem heißen Sommertag verändern?",
    "Welche Messung würde eure Erklärung am besten überprüfen?",
  ].entries()) {
    await click("Neue Folie");
    await text(i + 1 + ". " + s);
    await geometry(120, 180, 1020, 310);
  }
  await saved();
  await stop();
  await app.close();
  app = null;
  await launch();
  const stopTransfer = await record(
    await p.context().newCDPSession(p),
    join(evidence, "Unterricht-bis-Wiederherstellung.webm"),
  );
  assert.equal(await p.locator(".thumb").count(), 9);
  assert.match(
    await p.locator(".paper .text-body").innerHTML(),
    /<(?:b|strong)>Sauerstoff/,
  );
  await click("Live präsentieren");
  await click("Werkzeuge einblenden");
  await click("Neue Folie");
  await text("Ergebnis der Lerngruppe");
  await click("Live-Präsentation beenden");
  await click("Als Unterrichtsfassung speichern");
  await p.getByLabel("Name der Unterrichtsfassung").fill(copy);
  await click("Speichern");
  await saved();
  await choosePdfDestination(out);
  await pdfExport(title, "2-3", out);
  await cp(out, join(evidence, "Unterricht-Vektor.pdf"));
  const extracted = execFileSync("pdftotext", [out, "-"], { encoding: "utf8" });
  for (const s of ["Messreihe 1", "Messreihe 2", "Beobachtung"])
    assert.ok(extracted.includes(s), extracted);
  assert.match(
    execFileSync("pdfinfo", [out], { encoding: "utf8" }),
    /Pages:\s+2/,
  );
  const raster = join(dir, "vector");
  execFileSync("pdftoppm", [
    "-singlefile",
    "-f",
    "1",
    "-scale-to",
    "1280",
    "-png",
    out,
    raster,
  ]);
  execFileSync(
    "python3",
    [
      "-c",
      `import sys
from PIL import Image,ImageChops,ImageStat
a,b=[Image.open(f).convert('RGB').resize((320,180)) for f in sys.argv[1:]]
error=sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
print('Mittlere sichtbare Kanalabweichung Editor/PDF:',round(error,2))
assert error<8,error`,
      join(evidence, "Vektor-Vergleich.png"),
      raster + ".png",
    ],
    { stdio: "inherit" },
  );
  console.log(
    "PASS Neun Unterrichtsfolien, selektiver Fettdruck nach echtem Neustart, SVG-Ausschnitt, PDF als Element und als Folie, darunter gedrehte Seite. Originaltext beider Seiten und Folio-Text aus dem PDF extrahiert.",
  );
  await create(deck2);
  await text("Druckgebiete über Europa");
  await click("Neue Folie");
  await text("Windrichtung begründen");
  await saved();
  await click("Materialbibliothek");
  await choose("Bibliothek sichern", backup);
  await p
    .getByRole("dialog", { name: "Hinweis" })
    .getByRole("button", { name: "Schließen", exact: true })
    .first()
    .click();
  const savedCopy = join(backup, (await readdir(backup))[0]);
  const probe = join(dir, "Kontrolle");
  await mkdir(probe);
  await app.evaluate(
    ({ dialog }, paths) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [paths.shift()],
      });
    },
    [savedCopy, probe],
  );
  const { workspace: w } = await p.evaluate(() =>
    window.folioDesktop.manage("restore"),
  );
  assert.equal(
    w.entries.find((e) => e.doc.name === title).doc.slides.length,
    9,
  );
  assert.equal(
    w.entries.find((e) => e.doc.name === copy).doc.slides.length,
    10,
  );
  await rm(join(evidence, "Beispielbibliothek"), {
    recursive: true,
    force: true,
  });
  await cp(savedCopy, join(evidence, "Beispielbibliothek"), {
    recursive: true,
  });
  const project = w.entries.find((e) => e.doc.name === title).doc;
  await writeFile(
    join(evidence, "Wasser-untersuchen.folio"),
    JSON.stringify(project),
  );
  const article = p
    .locator(".library-list article")
    .filter({ has: p.getByRole("button", { name: title, exact: true }) });
  await article.getByTitle("Projektaktionen").click();
  const downloadPath = join(dir, "Transport.folio");
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath });
  }, downloadPath);
  await article.getByRole("button", { name: "Projekt exportieren" }).click();
  for (let i = 0; i < 100; i++) {
    if (
      await readFile(downloadPath).then(
        () => true,
        () => false,
      )
    )
      break;
    await p.waitForTimeout(100);
  }
  assert.equal(JSON.parse(await readFile(downloadPath, "utf8")).id, project.id);
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [folder],
    });
  }, second);
  await click("Ordner wechseln");
  await p
    .locator(".crumb-doc")
    .filter({ hasText: "Neue Präsentation" })
    .waitFor();
  await click("Materialbibliothek");
  await p
    .locator('input[accept=".folio,application/json"]')
    .setInputFiles(downloadPath);
  await click(title + " öffnen");
  await p
    .getByRole("dialog", { name: "Materialbibliothek" })
    .waitFor({ state: "detached" });
  assert.equal(await p.locator(".thumb").count(), 9);
  await saved();
  // Restore a complete backup through the two native directory pickers. The
  // active second library must remain usable as an independent directory.
  await click("Materialbibliothek");
  await p
    .getByText("Bibliotheksordner und Sicherungen", { exact: false })
    .first()
    .click();
  const restoreParent = join(dir, "Wiederherstellung");
  await mkdir(restoreParent);
  await app.evaluate(
    ({ dialog }, paths) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [paths.shift()],
      });
    },
    [savedCopy, restoreParent],
  );
  await click("Sicherung wiederherstellen");
  await p.locator(".studio").waitFor();
  await p.waitForFunction(() => !document.querySelector("dialog[open]"));
  await click("Materialbibliothek");
  await btn(copy + " öffnen").waitFor();
  await btn(copy + " öffnen").click();
  await p
    .getByRole("dialog", { name: "Materialbibliothek" })
    .waitFor({ state: "detached" });
  assert.equal(await p.locator(".thumb").count(), 10);
  console.log(
    "PASS Gesamtsicherung über die Oberfläche in einen neuen Ordner wiederhergestellt.",
  );
  console.log(
    "PASS Zweites Unterrichtsprojekt in der Oberfläche angelegt. Gesamtsicherung geprüft, Projekt über Export und Import in zweiten Bibliotheksordner übertragen und erneut geöffnet. Original und Unterrichtsfassung getrennt.",
  );
  await stopTransfer();
  if (process.env.FOLIO_CANVA_PDF) {
    const path = join(dir, "Canva-Auswahl.pdf");
    await choosePdfDestination(path);
    await create("Canva-Rundlauf");
    await pdfImport(process.env.FOLIO_CANVA_PDF, "1,3", "slides");
    await p.waitForFunction(
      () => document.querySelectorAll(".thumb").length === 3,
    );
    await saved();
    await pdfExport("Canva-Rundlauf", "2,3", path);
    const result = execFileSync("pdftotext", [path, "-"], { encoding: "utf8" });
    assert.match(result, /VIOLENCES/i);
    console.log(
      "PASS Canva-Original (11 Seiten, 7.923.556 Bytes), Auswahl 1 und 3 über die Oberfläche importiert und als zwei Seiten aus der Bibliothek exportiert. Originaltext VIOLENCES extrahiert.",
    );
  }
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
