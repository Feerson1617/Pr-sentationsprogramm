import {placeSelected} from "./direct-object.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { _electron } from "playwright-core";
import { blank, item, slide } from "../src/model.ts";
import { makeTable } from "../src/table.ts";
import { bind } from "../src/chart.ts";
import { bindStatistics, syncStatistics } from "../src/statistics.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";
import { inspectViews, inspectDerived } from "./feinschliff-ansicht.mjs";
import { cropFixture, cropChecks, importChecks } from "./feinschliff-material.mjs";
import { framePress } from "./frame-input.mjs";
import { exerciseValueSquare } from "./value-square-ui.mjs";

import {fixture,simulate} from "./unterrichtssimulation.mjs";
const mode = process.argv[2] || process.env.FOLIO_SCENARIO;
const bundle = process.env.FOLIO_APP,
  evidence = join(process.env.RUNNER_TEMP, "folio-evidence");
assert.ok(bundle?.endsWith("/Folio.app"));
const temp = await realpath(
  await mkdtemp(join(tmpdir(), "folio-konsolidierung-")),
);
const profile = join(temp, "profile"),
  root = join(temp, "Dokumente", "Folio-Materialbibliothek");
const home = join(temp, "home"),
  doc = blank("Unterricht – Konsolidierungsprüfung");
