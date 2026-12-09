import { _electron } from "playwright-core";
import { PDFDocument, rgb } from "pdf-lib";
import { mkdir, mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { record } from "./record.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-tafel-")),
  material = join(dir, "Material");
await mkdir(material);
await writeFile(join(dir, "material.json"), JSON.stringify({ root: material }));
const paperPDF = await PDFDocument.create(),
  pg = paperPDF.addPage([960, 540]);
pg.drawText("Blattformen vergleichen", {
  x: 65,
  y: 430,
  size: 40,
  color: rgb(0.12, 0.21, 0.17),
});
pg.drawText("Welche Merkmale haben beide Blätter gemeinsam?", {
  x: 68,
  y: 365,
  size: 24,
  color: rgb(0.18, 0.22, 0.19),
});
pg.drawRectangle({
  x: 70,
  y: 145,
  width: 680,
  height: 3,
  color: rgb(0.33, 0.47, 0.38),
});
const source = join(dir, "Arbeitsblatt.pdf");
await writeFile(source, await paperPDF.save());
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + dir,
    ...(process.env.FOLIO_CONTAINER_TEST === "1" ? ["--no-sandbox"] : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: material },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(9000);
  await p.setViewportSize({ width: 1440, height: 900 });
  const title = (s) => p.getByTitle(s, { exact: true }),
    button = (s) => p.getByRole("button", { name: s, exact: true });
  const paper = p.locator(".paper"),
    ink = paper.locator("[data-kind=ink]"),
    surface = paper.locator(".slide-surface");
  const click = (s) => button(s).or(title(s)).first().click();
  await paper.waitFor();
  await click("Materialbibliothek");
  await click("Neu");
  await p.getByLabel("Name", { exact: true }).fill("Botanik");
  await click("Speichern");
  await p.locator(".crumb-doc").filter({ hasText: "Botanik" }).waitFor();
  await p.locator('input[accept="application/pdf,.pdf"]').setInputFiles(source);
  await p.getByLabel("Einfügen als").selectOption("slides");
  await click("Importieren");
  await p.locator(".busy").waitFor({ state: "detached" });
  await paper.locator("[data-kind=image]").first().waitFor();
  const png = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 250;
    c.height = 150;
    const g = c.getContext("2d");
    g.fillStyle = "#eaf0de";
    g.fillRect(0, 0, 250, 150);
    g.fillStyle = "#53764d";
    g.beginPath();
    g.ellipse(125, 75, 85, 36, -0.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#cfe2b1";
    g.beginPath();
    g.moveTo(50, 108);
    g.lineTo(198, 45);
    g.stroke();
    return c.toDataURL().split(",")[1];
  });
  await p
    .locator('input[accept^="image/png,image/jpeg,image/webp,image/svg"]')
    .last()
    .setInputFiles({
      name: "Blatt.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
  await p.waitForFunction(
    () => document.querySelectorAll(".paper [data-kind=image]").length === 2,
  );
  async function coords(x, y) {
    const r = await surface.boundingBox();
    return { x: r.x + r.width * x, y: r.y + r.height * y };
  }
  async function drag(from, to, steps = 12) {
    const a = await coords(...from),
      b = await coords(...to);
    await p.mouse.move(a.x, a.y);
    await p.mouse.down();
    await p.mouse.move(b.x, b.y, { steps });
    await p.mouse.up();
  }
  async function step(n) {
    const fld = p.getByLabel("Schritt (0 = sofort)");
    if (!(await fld.isVisible()))
      await p
        .locator(".inspector summary")
        .filter({ hasText: "Einblenden" })
        .click();
    await fld.fill(String(n));
    await fld.press("Enter");
  }
  async function place(x, y, w, h) {
    const geometry = p.locator("details.geometry");
    if (!(await geometry.getByLabel("X", { exact: true }).isVisible()))
      await geometry.locator("summary").click();
    for (const [name, value] of [
      ["X", x],
      ["Y", y],
      ["Breite", w],
      ["Höhe", h],
    ]) {
      if (value === undefined) continue;
      const field = geometry.getByLabel(name, { exact: true });
      await field.fill(String(value));
      await field.press("Enter");
    }
  }
  await place(830, 252, 320, 192);
  async function addText(html, n) {
    await click("Text hinzufügen");
    await paper.locator("[contenteditable=true]").fill(html);
    await p.keyboard.press("Escape");
    await step(n);
  }
  await addText("Hilfe · Blattrand ansehen", 1);
  await place(88, 294, 650, 70);
  await addText("Lösung · Der Rand ist gezähnt.", 2);
  await place(88, 412, 760, 82);
  await click("Countdown hinzufügen");
  await step(1);
  await place(1048, 475, 160, 160);
  await click("Abdeckung hinzufügen");
  await place(78, 406, 698, 88);
  await click("Tafelwerkzeuge öffnen");
  await drag([0.07, 0.75], [0.4, 0.75]);
  assert.equal(await ink.count(), 1);
  await click("Auswählen");
  await click("Live präsentieren");
  await p.locator(".studio.live").waitFor();
  const startCount = await paper.locator("[data-kind=text]:visible").count();
  assert.equal(startCount, 0);
  assert.equal(await paper.locator("[data-kind=timer]:visible").count(), 0);
  await p.keyboard.press("PageDown");
  assert.equal(await paper.locator("[data-kind=text]:visible").count(), 1);
  const timer = paper.locator("[data-kind=timer]");
  await timer.getByRole("button", { name: "Starten", exact: true }).click();
  await p.keyboard.press("PageUp");
  await timer.waitFor({ state: "hidden" });
  await p.keyboard.press("PageDown");
  await timer.waitFor();
  await timer.getByRole("button", { name: "Pausieren", exact: true }).waitFor();
  await p.keyboard.press("PageDown");
  assert.equal(await paper.locator("[data-kind=text]:visible").count(), 2);
  const cdp = await p.context().newCDPSession(p),
    stop = await record(cdp, "evidence/Tafel-Unterricht.webm");
  await click("Tafel");
  await drag([0.1, 0.225], [0.57, 0.225]);
  assert.equal(await ink.count(), 2);
  await click("Textmarker");
  await drag([0.12, 0.312], [0.51, 0.312]);
  await drag([0.12, 0.312], [0.51, 0.312]);
  assert.equal(await ink.count(), 4);
  await p.screenshot({ path: "evidence/Tafel-Markierungen.png" });
  await click("Radiergummi");
  await drag([0.38, 0.19], [0.38, 0.25]);
  assert.equal(await ink.count(), 3);
  assert.equal(await paper.locator("[data-kind=image]").count(), 2);
  await click("Tafel · Rückgängig");
  assert.equal(await ink.count(), 4);
  await click("Tafel · Wiederholen");
  assert.equal(await ink.count(), 3);
  await click("Laserpointer");
  const spot = await coords(0.5, 0.4);
  await p.mouse.move(spot.x, spot.y);
  await paper.locator("circle[visibility=visible]").waitFor();
  await click("Auswählen");
  assert.equal(await ink.count(), 3);
  // An intentional tool selection enables moving the mask.
  await click("Werkzeuge einblenden");
  const cover = paper.locator("[data-cover=true]"),
    before = await cover.evaluate((el) => el.style.left);
  const cr = await cover.boundingBox();
  await p.mouse.move(cr.x + cr.width * 0.9, cr.y + cr.height * 0.8);
  await p.mouse.down();
  await p.mouse.move(cr.x + cr.width * 0.9 + 80, cr.y + cr.height * 0.8 + 155, {
    steps: 10,
  });
  await p.mouse.up();
  assert.notEqual(await cover.evaluate((el) => el.style.left), before);
  await p.keyboard.press("b");
  await p.getByLabel("Präsentation wieder einblenden").waitFor();
  await p.waitForTimeout(1200);
  await p.getByLabel("Präsentation wieder einblenden").click();
  await timer.getByRole("button", { name: "Pausieren", exact: true }).waitFor();
  await click("Vorherige Folie");
  await click("Vorherige Folie");
  await click("Vorherige Folie");
  await click("Nächste Folie");
  await stop();
  await click("Live-Präsentation beenden");
  await click("Als Unterrichtsfassung speichern");
  await p.getByLabel("Name der Unterrichtsfassung").fill("Botanik · Klasse 7");
  await click("Speichern");
  await click("Materialbibliothek");
  await p
    .locator(".lib-name")
    .getByRole("button", { name: "Botanik", exact: true })
    .click();
  await click("Materialbibliothek");
  await p
    .locator(".lib-name")
    .getByRole("button", { name: "Botanik · Klasse 7", exact: true })
    .click();
  await p.locator(".thumb").last().click();
  assert.equal(await ink.count(), 3);
  assert.equal(await cover.count(), 1);
  await click("Materialbibliothek");
  const entry = p
    .locator(".library-list article")
    .filter({ hasText: "Botanik · Klasse 7" });
  const dest = join(dir, "Tafel-Unterricht.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, dest);
  await entry.getByTitle("Als PDF exportieren").click();
  await click("Exportieren");
  await p.locator(".print-root").waitFor({ state: "detached" });
  let bytes;
  for (let i = 0; i < 100 && !bytes; i++) {
    try {
      bytes = await readFile(dest);
    } catch {
      await p.waitForTimeout(100);
    }
  }
  assert.ok(bytes?.length);
  await writeFile(resolve("evidence/Tafel-Unterricht.pdf"), bytes);
  const text = execFileSync("pdftotext", [dest, "-"], { encoding: "utf8" });
  assert.match(text, /Blattformen/);
  assert.match(text, /gezähnt/);
  const proof = execFileSync("python3", ["tests/marker-pdf.py", source, dest], {
    encoding: "utf8",
  });
  console.log(proof.trim());
  console.log(
    "PASS PDF- und Bildimport, Zeichenwerkzeuge im Editor und Live-Modus, Marker und Radierer, Laser flüchtig, Undo/Redo, frei bewegliche Abdeckung, gruppierte Einblendungen und Rücksprung, laufender Timer beim Abdunkeln, Unterrichtsfassung separat gespeichert und erneut geöffnet, PDF mit Originaltext und Lösung.",
  );
} finally {
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
