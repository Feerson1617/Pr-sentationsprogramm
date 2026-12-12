import { spawn } from "node:child_process";
import { once } from "node:events";
import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  open,
  readFile,
  writeFile,
  rm,
  readdir,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import resources from "../desktop/app-resources.cjs";
import { blank, item, slide } from "../src/model.ts";
import { dragEnd, world } from "../src/connectors.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";
import { record } from "./record.mjs";
import { framePress } from "./frame-input.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-vorlagen-")),
  root = join(dir, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE ?? "evidence/runde08");
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
const pool = join(root, ".folio-apps"),
  wav = join(dir, "Versuch.wav"),
  size = 96 * 1024 * 1024;
const fd = await open(wav, "wx"),
  header = Buffer.from(
    (await readFile("tests/medien/Ton.wav")).subarray(0, 44),
  );
header.write("data", 36);
header.writeUInt32LE(size + 36, 4);
header.writeUInt32LE(size, 40);
await fd.write(header);
await fd.truncate(size + 44);
await fd.close();
async function resource(path, media = false) {
  const v = await resources.prepareBuild(dir, path, media);
  await resources.publish(pool, v.stage, [v.rev]);
  return {
    id: crypto.randomUUID(),
    rev: v.rev,
    entry: v.pages[0],
    name: media ? "Hörprobe" : "Kontrast",
  };
}
const activity = await resource(resolve("tests/anwendungen/kontrast.html")),
  audio = await resource(wav, true);
const src = blank("Versuch vorbereiten"),
  dest = blank("Lernweg"),
  s = src.slides[0],
  intro = dest.slides[0];
dest.width = 960;
dest.height = 720;
s.name = "Versuch auswerten";
intro.name = "Übersicht";
const title = item("text", {
  html: "Versuch auswerten",
  x: 60,
  y: 30,
  w: 750,
  h: 75,
  size: 52,
  color: "#355747",
});
const t = item("table", { x: 60, y: 165, w: 540, h: 185 });
t.table.cells[0][0] = { text: "Stoff", fill: "#e5dfce", align: "center" };
const a = item("shape", {
    x: 110,
    y: 505,
    w: 170,
    h: 74,
    group: "vergleich",
    fill: "#b2c9b7",
  }),
  b = item("shape", {
    x: 420,
    y: 505,
    w: 170,
    h: 74,
    group: "vergleich",
    fill: "#e8c799",
  });
let line = item("shape", { shape: "arrow", stroke: "#365746", strokeWidth: 4 });
line = dragEnd(line, 0, world(a, { x: 1, y: 0.5 }), [a, b]);
line = dragEnd(line, 1, world(b, { x: 0, y: 0.5 }), [a, b]);
s.items = [
  title,
  t,
  a,
  b,
  line,
  item("app", { app: activity, x: 680, y: 80, w: 525, h: 340 }),
  item("audio", { app: audio, x: 690, y: 500, w: 480, h: 75 }),
];
s.notes = "Vergleicht die Beobachtungen.";
src.slides.push(slide("Hilfestellung"));
await writeFile(join(root, "Quelle.folio"), JSON.stringify(src));
await writeFile(join(root, "Ziel.folio"), JSON.stringify(dest));
let app, p, guard;
const launch = async () => {
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: ["--user-data-dir=" + dir, process.env.FOLIO_APP_PATH || "."],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(11000);
  await p.setViewportSize(
    await app.evaluate(({ BrowserWindow }) => {
      const { width, height } =
        BrowserWindow.getAllWindows()[0].getContentBounds();
      return { width, height };
    }),
  );
  await p.locator(".paper").waitFor();
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true),
    );
};
const button = (n) => p.getByRole("button", { name: n, exact: true }),
  paper = () => p.locator(".paper"),
  thumb = (n) => p.locator(".thumb").nth(n),
  cmd = process.platform === "darwin" ? "Meta" : "Control";