for (const dir of [
  profile,
  root,
  evidence,
  join(home, "Library/Application Support"),
])
  await mkdir(dir, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const raw = item("table", {
  id: "rohdaten",
  x: 25,
  y: 30,
  w: 610,
  h: 225,
  size: 22,
  table: makeTable(4, 3),
});
const rows = [
  ["Zeit (s)", "Pflanze A (g)", "Pflanze B (g)"],
  ["0", "2", ""],
  ["10", "4", "5"],
  ["20", "6", "fehlt"],
];
rows.forEach((row, r) =>
  row.forEach((v, c) => (raw.table.cells[r][c].text = v)),
);
const result = item("table", {
  id: "auswertung",
  x: 25,
  y: 380,
  w: 1230,
  h: 205,
  size: 21,
  statisticsSource: bindStatistics(raw, true, [1, 2]),
  table: makeTable(3, 7),
});
const graph = item("chart", {
  id: "verlauf",
  x: 685,
  y: 35,
  w: 530,
  h: 290,
  chart: bind(raw, "scatter", 0, [1, 2], 0, undefined, true),
});
const card = (id, html, x) =>
  item("shape", {
    id,
    shape: "round",
    html,
    x,
    y: 260,
    w: 280,
    h: 90,
    fill: "#d5e5d6",
    align: "center",
  });
const pageOne = doc.slides[0];
if(mode==="Bildausschnitt")cropFixture(doc);
pageOne.name = "Messung";
if (mode === "Biologie" || mode === "Sichtbarkeit")
  pageOne.items = [raw, graph, result];
if(mode==="Statistik"){
  pageOne.items=[raw,result];
  syncStatistics(doc);
  pageOne.items.push(item("chart",{id:"statdiagramm",x:685,y:35,w:530,h:290,chart:bind(result,"column",0,[1],0,undefined,true)}));
}
if(mode==="StatistikAnzeige"){
  const input=[
    ["Masse (mg)","Spur (g)","Teilchen"],
    ["2000","0,000000123456789","1234567890123"],
    ["2001","0,000000123456789","1234567890123"],
    ["","",""]
  ];
  input.forEach((row,r)=>row.forEach((v,c)=>raw.table.cells[r][c].text=v));
  raw.w=690;raw.h=190;raw.size=18;
  result.statisticsSource=bindStatistics(raw,true,[0,1,2]);
  result.y=255;result.h=205;result.size=18;
  pageOne.items=[raw,result];
  syncStatistics(doc);
  pageOne.items.push(item("chart",{id:"aenderung",x:735,y:9,w:510,h:222,chart:bind(result,"column",0,[5],0,undefined,false)}));
}
if (mode === "Sichtbarkeit") {
  raw.cover = true;
  pageOne.items.push(
    item("text", {
      x: 30,
      y: 600,
      w: 650,
      h: 70,
      html: "Arbeitsauftrag sichtbar",
    }),
  );
}
if (mode === "Geographie" || mode === "Tafel")
  pageOne.items = [
    card("regen", "Niederschlag", 180),
    card("boden", "Bodenfeuchte", 780),
  ];
if (mode === "Kamera")
  pageOne.items = [
    item("camera", { id: "kamera", x: 160, y: 80, w: 630, h: 460 }),
  ];
if (mode === "Tafel") for (const it of pageOne.items) it.group = "karten";
doc.slides.push(slide("Ausblick"));
if(mode==="Simulation")await fixture(doc,raw,graph);
syncStatistics(doc);
// A linked result from before the optional display marker existed.
if(mode==="StatistikAnzeige") for(const cell of result.table.cells.flat())delete cell.numberFormat;
await writeFile(join(root, "Unterricht.folio"), JSON.stringify(doc));
const oldFile = process.env.FOLIO_ALTDATEI;
if (mode === "Bibliothek" && oldFile) {
  await writeFile(join(root, "Altbestand.folio"), await readFile(oldFile));
}
let app,
  p,
  recording = false;
const shot = (name) => nativeScreenshot(app, join(evidence, name + ".png"));
const obj = (id) => p.locator('.paper [data-item="' + id + '"]');
const btn = (name, within = p) =>
  within.getByRole("button", { name, exact: true });
const title = (name, within = p) => within.getByTitle(name, { exact: true });
const nav = () => p.locator(".live-navigation");
const dlg = (name) => p.getByRole("dialog", { name, exact: true });
const action = async (name) => {
  await title(name, nav()).click();
};
const itemMenu = async (id) => {
  await obj(id).click({ button: "right", position: { x: 62, y: 30 } });
  return p.getByRole("menu", { name: "Kontextmenü", exact: true });
};
const lesson = async () => {
  assert.ok(await p.evaluate(() => window.folioFlushForClose()));
  return p.evaluate(
    async (id) => (await window.folioDesktop.project(id)).doc,
    doc.id,
  );
};
async function start(testProfile = profile, testRoot = root) {
  app = await _electron.launch({
    executablePath: join(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + testProfile, "--use-fake-device-for-media-stream"],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: join(temp, "Dokumente"),
    },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  p.on("pageerror", (error) => console.error("Renderer:", error.message));
  await p.locator(".paper").waitFor();
  assert.equal(
    await app.evaluate(({ app }) => app.getPath("userData")),
    testProfile,
  );
  assert.equal(
    await p.evaluate(async () => (await window.folioDesktop.open()).path),
    testRoot,
  );
}
async function live() {
  await btn("Live präsentieren").click();
  await nav().waitFor();
}
async function exit(choice) {
  await action("Live-Präsentation beenden");
  if (choice) {
    await dlg("Live-Präsentation beenden").waitFor();
    if (mode === "Geographie") await shot("Sitzungsende-Unterrichtsfassung");
    await btn(choice, dlg("Live-Präsentation beenden")).click();
  }
  if (choice === "Als Unterrichtsfassung speichern")
    await btn("Speichern", dlg("Unterrichtsfassung speichern")).click();
  await nav().waitFor({ state: "detached" });
}
async function typed(dialog, axis, value) {
  const block = dialog.locator(".reading-wheels").nth(axis);
  if (!(await block.getByRole("textbox").count()))
    await btn("Zahl eingeben", block).click();
  await block.getByRole("textbox").fill(value);
}
async function biology() {
  await live();
  await obj("verlauf").click({ position: { x: 20, y: 14 } });
  await p.locator('[data-quick-for="verlauf"]').click();
  await btn("Messwert hinzufügen").click();
  const dialog = dlg("Messwert hinzufügen");
  await dialog.getByLabel(/Y .* Nachkommastellen/).selectOption("0");
  assert.equal(await dialog.locator(".reading-wheels").last().locator(".wheel-comma").count(),0);
  await dialog.getByLabel("Messreihe", { exact: true }).selectOption("2");
  await typed(dialog, 0, "0");
  await typed(dialog, 1, "250");
  await dialog.getByLabel(/Y .*Einheit direkt wählen/).selectOption("mg");
  const target = dialog.getByLabel("Messzeile", { exact: true });
  assert.equal(await target.locator("option").count(), 2);
  await target.selectOption({ index: 1 });
  await shot("Biologie-1-freie-Messzelle");
  await btn("Übernehmen", dialog).click();
  await dialog.getByRole("status").filter({ hasText: "0,25" }).waitFor();
  await typed(dialog, 1, "-1234,5");
  await btn("Übernehmen", dialog).click();
  await typed(dialog, 1, "ungültig");
  assert.ok(await btn("Übernehmen", dialog).isDisabled());
  await btn("Fertig", dialog).click();
  assert.equal(
    await obj("rohdaten").locator('[data-cell="1-2"]').innerText(),
    "0,25",
  );
  assert.ok(await obj("rohdaten").locator('[data-cell="4-2"]').isVisible());
  await action("Rückgängig");
  assert.equal(await obj("rohdaten").locator('[data-cell="4-2"]').count(), 0);
  await p.keyboard.press("Meta+Shift+z");
  await obj("rohdaten").locator('[data-cell="4-2"]').waitFor();
  const cell = obj("rohdaten").locator('[data-cell="3-1"]');
  await cell.dblclick();
  const edit = p.getByRole("textbox", { name: "Zelltext" });
  await edit.fill("9");
  await edit.press("Enter");
  await obj("auswertung")
    .locator('[data-cell="1-4"]')
    .getByText("5", { exact: true })
    .waitFor();
  const menu = await itemMenu("rohdaten");
  await btn("Messwerte auswerten", menu).click();
  const stats = dlg("Messwerte auswerten");
  assert.ok(await stats.getByLabel(/Mit Rohdaten verknüpfen/).isChecked());
  await shot("Biologie-2-Auswertung");
  await btn("Auswertung auf Folie übernehmen", stats).click();
  await action("Rückgängig");
  await shot("Biologie-3-Rohdaten-und-Diagramm");
  await exit("Änderungen übernehmen");
  const saved = await lesson();
  const chart = saved.slides[0].items.find((it) => it.id === "verlauf").chart;
  assert.equal(chart.data[3][1], "9");
  assert.equal(chart.data[1][2], "0,25");
  if (recording) {
    await p.screencast.stop();
    recording = false;
  }
  await app.close();
  await start();
  assert.deepEqual(await lesson(), saved);
}
async function visibility() {
  await obj("rohdaten").locator('[data-cell="1-1"]').click();
  await shot("Editor-Sichtbarkeit");
  await live();
  assert.equal(await obj("verlauf").count(), 0);
  assert.equal(await obj("auswertung").count(), 0);
  await action("Werkzeuge einblenden");
  await action("Zur Folie wechseln");
  const picker=dlg("Zur Folie wechseln");
  assert.ok(await picker.locator(".slide-jump-preview").count());
  assert.equal(await picker.locator('[data-item="auswertung"],[data-item="verlauf"]').count(),0);
  await p.keyboard.press("Escape");
  await picker.waitFor({state:"detached"});
  const next = app.waitForEvent("window");
  await action("Referentenansicht öffnen");
  const ref = await next;
  await ref.getByText("Aktuelle Folie", { exact: true }).waitFor();
  assert.equal(
    await ref.locator('[data-item="auswertung"],[data-item="verlauf"]').count(),
    0,
  );
  await ref.screenshot({
    path: join(evidence, "Sichtbarkeit-Referentenansicht.png"),
  });
  await ref.close();
  await action("Werkzeuge ausblenden");
  await p.locator(".paper .reveal-eye").click();
  await obj("auswertung").waitFor();
  await obj("verlauf").waitFor();
  await action("Rückgängig");
  await obj("auswertung").waitFor({ state: "detached" });
  await shot("Sichtbarkeit-Projektion");
  await action("Werkzeuge einblenden");
  await action("Dateiausgabe");
  await btn("PDF exportieren").click();
  const pdf = dlg("Als PDF exportieren"),
    file = join(temp, "Schueler.pdf");
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
  }, file);
  await pdf.getByLabel("Fassung", { exact: true }).selectOption("student");
  await btn("Exportieren", pdf).click();
  let bytes;
  for (let i = 0; i < 100 && !bytes?.length; i++) {
    bytes = await readFile(file).catch(() => null);
    if (!bytes) await p.waitForTimeout(100);
  }
  assert.ok(bytes?.length);
  const text = execFileSync(process.env.PDFTOTEXT || "pdftotext", [file, "-"], {
    encoding: "utf8",
  });
  assert.match(text, /Arbeitsauftrag sichtbar/);
  assert.doesNotMatch(text, /Pflanze|Mittelwert|Messreihe/);
  await exit();
}
async function geography() {
  await live();
  async function connect(from, to) {
    const menu = await itemMenu(from);
    await btn("Mit bestehender Karte verbinden", menu).click();
    const d = dlg("Karten verbinden");
    await d.getByLabel("Zielkarte").selectOption(to);
    await btn("Pfeil einfügen", d).click();
  }
  await obj("regen").click();
  const handle=await p.locator('[data-relation-for="regen"]').boundingBox(),target=await obj("boden").boundingBox();
  await p.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
  await p.mouse.down();await p.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:10});await p.mouse.up();
  assert.equal(await p.locator(".paper [data-line]").count(),1);
  assert.equal(await p.locator(".paper [data-kind=shape]:not([data-line])").count(),2);
  await action("Rückgängig");
  await connect("regen", "boden");
  await connect("boden", "regen");
  const lines = p.locator(".paper [data-line]");
  assert.equal(await lines.count(), 2);
  const box = await obj("boden").boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 30, y - 85, { steps: 10 });
  await p.mouse.up();
  const c = await obj("boden").boundingBox();
  assert.ok(c.y < box.y - 50);
  await p.locator('[data-relation-for="regen"]').click();
  assert.equal(await lines.count(), 3);
  await shot("Geographie-Rueckkopplung");
  await action("Rückgängig");
  assert.equal(await lines.count(), 2);
  const menu = await itemMenu("boden");
  const cards = p.locator(".paper [data-kind=shape]:not([data-line])");
  await btn("Duplizieren", menu).click();
  assert.equal(await cards.count(), 3);
  await p.keyboard.press("Backspace");
  assert.equal(await cards.count(), 2);
  await action("Rückgängig");
  assert.equal(await cards.count(), 3);
  await exit("Als Unterrichtsfassung speichern");
  assert.equal((await lesson()).slides[0].items.length, 2);
}
async function library() {
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setContentSize(1000, 650),
  );
  await p.locator(".breadcrumb").click();
  const lib = dlg("Materialbibliothek");
  await lib
    .getByPlaceholder("Präsentationen suchen")
    .fill("Konsolidierungsprüfung");
  await title("Zugefügte Bilder", lib).click();
  await lib.getByText("Bilder hierher ziehen", { exact: false }).waitFor();
  await p.keyboard.press("Escape");
  await btn("Eigene Vorlagen", lib).click();
  await btn("Schließen", dlg("Eigene Folienvorlagen")).click();
  await shot("Bibliothek-Direktstart");
  await title("Direkt präsentieren", lib).click();
  await nav().waitFor();
  await p.keyboard.press("ArrowRight");
  await nav().getByText("2 / 2", { exact: true }).waitFor();
  await exit();
  await lib.waitFor();
  assert.equal(
    await lib.getByPlaceholder("Präsentationen suchen").inputValue(),
    "Konsolidierungsprüfung",
  );
  await title("Direkt präsentieren", lib).click();
  await nav().waitFor();
  await action("Werkzeuge einblenden");
  await action("Neue Folie");
  await exit("Änderungen verwerfen");
  await lib.waitFor();
  assert.equal((await lesson()).slides.length, 2);
  if (oldFile) {
    const old = JSON.parse(await readFile(oldFile, "utf8"));
    await lib.getByPlaceholder("Präsentationen suchen").fill(old.name);
    await title("Direkt präsentieren", lib).click();
    await nav().waitFor();
    await action("Nächste Folie");
    await shot("Bibliothek-Bestandsdatei");
    await exit();
    await lib.waitFor();
    const archived = await p.evaluate(
      async (id) => (await window.folioDesktop.project(id)).doc,
      old.id,
    );
    assert.equal(archived.slides.length, old.slides.length);
  }
}
async function berlinClock() {
  const display = p.locator(".paper time.wall-clock");
  const insert = async (panel) => {
    await title("Weitere Zeitwerkzeuge", panel).click();
    await btn("Uhrzeit").click();
    await display.waitFor();
    const real = new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin", hourCycle:"h23", hour:"2-digit", minute:"2-digit"
    });
    const text=await display.innerText();
    assert.ok([real.format(Date.now()), real.format(Date.now()-1000)].includes(text));
  };
  await insert(p);
  assert.equal(await p.getByLabel("Timername",{exact:true}).count(),0);
  const original=await display.boundingBox();
  await p.keyboard.press("Meta+z");
  await display.waitFor({state:"detached"});
  await p.keyboard.press("Meta+Shift+z");
  await display.waitFor();
  const saved=await lesson();
  assert.equal(saved.slides[0].items[0].wallClock,true);
  await shot("Uhrzeit-Editor");
  await live();
  await display.waitFor();
  const drag = async (r,dx,dy) => {
    await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
    await p.mouse.down();
    await p.mouse.move(r.x+r.width/2+dx,r.y+r.height/2+dy,{steps:7});
    await p.mouse.up();
    await p.waitForTimeout(100);
  };
  const b=await display.boundingBox();
  await drag(b,83,56);
  const moved=await display.boundingBox();
  assert.ok(Math.abs(moved.x-b.x-83)<3.5 && Math.abs(moved.y-b.y-56)<3.5);
  await drag(await p.locator('.paper [data-grip="se"]').boundingBox(),87,36);
  const enlarged=await display.boundingBox();
  assert.ok(enlarged.width>moved.width+40);
  await action("Nächste Folie");
  await display.waitFor({state:"detached"});
  await action("Werkzeuge einblenden");
  await insert(p.locator(".live-insert-panel"));
  await action("Vorherige Folie");
  await p.waitForTimeout(250);
  await shot("Uhrzeit-Live");
  // Only the disposable renderer sees the simulated instants.
  for(const [stamp,expected] of [
    ["2026-03-29T00:59:59Z","01:59"],["2026-03-29T01:00:00Z","03:00"],
    ["2026-10-25T00:59:59Z","02:59"],["2026-10-25T01:00:00Z","02:00"]
  ]){
    await p.clock.setFixedTime(new Date(stamp));
    await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await display.filter({hasText:expected}).waitFor();
    const r=await display.boundingBox();
    for(const k of ["x","y","width","height"]) assert.ok(Math.abs(r[k]-enlarged[k])<0.5,k);
    console.log("Simulierte UTC-Zeit",stamp,"Berlin",expected,"Geometrie unverändert");
  }
  await p.clock.setFixedTime(new Date());
  await exit("Änderungen verwerfen");
  assert.deepEqual((await lesson()).slides,saved.slides);
  const restored=await display.boundingBox();
  assert.ok(Math.abs(restored.width-original.width)<0.5);
}
async function clocks() {
  await live();
  await action("Werkzeuge einblenden");
  const panel = p.locator(".live-insert-panel");
  await title("Countdown hinzufügen", panel).click();
  await shot("Zeitwerkzeuge-Einfuegepalette");
  await title("Weitere Zeitwerkzeuge", panel).click();
  await btn("Stoppuhr").click();
  await btn("Einfügen", dlg("Stoppuhr")).click();
  const frame = p.frameLocator('iframe[title="Stoppuhr"]');
  await framePress(p, btn("Start", frame));
  await action("Nächste Folie");
  await p
    .locator(".paper [data-item][data-kind=app]")
    .waitFor({ state: "detached" });
  await action("Vorherige Folie");
  await btn("Pause", frame).waitFor();
  await framePress(p, btn("Pause", frame));
  assert.notEqual(await frame.locator("output").innerText(), "00:00.0");
  await action("Nächste Folie");
  await title("Weitere Zeitwerkzeuge", panel).click();
  await btn("Arbeitsphasen").click();
  const d = dlg("Arbeitsphasen");
  await d.getByLabel("Einfügen", { exact: true }).selectOption("temporary");
  await btn("Einfügen", d).click();
  const phases = p.frameLocator('iframe[title="Arbeitsphasen"]');
  await phases.locator("#p0").fill("Beobachten");
  await phases.getByLabel("Sozialform Phase 1").selectOption("Partnerarbeit");
  await framePress(p, btn("Start", phases));
  await phases.getByText(/Beobachten · Partnerarbeit/).waitFor();
  await action("Vorherige Folie");
  await phases.getByText(/Beobachten · Partnerarbeit/).waitFor();
  await action("Nächste Folie");
  await shot("Zeitwerkzeuge-Phase");
  await framePress(p, btn("Pause", phases));
  await framePress(p, btn("Zurücksetzen", phases));
  await exit();
  assert.equal((await lesson()).slides.flatMap((sl) => sl.items).length, 0);
}
async function camera() {
  await live();
  await app.evaluate(({ dialog }) => {
    let response = 0;
    dialog.showMessageBox = async () => ({ response: response++ ? 1 : 0 });
  });
  const cam = obj("kamera");
  await title("Livebild starten", cam).click();
  await cam.getByRole("status").filter({ hasText: "abgelehnt" }).waitFor();
  assert.equal(await cam.locator("video").evaluate((v) => v.srcObject), null);
  await action("Nächste Folie");
  await action("Vorherige Folie");
  await title("Livebild starten", cam).click();
  await title("Bild einfrieren", cam).waitFor();
  // Force the optional sensor response to arrive after the initial canvas.
  // Inspect the actual command lifecycle, without relying on a sleep in the test.
  await cam.evaluate(el=>{
    window.ImageCapture=class {
      async getPhotoCapabilities(){
        window.delayedSensor=true;
        await new Promise(resolve=>setTimeout(resolve,300));
        return {};
      }
    };
    const track=el.querySelector("video").srcObject.getVideoTracks()[0];
    window.earlyEdits=[];
    const observer=new MutationObserver(()=>{
      if(track.readyState==="ended"){observer.disconnect();return}
      if(el.querySelector('[title="Standbild drehen"],[title="Als Bild übernehmen"]'))window.earlyEdits.push(track.readyState);
    });
    observer.observe(el,{childList:true,subtree:true,attributes:true});
  });
  await title("Bild einfrieren", cam).click();
  await title("Standbild drehen", cam).click();
  assert.ok(await p.evaluate(()=>window.delayedSensor));
  assert.deepEqual(await p.evaluate(()=>window.earlyEdits),[]);
  await title("Kamera und Bildausschnitt", cam).click();
  await cam.getByLabel("Vergrößerung").fill("2");
  await cam.getByLabel("Ausschnitt horizontal").fill("75");
  await title("Kamera und Bildausschnitt", cam).click();
  const pixels = await cam.locator("canvas").evaluate((el) => el.toDataURL());
  const menu = await itemMenu("kamera");
  await btn("Standbild im Materialvergleich zeigen", menu).click();
  const material = dlg("Schülerergebnisse");
  await material.locator("[data-material-result]").waitFor();
  const src = await material
    .locator(".material-result-preview img")
    .first()
    .getAttribute("src");
  assert.equal(src, pixels);
  await material
    .getByLabel("Schülerdateien")
    .setInputFiles("tests/fixtures/worksheet-source.docx");
  await material.locator("[data-material-result]").nth(1).waitFor();
  await shot("Kamera-Standbild-und-Arbeitsblatt");
  await btn("Schließen", material).click();
  await exit();
  assert.equal(Object.keys((await lesson()).media).length, 0);
}
async function interruptions() {
  await live();
  await action("Werkzeuge einblenden");
  const input = p.getByLabel("Materialdateien einfügen",{exact:true});
  const blob = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 50;
    return canvas.toDataURL().split(",")[1];
  });
  // Delay only decoding in this isolated renderer so leaving and returning to the
  // same slide can reliably happen before the genuine PNG finishes importing.
  await p.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      HTMLImageElement.prototype.decode = decode;
      await new Promise((resolve) => (window.completeImport = resolve));
      await decode.call(this);
    };
  });
  await input.setInputFiles({
    name: "Synthetisch.png",
    mimeType: "image/png",
    buffer: Buffer.from(blob, "base64"),
  });
  await p.waitForFunction(() => typeof window.completeImport === "function");
  await action("Nächste Folie");
  await action("Vorherige Folie");
  await p.evaluate(() => window.completeImport());
  await p.waitForTimeout(150);
  assert.equal(await p.locator(".paper [data-item]").count(), 0);
  await input.setInputFiles({
    name: "VERTRAULICH.heic",
    mimeType: "image/heic",
    buffer: Buffer.from("invalid"),
  });
  const notice = dlg("Hinweis");
  await notice.waitFor();
  assert.doesNotMatch(await notice.innerText(), /VERTRAULICH|\/Users\//);
  await notice
    .getByRole("button", { name: "Schließen", exact: true })
    .last()
    .click();
  await action("Dateiausgabe");
  await btn("PDF exportieren").click();
  await btn("Abbrechen", dlg("Als PDF exportieren")).click();
  // Selecting a directory as the output file forces a real, local write
  // failure without changing any file permissions or touching personal data.
  for (const [command, extension] of [
    ["PDF exportieren", "pdf"],
    ["Projekt exportieren", "folio"],
  ]) {
    const target = join(temp, "VERTRAULICH." + extension);
    await mkdir(target);
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, target);
    await action("Dateiausgabe");
    await btn(command).click();
    if (extension === "pdf")
      await btn("Exportieren", dlg("Als PDF exportieren")).click();
    await notice.waitFor();
    assert.doesNotMatch(await notice.innerText(), /VERTRAULICH|\.tmp|EISDIR|ENOTDIR|\/Users\//);
    if (extension === "pdf") await shot("Dateiausgabe-Schreibfehler");
    await notice.getByRole("button", { name: "Schließen", exact: true }).last().click();
  }
  // Simulate a system that refuses a second presentation window.
  await p.evaluate(() => {
    window.open = () => null;
  });
  await action("Referentenansicht öffnen");
  await notice.waitFor();
  await notice
    .getByRole("button", { name: "Schließen", exact: true })
    .last()
    .click();
  await action("Nächste Folie");
  await exit();
  assert.equal((await lesson()).slides.flatMap((sl) => sl.items).length, 0);
}
async function board() {
  await live();
  await action("Werkzeuge einblenden");
  await action("Tafelansicht");
  await title("Ansicht vergrößern").click();
  await p.keyboard.press("Escape");
  await action("Tafel");
  const palette = p.getByRole("toolbar", { name: "Tafelwerkzeuge" }),
    paper = p.locator(".paper");
  await title("Präsentationsfarben und persönliche Farben", palette).click();
  const color = palette.getByRole("button", { name: /^Stiftfarbe #/ }).first();
  await color.click();
  const layer = p.getByLabel("Tafeleingabe");
  const viewport = await p.evaluate(() => ({ w: innerWidth, h: innerHeight })),
    r = await layer.boundingBox();
  const x = Math.max(50, r.x + 60),
    y = Math.max(80, r.y + 170);
  assert.ok(x + 110 < viewport.w && y + 35 < viewport.h);
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + 110, y + 35, { steps: 10 });
  await p.mouse.up();
  const stroke = paper.locator("[data-kind=ink]");
  await stroke.waitFor();
  await shot("Tafel-Zoom-und-Farben");
  await title("Tafel · Rückgängig", palette).click();
  await stroke.waitFor({ state: "detached" });
  await title("Tafel · Wiederholen", palette).click();
  await stroke.waitFor();
  await title("Auswählen", palette).click();
  await action("Werkzeuge einblenden");
  await action("Zur Gesamtansicht");
  const before = await obj("regen").boundingBox(),
    other = await obj("boden").boundingBox();
  const cx = before.x + before.width / 2,
    cy = before.y + before.height / 2;
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  await p.mouse.move(cx + 28, cy - 30, { steps: 8 });
  await p.mouse.up();
  const a = await obj("regen").boundingBox(),
    b = await obj("boden").boundingBox();
  assert.ok(a.x > before.x + 10);
  assert.ok(Math.abs(a.x - before.x - (b.x - other.x)) < 2);
  await action("Rückgängig");
  await exit("Änderungen verwerfen");
}
async function preparedPhases() {
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setContentSize(1280,800));
  await title("Weitere Zeitwerkzeuge").click();
  await btn("Arbeitsphasen").click();
  const prepare=btn("Arbeitsphasen vorbereiten");
  await prepare.waitFor();
  const originalPlan=(await lesson()).slides[0].items[0].phasePlan;
  await prepare.click();
  const form=dlg("Arbeitsphasen vorbereiten");
  await form.getByLabel("Name Phase 1",{exact:true}).fill("Messwerte erfassen");
  await form.getByLabel("Dauer Phase 1",{exact:true}).fill("7");
  await form.getByLabel("Sozialform Phase 1",{exact:true}).selectOption("Partnerarbeit");
  await form.getByLabel("Name Phase 2",{exact:true}).fill("Ergebnisse sichern");
  await form.getByLabel("Dauer Phase 2",{exact:true}).fill("4");
  await form.getByLabel("Sozialform Phase 2",{exact:true}).selectOption("Plenum");
  await btn("Phase 3 entfernen",form).click();
  await form.getByLabel("Eigene Phasenfarbe",{exact:true}).fill("#245bb0");
  const sound=form.getByLabel("Signalton am Phasenende");
  await sound.check();
  const track=await sound.boundingBox();
  assert.ok(track && track.width>=24 && track.width<=40 && track.height<track.width,
    "Der Signalschalter behält im Planungsdialog die kompakte Schalterform.");
  assert.match(await form.innerText(),/11 min/);
  await shot("Arbeitsphasen-Vorbereitung");
  await btn("Plan übernehmen",form).click();
  const saved=await lesson(),widget=saved.slides[0].items.find(i=>i.app?.entry==="arbeitsphasen.html");
  assert.deepEqual(widget.phasePlan,{version:1,phases:[{name:"Messwerte erfassen",minutes:7,form:"Partnerarbeit"},{name:"Ergebnisse sichern",minutes:4,form:"Plenum"}],color:"#245bb0",sound:true});
  assert.equal(Object.keys(widget.phasePlan).length,4);
  await prepare.click();
  await form.getByLabel("Name Phase 1",{exact:true}).fill("Verworfen");
  await btn("Abbrechen",form).click();
  assert.deepEqual((await lesson()).slides[0].items[0].phasePlan,widget.phasePlan);
  await p.locator(".paper").focus();
  await p.keyboard.press("Meta+z");
  assert.deepEqual((await lesson()).slides[0].items[0].phasePlan,originalPlan);
  await p.keyboard.press("Meta+Shift+z");
  assert.deepEqual((await lesson()).slides[0].items[0].phasePlan,widget.phasePlan);
  await obj(widget.id).locator(".app-grip").click({button:"right"});
  await btn("Duplizieren",p.getByRole("menu",{name:"Kontextmenü"})).click();
  const copies=(await lesson()).slides[0].items;
  assert.equal(copies.length,2);
  assert.notEqual(copies[1].id,widget.id);
  assert.deepEqual(copies[1].phasePlan,widget.phasePlan);
  await p.keyboard.press("Meta+z");
  assert.equal((await lesson()).slides[0].items.length,1);
  const portable=join(temp,"Phasenplan.folio");
  await app.evaluate(({dialog},f)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:f});},portable);
  await title("Mehr").click();await btn("Projekt exportieren").click();
  let exported;
  for(let n=0;n<80&&!exported;n++){
    if(await readFile(portable).then(()=>true,()=>false))exported=JSON.parse(execFileSync("/usr/bin/unzip",["-p",portable,"project.json"]));
    else await p.waitForTimeout(100);
  }
  assert.deepEqual(exported.slides[0].items[0].phasePlan,widget.phasePlan);
  assert.ok(execFileSync("/usr/bin/unzip",["-Z1",portable],{encoding:"utf8"}).includes("revisions/"+widget.app.rev));
  if(recording){await p.screencast.stop();recording=false;}
  await app.close();
  const importProfile=join(temp,"Importprofil"),importRoot=join(temp,"Importbibliothek");
  await mkdir(importProfile);await mkdir(importRoot);
  await writeFile(join(importProfile,"material.json"),JSON.stringify({root:importRoot}));
  await start(importProfile,importRoot);
  await p.locator(".breadcrumb").click();
  const library=dlg("Materialbibliothek");
  await library.locator('input[accept=".folio,application/json"]').setInputFiles(portable);
  await btn(doc.name+" öffnen",library).click();
  await library.waitFor({state:"detached"});
  assert.deepEqual((await lesson()).slides[0].items[0].phasePlan,widget.phasePlan);
  if(process.env.FOLIO_DEMO){
    await p.screencast.start({path:join(evidence,"VorbereitetePhasen-Live.webm"),size:{width:1000,height:650}});
    recording=true;
  }
  await live();
  const iframe=p.locator('iframe[title="Arbeitsphasen"]'),frame=p.frameLocator('iframe[title="Arbeitsphasen"]');
  await iframe.waitFor();
  assert.match(await iframe.getAttribute("src"),/^folio-app:\/\/[^/]+\/arbeitsphasen\.html#folio-phase=/);
  await frame.locator("#p0").waitFor({state:"attached"});
  assert.ok(await frame.locator("#settings").isHidden());
  await frame.getByText(/Bereit · Messwerte erfassen/).waitFor();
  assert.equal(await frame.locator("#p0").inputValue(),"Messwerte erfassen");
  assert.equal(await frame.locator("#m0").inputValue(),"7");
  assert.equal(await frame.locator("#form0").inputValue(),"Partnerarbeit");
  assert.equal(await frame.locator("#accent").inputValue(),"#245bb0");
  assert.equal(await frame.locator("#time").innerText(),"07:00");
  assert.match(await frame.locator("#readyPlan").innerText(),/Ergebnisse sichern · Plenum · 4 min/);
  await shot("Arbeitsphasen-Bereit");
  await framePress(p,btn("Start",frame));
  await frame.locator("#phase").filter({hasText:/Messwerte erfassen · Partnerarbeit/}).waitFor();
  await action("Nächste Folie");await action("Vorherige Folie");
  await btn("Pause",frame).waitFor();
  await frame.getByText(/^06:\d{2}$/).waitFor();
  await shot("Arbeitsphasen-Laufend");
  await framePress(p,btn("Pause",frame));
  await shot("Arbeitsphasen-Live");
  await framePress(p,btn("Weiter",frame));
  // Advance the clock only. The widget interval, oscillator and output remain real.
  await app.evaluate(({BrowserWindow})=>{
    globalThis.phaseAudio=false;
    BrowserWindow.getAllWindows()[0].webContents.on("audio-state-changed",(event)=>{if(event.audible)globalThis.phaseAudio=true;});
  });
  const iframeUrl=await iframe.getAttribute("src");
  const active=p.frames().find(f=>f.url()===iframeUrl);
  await active.evaluate(()=>{const now=Date.now.bind(Date); Date.now=()=>now()+8*60000;});
  await frame.getByText(/Zeit abgelaufen/).waitFor();
  assert.ok(await btn("Start",frame).isDisabled());
  await framePress(p,btn("Nächste Phase",frame));
  assert.equal(await frame.locator("#time").innerText(),"04:00");
  await framePress(p,btn("Start",frame));
  await active.evaluate(()=>{const now=Date.now.bind(Date); Date.now=()=>now()+5*60000;});
  await frame.getByText("Alle Phasen abgeschlossen.").waitFor();
  await framePress(p,btn("Zurücksetzen",frame));
  assert.equal(await frame.locator("#time").innerText(),"07:00");
  await framePress(p,btn("Phasen bearbeiten",frame));
  const phaseBounds=await iframe.boundingBox();
  await frame.locator("#p0").fill("Nur diese Sitzung");
  // Wait for the keyboard before testing the next real hit. Otherwise the
  // click can win the race with the focus message from the guest.
  await p.locator("[data-board-keyboard].expanded").waitFor();
  assert.deepEqual(await iframe.boundingBox(),phaseBounds,"Das Phasenfenster bleibt bei Texteingabe stehen");
  const widths=await p.locator("[data-board-keyboard].expanded button").evaluateAll(keys=>keys.map(k=>k.getBoundingClientRect().width));
  if(await p.evaluate(()=>innerWidth>=1024)) assert.ok(widths.length && Math.min(...widths)>=44,"Tasten bleiben mindestens 44 px breit");
  await shot("Arbeitsphasen-Tasten");
  await framePress(p,frame.locator("summary"));
  await frame.locator("#accent").fill("#ffffff");
  assert.equal(await frame.locator("#start").evaluate(e=>getComputedStyle(e).color),"rgb(0, 0, 0)");
  assert.notEqual(await frame.locator("#time").evaluate(e=>getComputedStyle(e).color),"rgb(255, 255, 255)");
  assert.ok(await app.evaluate(()=>globalThis.phaseAudio),"Chromium muss die Phasenend-Signalausgabe als hörbar melden");
  await exit();
  assert.deepEqual((await lesson()).slides[0].items.find(i=>i.id===widget.id).phasePlan,widget.phasePlan);
  await live();
  await btn("Start",frame).waitFor();
  assert.equal(await frame.locator("#time").innerText(),"07:00");
  await exit();
}
async function reimport(file){
  if(recording){await p.screencast.stop();recording=false;}
  await app.close();
  const next=join(temp,"NeuesProfil"),folder=join(temp,"NeueBibliothek");
  await mkdir(next);await mkdir(folder);
  await writeFile(join(next,"material.json"),JSON.stringify({root:folder}));
  await start(next,folder);
  await p.locator(".breadcrumb").click();
  const library=dlg("Materialbibliothek");
  await library.locator('input[accept=".folio,application/json"]').setInputFiles(file);
  await btn(doc.name+" öffnen",library).click();
  await library.waitFor({state:"detached"});
}
async function exportFile(file,format){
  await app.evaluate(({dialog},f)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:f});},file);
  await title("Mehr").click();
  if(format){
    await btn("PDF exportieren").click();
    const pdf=dlg("Als PDF exportieren");
    await pdf.getByLabel("Seitenlayout").selectOption(format);
    await btn("Exportieren",pdf).click();
  }else await btn("Projekt exportieren").click();
  for(let n=0;n<150;n++){
    const bytes=await readFile(file).catch(()=>null);
    if(bytes?.length)return bytes;
    await p.waitForTimeout(100);
  }
  throw Error("Dateiausgabe fehlt");
}
async function roundedStatistics(){
  const cell=(id,rc)=>obj(id).locator('[data-cell="'+rc+'"]');
  const rawText="0,000000123456789";
  async function check(id){
    assert.equal(await cell("rohdaten","1-1").innerText(),rawText);
    assert.equal(await cell(id,"1-5").innerText(),"0,05");
    assert.equal(await cell(id,"2-4").innerText(),"1,23457E-7");
    assert.equal(await cell(id,"3-2").innerText(),"1,23457E12");
  }
  await check("auswertung");
  await shot("Statistik-Anzeige-und-Rohwerte");
  await p.locator(".breadcrumb").click();
  const lib=dlg("Materialbibliothek"),preview=lib.locator(".lib-preview");
  await preview.waitFor();
  assert.equal(await preview.locator(".value-plus,textarea,.table-edge").count(),0);
  assert.match(await preview.innerText(),/1,23457E-7/);
  await shot("Statistik-Bibliothek");
  await btn("Schließen",lib).click();
  await live();await check("auswertung");await shot("Statistik-Live");
  await btn("Messwerte auswerten",await itemMenu("rohdaten")).click();
  const dialog=dlg("Messwerte auswerten");
  await dialog.locator("summary").click();
  assert.match(await dialog.innerText(),/2000 → letzter gültiger Wert 2001/);
  await dialog.getByLabel(/Mit Rohdaten verknüpfen/).uncheck();
  await shot("Statistik-Momentaufnahme");
  await btn("Auswertung auf Folie übernehmen",dialog).click();
  await exit("Änderungen übernehmen");
  const saved=await lesson();
  const snapshot=saved.slides[0].items.find(i=>i.kind==="table"&&!i.statisticsSource&&i.id!=="rohdaten");
  assert.ok(snapshot);
  await check(snapshot.id);
  assert.ok(snapshot.y>=result.y+result.h,"Die neue Momentaufnahme lässt die verknüpfte Tabelle frei");
  assert.deepEqual(await obj(snapshot.id).locator("[data-cell]").evaluateAll(nodes=>nodes.filter(n=>n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1).map(n=>n.textContent)),[]);
  await shot("Statistik-Verknuepfung-und-Momentaufnahme");
  for(const layout of ["1","2","4"]){
    const file=join(temp,"Zahlen-"+layout+".pdf");
    const pdf=await exportFile(file,layout);
    const text=execFileSync(process.env.PDFTOTEXT||"pdftotext",[file,"-"],{encoding:"utf8"}).replace(/\s+/g,"");
    for(const value of ["0,05","1,23457E-7","1,23457E12",rawText])assert.ok(text.includes(value),value+" in PDF "+layout+" "+text);
    if(process.env.FOLIO_DEMO)await writeFile(join(evidence,"Statistik-"+layout+".pdf"),pdf);
  }
  const file=join(temp,"Statistik.folio");
  const out=JSON.parse(await exportFile(file));
  for(const id of ["auswertung",snapshot.id]){
    const data=out.slides[0].items.find(i=>i.id===id).table.cells;
    assert.equal(data[2][4].numberFormat,"statistics");
    assert.equal(Number(data[2][4].text.replace(",",".")),1.23456789e-7);
  }
  assert.equal(out.slides[0].items.find(i=>i.id==="aenderung").chart.data[1][1],"0,05");
  await reimport(file);
  await check("auswertung");await check(snapshot.id);
  console.log("PASS Anzeige und Rohdaten, Diagramm, ältere verknüpfte Tabelle, neue Momentaufnahme, Projektimport, PDF und beide Handouts");
}
async function values(){
  const methods=p.locator('.method-koffer[data-insert-group="methods"]');
  if(!await methods.isVisible())await title("Seitenleiste einblenden").click();
  await methods.locator("summary").click();
  assert.deepEqual(await methods.locator(".method-choice").evaluateAll(buttons=>buttons.map(b=>b.closest("[data-method]").dataset.method)),
    ["square","triangle","relations","balance","position","living","life","sort","matrix"]);
  assert.equal(await p.locator(".live-primary-tools button.tool").count(),6);
  await shot("Methodenkoffer-Editor");
  await methods.getByTitle("Wertequadrat einfügen",{exact:true}).click();
  const editorBoard=p.locator(".paper [data-value-board]");
  await editorBoard.waitFor();
  await p.locator('.paper [data-kind="valueSquare"] .app-grip').click();
  assert.ok(await methods.isVisible());
  await p.locator(".paper").focus();await p.keyboard.press("Meta+z");
  await editorBoard.waitFor({state:"detached"});
  if(await methods.getAttribute("open")!==null)await methods.locator("summary").click();
  await live();
  await action("Werkzeuge einblenden");
  const id=await exerciseValueSquare(p,shot);
  await exit("Änderungen übernehmen");
  const saved=await lesson();
  const items=saved.slides.flatMap(s=>s.items),board=items.find(i=>i.id===id);
  assert.equal(board.kind,"valueSquare");
  assert.equal(board.valueSquare.positions.length,12);
  assert.equal(board.valueSquare.positions[0].name,"Naturschutzverband");
  assert.equal(board.valueSquare.positions[0].color,"#b28705");
  assert.ok(board.valueSquare.positions.every(p=>!p.hatch));
  assert.equal(items.filter(i=>i.kind==="valueLegend"&&i.valueSource===id).length,1);
  const legend=items.find(i=>i.kind==="valueLegend"&&i.valueSource===id);
  const geometry=i=>[i.x,i.y,i.w,i.h];
  const stored=async key=>(await lesson()).slides.flatMap(sl=>sl.items).find(i=>i.id===key);
  await obj(legend.id).locator(".app-grip").click();
  await placeSelected(p,legend.x+45,legend.y+20,legend.w+45,legend.h+30);
  const moved=await stored(legend.id);
  assert.ok(moved.x>legend.x+20&&moved.y>legend.y+8&&moved.w>legend.w+15&&moved.h>legend.h+10);
  assert.deepEqual(geometry(await stored(id)),geometry(board));
  await obj(id).locator(".app-grip").click();
  await placeSelected(p,board.x+12,board.y+8,board.w-35,board.h-25);
  assert.deepEqual(geometry(await stored(legend.id)),geometry(moved));
  await p.keyboard.press("Meta+d");
  const pair=(await lesson()).slides.flatMap(sl=>sl.items);
  const copy=pair.find(i=>i.kind==="valueSquare"&&i.id!==id);
  assert.deepEqual(copy.valueSquare,board.valueSquare);
  assert.ok(pair.some(i=>i.kind==="valueLegend"&&i.valueSource===copy.id));
  await p.keyboard.press("Meta+z");assert.equal(await stored(copy.id),undefined);
  await p.keyboard.press("Meta+Shift+z");assert.ok(await stored(copy.id));
  await p.keyboard.press("Meta+z");
  // Keep the enlarged legend on the left without obscuring the axis
  // caption in the exported specimen.
  await obj(legend.id).locator(".app-grip").click();
  await placeSelected(p,4,legend.y+20,moved.w,moved.h);
  const arranged=await stored(legend.id);
  assert.ok(arranged.x+arranged.w<=(await stored(id)).x);
  const project=join(temp,"Werte.folio");
  const saveTo=file=>app.evaluate(({dialog},f)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:f});},file);
  const waitFile=async file=>{for(let n=0;n<150;n++){const bytes=await readFile(file).catch(()=>null);if(bytes?.length)return bytes;await p.waitForTimeout(100);}throw Error("Ausgabedatei fehlt");};
  await saveTo(project);await title("Mehr").click();await btn("Projekt exportieren").click();
  const exported=JSON.parse(await waitFile(project)).slides.flatMap(sl=>sl.items);
  assert.deepEqual(exported.find(i=>i.id===id).valueSquare,board.valueSquare);
  assert.equal(exported.find(i=>i.id===legend.id).valueSource,id);
  await live();
  await obj(id).locator("[data-value-group]").first().waitFor({state:"attached"});
  assert.ok(await obj(id).locator("[data-value-segment] path[data-value-contour]").count()>0);
  assert.equal(await obj(id).locator("[data-value-group]").count(),12);
  const axis=obj(id).getByLabel("Linkes Achsenende",{exact:true});
  await axis.fill("Verwerfen");await axis.press("Enter");
  await exit("Änderungen verwerfen");
  assert.equal((await stored(id)).valueSquare.axes.left,"Mehr Schutz");
  await live();
  const m=await itemMenu(id);await btn("Zu Beginn verdecken",m).click();
  await obj(id).waitFor({state:"detached"});
  await obj(legend.id).waitFor({state:"detached"});
  await action("Werkzeuge einblenden");
  for(const edition of ["student","full"]){
    await action("Dateiausgabe");await btn("PDF exportieren").click();
    const pdf=dlg("Als PDF exportieren"),dest=join(temp,edition+".pdf");
    assert.equal(await pdf.getByLabel("Fassung").inputValue(),"student");await pdf.getByLabel("Fassung").selectOption(edition);
    await saveTo(dest);await btn("Exportieren",pdf).click();await waitFile(dest);
    const text=execFileSync(process.env.PDFTOTEXT||"pdftotext",[dest,"-"],{encoding:"utf8"});
    if(process.env.FOLIO_DEMO)await writeFile(join(evidence,"Wertequadrat-"+edition+".pdf"),await readFile(dest));
    if(edition==="student")assert.doesNotMatch(text,/Naturschutzverband|Mehr Schutz/);else {assert.match(text,/Naturschutzverband/);assert.match(text,/Mehr Schutz/);}
    assert.doesNotMatch(text,/Gruppen erfasst|Schraffur|antippen/);
  }
  await exit("Änderungen verwerfen");
  if(recording){await p.screencast.stop();recording=false;}
  await app.close();await start();await obj(id).waitFor();
  assert.deepEqual((await stored(id)).valueSquare,board.valueSquare);
  assert.equal((await stored(legend.id)).valueSource,id);
  await reimport(project);
  assert.deepEqual((await stored(id)).valueSquare,board.valueSquare);
  assert.equal((await stored(legend.id)).valueSource,id);
  await p.locator(".breadcrumb").click();
  const preview=dlg("Materialbibliothek").locator(".lib-preview").filter({has:p.locator("[data-value-board]")});
  await preview.waitFor();
  assert.equal(await preview.locator(".value-plus,.value-inline-name,.value-axis-hit").count(),0);
  assert.equal(await preview.locator("[data-value-group]").count(),12);
  assert.equal(await preview.locator("[data-value-segment]").count(),4);
  await shot("Wertequadrat-Bibliothek");

}
async function widgetKeyboard() {
  const keys=p.locator("[data-board-keyboard]");
  const key=async label=>btn(label,keys).click();
  const press=async el=>framePress(p,el);
  await title("Weitere Zeitwerkzeuge").click();
  await btn("Arbeitsphasen").click();
  await btn("Arbeitsphasen vorbereiten").waitFor();
  await live();
  const iframe=p.locator('iframe[title="Arbeitsphasen"]');
  const phase=iframe.contentFrame();
  await press(phase.locator("#editPlan"));
  const before=await iframe.boundingBox();
  const first=phase.locator("#p0");
  await press(first);
  await p.keyboard.press("Meta+a");
  await key("a");
  await key("b");
  await key("c");
  assert.equal(await first.inputValue(),"abc");
  await first.evaluate(el=>el.setSelectionRange(1,2));
  await key("x");
  assert.equal(await first.inputValue(),"axc");
  await shot("Tastatur-Phasen");
  await key("Tastatur ausblenden");
  const minutes=phase.locator("#m0");
  await press(minutes);
  await p.keyboard.press("Meta+a");
  await key("7");
  assert.equal(await minutes.inputValue(),"7");
  assert.equal(await first.inputValue(),"axc");
  assert.equal(await btn("a",keys).count(),0);
  await key("Eingabetaste");
  await keys.waitFor({state:"detached"});
  assert.deepEqual(await iframe.boundingBox(),before);
  await exit();
  const group=p.locator('[data-insert-group="class"]');
  await group.locator('summary').click();
  await group.getByTitle("Namens- und Gruppenauswahl einfügen").click();
  const names=p.frameLocator('iframe[title="Namens- und Gruppenauswahl"]').locator("#names");
  await press(names);
  await key("Tastatur einblenden");
  await key("z");
  assert.equal(await names.inputValue(),"z");
  await key("Rücktaste");
  await key("Tastatur ausblenden");
  await live();
  await press(names);
  await key("a");await key("Eingabetaste");await key("b");
  assert.equal(await names.inputValue(),"a\nb");
  await shot("Tastatur-Gruppen");
  await key("Rücktaste");
  assert.equal(await names.inputValue(),"a\n");
  await key("Eingabe rückgängig");
  assert.equal(await names.inputValue(),"a\nb");
  console.log("PASS Namensliste, Phasentext, Auswahl, Minuten, Löschen, Undo und feste Rahmenmaße");
}