const catalog = async () => {
  await button("Materialbibliothek").click();
  await p.locator(".library-list").waitFor();
};
const choose = async (name) => {
  await catalog();
  await p
    .locator(".lib-name")
    .getByRole("button", { name, exact: true })
    .click();
  await p.locator(".library-list").waitFor({ state: "detached" });
};
const docs = async () =>
  await p.evaluate(async () => {
    if (!(await window.folioFlushForClose()))
      throw Error("Speichern fehlgeschlagen");
    return (await window.folioDesktop.open()).workspace.entries.map(
      (e) => e.doc,
    );
  });
const doc = async (id) => (await docs()).find((d) => d.id === id);
const templates = async () => {
  await catalog();
  await button("Eigene Vorlagen").click();
  await p.getByRole("dialog", { name: "Eigene Folienvorlagen" }).waitFor();
};
const closeDialog = async (name) =>
  await p
    .getByRole("dialog", { name, exact: true })
    .getByTitle("Schließen")
    .click();
try {
  await launch();
  await choose(src.name);
  const started = await record(
    await p.context().newCDPSession(p),
    join(out, "Vorlagen-und-Folienlink.webm"),
  );
  const cell = paper().getByRole("cell").first();
  await cell.click();
  // Real macOS pasteboard, synthetic spreadsheet content. Preserve its previous representations in the private helper process only.
  if (process.platform === "darwin") {
    guard = spawn("swift", ["tests/pasteboard-guard.swift"], {
      stdio: ["pipe", "pipe", "inherit"],
    });
    const ready = await Promise.race([
      once(guard.stdout, "data").then(([b]) => String(b)),
      once(guard, "exit").then(() => null),
    ]);
    assert.match(ready ?? "", /ready/);
  }
  const block = {
    text: "absichtlich anderer Klartext",
    html: '<table><tr><td>Grün<br>Gelb</td><td>Maß &amp; Öl</td></tr><tr><td></td><td>"Probe"</td></tr></table>',
  };
  await app.evaluate(({ clipboard }, v) => clipboard.write(v), block);
  await p.keyboard.press(cmd + "+v");
  const cells = async () =>
    (await doc(src.id)).slides[0].items.find((i) => i.kind === "table").table
      .cells;
  assert.deepEqual((await cells())[0][0], {
    text: "Grün\nGelb",
    fill: "#e5dfce",
    align: "center",
  });
  assert.equal((await cells())[1][1].text, '"Probe"');
  await cell.press(cmd + "+z");
  assert.equal((await cells())[0][0].text, "Stoff");
  await p.keyboard.press(cmd + "+Shift+z");
  assert.equal((await cells())[0][1].text, "Maß & Öl");
  await cell.click();
  const raw = '"Süß\r\nsauer"\t"1\t2"\r"Er sagt ""Öl"""\t';
  await app.evaluate(({ clipboard }, v) => clipboard.writeText(v), raw);
  await p.keyboard.press(cmd + "+v");
  assert.equal((await cells())[0][0].text, "Süß\nsauer");
  assert.equal((await cells())[0][1].text, "1\t2");
  assert.equal((await cells())[1][0].text, 'Er sagt "Öl"');
  await cell.dblclick();
  await p.getByLabel("Zelltext", { exact: true }).fill("Entwurf");
  await app.evaluate(({ clipboard }, v) => clipboard.write(v), block);
  await p.keyboard.press(cmd + "+v");
  assert.equal((await cells())[0][0].text, "Grün\nGelb");
  await cell.click();
  await cell.press(cmd + "+z");
  assert.equal((await cells())[0][0].text, "Süß\nsauer");
  if (guard) {
    const ended = once(guard, "exit");
    guard.stdin.end("\n");
    await ended;
    guard = null;
  }
  console.log(
    "PASS Systemzwischenablage mit synthetischen HTML-/TSV-Daten, Zeilenumbrüchen, Tabs, Umlauten, Zielstil, Undo/Redo und Einfügen im offenen Zelltext.",
  );
  await paper().click({ position: { x: 6, y: 6 } });
  await p.getByText("Präsentationsvorgaben", { exact: true }).click();
  await p.getByLabel("Standardschrift", { exact: true }).selectOption("Nunito");
  await p.getByLabel("Standardschriftgröße").fill("39");
  await p.getByLabel("Standardschriftgröße").press("Enter");
  await p.getByLabel("Neuer Folienhintergrund").fill("#ddeedd");
  assert.equal((await doc(src.id)).slides[0].items[0].size, 52);
  await button("Auf bestehende Folien übertragen").click();
  assert.equal((await doc(src.id)).slides[0].items[0].size, 39);
  await paper().click({ position: { x: 6, y: 6 } });
  await p.keyboard.press(cmd + "+z");
  assert.equal((await doc(src.id)).slides[0].items[0].size, 52);
  await p.getByTitle("Neue Folie").click();
  assert.equal((await doc(src.id)).slides[1].bg, "#ddeedd");
  await p.getByTitle("Text hinzufügen").click();
  await paper().locator("[contenteditable=true]").fill("Neue Aufgabe");
  await p.keyboard.press("Escape");
  assert.equal((await doc(src.id)).slides[1].items[0].font, "Nunito");
  await thumb(0).click();
  const obj = paper().locator('[data-item="' + title.id + '"]');
  await obj.click();
  await obj.click({button:"right"});await p.getByText("Einblendschritt und Folienlink",{exact:true}).click();await p.getByLabel("Zielfolie").selectOption(src.slides[1].id);await p.keyboard.press("Escape");
  await button("Live präsentieren").click();
  const reading = p.getByRole("dialog", { name: "Lesbarkeit vor dem Start" });
  await reading.waitFor();
  assert.match(
    await reading.innerText(),
    /Zelltext abgeschnitten.*Zeile 1, Spalte 1/,
  );
  await reading.getByRole("button", { name: "Trotzdem präsentieren" }).click();
  await p.locator(".paper .slide-link").waitFor();
  await p.waitForTimeout(450);
  await nativeScreenshot(app, join(out, "Folienlink-Live.png"));
  await p.locator(".paper .slide-link").click();
  assert.equal(await paper().locator("[data-kind=table]").count(), 0);
  await p.getByTitle("Werkzeuge einblenden").click();
  await p.getByTitle("Live-Präsentation beenden").click();
  await p.locator(".studio.live").waitFor({state:"detached"});
  assert.equal(await p.getByRole("dialog",{name:"Live-Präsentation beenden",exact:true}).count(),0);
  await thumb(0).click({ button: "right" });
  await button("Als Vorlage speichern").click();
  await p.getByLabel("Vorlagenname").fill("Versuchsauftrag");
  await p.getByLabel("Kategorie (optional)").fill("Naturwissenschaften");
  await button("Speichern").click();
  if (await p.getByRole("dialog", { name: "Hinweis" }).count())
    await closeDialog("Hinweis");
  const template = (await docs()).find((d) => d.template);
  assert.ok(template);
  assert.equal(template.slides[0].items[0].link, undefined);
  await choose(dest.name);
  await templates();
  await p.waitForTimeout(450);
  await nativeScreenshot(app, join(out, "Vorlagenbibliothek.png"));
  await button("Einfügen").click();
  let copy = (await doc(dest.id)).slides[1];
  assert.equal(copy.items.length, s.items.length);
  assert.equal(copy.items[0].w, 562.5);
  assert.ok(
    copy.items.every(
      (i) => !template.slides[0].items.some((j) => j.id === i.id),
    ),
  );
  const bound = copy.items.find((it) => it.connection);
  assert.deepEqual(
    bound.connection.ends.map((e) => e.target),
    copy.items.filter((it) => it.group).map((it) => it.id),
  );
  const frame = p.frameLocator('.paper iframe[title="Kontrast"]');
  await framePress(p, frame.locator("#wechsel"));
  await frame.getByText("Dunkel", { exact: true }).waitFor();
  await paper().locator(".media-start").click();
  await p.waitForFunction(
    () => document.querySelector(".paper audio")?.currentTime > 0,
  );
  await p.waitForTimeout(450);
  await nativeScreenshot(app, join(out, "Vorlagenkopie-4zu3.png"));
  await paper().getByRole("cell").first().dblclick();
  await p.getByLabel("Zelltext", { exact: true }).fill("Eigene Auswertung");
  await p.getByLabel("Zelltext", { exact: true }).press("Enter");
  assert.deepEqual(
    (await docs()).find((d) => d.template),
    template,
  );
  await started();
  await app.close();
  await launch();
  const restored = (await doc(dest.id)).slides[1];
  assert.equal(
    restored.items.find((i) => i.table).table.cells[0][0].text,
    "Eigene Auswertung",
  );
  const lazy = await p.evaluate(async () =>
    (await window.folioDesktop.open(true)).workspace.entries.find(
      (e) => e.doc.template,
    ),
  );
  assert.ok(lazy.deferred && lazy.doc.slides[0].items.length === 0);
  await thumb(1).click();
  await templates();
  await p.getByText("Verwalten", { exact: true }).click();
  await button("Name und Kategorie").click();
  await p.getByLabel("Vorlagenname").fill("Labor");
  await p.getByLabel("Kategorie (optional)").fill("Praxis");
  await button("Speichern").click();
  assert.equal(
    (await docs()).find((d) => d.template).template.category,
    "Praxis",
  );
  await button("Aus aktueller Folie aktualisieren").click();
  await button("Aktualisieren").click();
  const updated = (await docs()).find((d) => d.template);
  assert.equal(updated.id, template.id);
  assert.equal(updated.width, dest.width);
  assert.equal(
    updated.slides[0].items.find((i) => i.table).table.cells[0][0].text,
    "Eigene Auswertung",
  );
  const backup = join(dir, "Sicherung");
  await mkdir(backup);
  await app.evaluate(({ dialog }, f) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
  }, backup);
  const saved = await p.evaluate(() => window.folioDesktop.manage("backup"));
  const files = await readdir(saved);
  let found = false;
  for (const f of files.filter((f) => f.endsWith(".folio"))) {
    const e = JSON.parse(await readFile(join(saved, f), "utf8"));
    if (
      e.id === updated.id &&
      e.name === "Labor" &&
      e.template?.category === "Praxis"
    )
      found = true;
  }
  assert.ok(found, "Vorlage fehlt in der Sicherung");
  for (const ref of [activity, audio])
    for (const [, digest] of (
      await resources.revision(join(saved, ".folio-apps"), ref.rev)
    ).files)
      await resources.verifyBlob(join(saved, ".folio-apps"), digest);
  await button("Löschen").click();
  await p
    .getByRole("dialog", { name: "Vorlage löschen?" })
    .getByRole("button", { name: "Löschen", exact: true })
    .click();
  assert.ok(!(await docs()).some((d) => d.template));
  assert.equal(
    (await doc(dest.id)).slides[1].items.find((i) => i.app?.rev === audio.rev)
      .kind,
    "audio",
  );
  assert.equal((await readdir(join(pool, "blobs"))).length, 2);
  console.log(
    "PASS Gestaltungsvorgaben und explizite Übertragung mit Undo. Stabiles Foliensprungziel. Vorlage aus Kontextmenü, andere Präsentation und 4:3, gekoppelte Formen, tatsächliche HTML-Interaktion und Wiedergabe einer 96-MiB-WAV, unabhängige Bearbeitung, Neustart, bedarfsgeladener Katalog, Umbenennen, Kategorie, Aktualisieren und Löschen ohne Auswirkung auf eingefügte Folien.",
  );
} finally {
  guard?.stdin.end();
  await app?.close().catch(() => {});
  await rm(dir, { recursive: true, force: true });
}