const scenarios = {
  Simulation:()=>simulate({p,app,btn,title,action,obj,dlg,typed,live,exit,lesson,evidence,shot}),
  Gasttastatur: widgetKeyboard,
  Wertequadrat: values,
  StatistikAnzeige: roundedStatistics,
  Ansichten:()=>inspectViews({p,app,shot,live,action,btn,dlg,exit}),
  Statistik:()=>inspectDerived({p,live,action,itemMenu,obj,btn,dlg,shot,exit}),
  Bildausschnitt:()=>cropChecks({p,app,shot,live,action,itemMenu,obj,btn,dlg,lesson,temp}),
  Materialimport:()=>importChecks({p,app,shot,live,action,btn,dlg,temp,doc}),
  VorbereitetePhasen: preparedPhases,
  Biologie: biology,
  Sichtbarkeit: visibility,
  Geographie: geography,
  Bibliothek: library,
  Uhrzeit: berlinClock,
  Zeitwerkzeuge: clocks,
  Kamera: camera,
  Tafel: board,
  Abbruch: interruptions,
};
try {
  assert.ok(scenarios[mode]);
  await start();
  if (process.env.FOLIO_DEMO) {
    await p.screencast.start({
      path: join(evidence, mode + ".webm"),
      size: { width: 1000, height: 650 },
    });
    recording = true;
  }
  await scenarios[mode]();
  console.log("PASS natives Szenario", mode);
} catch (error) {
  console.error(
    "Szenario",
    mode,
    await p
      ?.locator("dialog[open]")
      .allInnerTexts()
      .catch(() => []),
  );
  if (app && p) await shot("Diagnose-" + mode).catch(() => {});
  throw error;
} finally {
  if (recording) await p.screencast.stop().catch(() => {});
  await app?.close();
  await rm(temp, { recursive: true, force: true });
}
