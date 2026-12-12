import { _electron } from "playwright-core";
import { recordWindow } from "./record-window.mjs";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { blank, item, slide } from "../src/model.ts";
import { makeTable, pasteCells } from "../src/table.ts";
import { emptyChart } from "../src/chart.ts";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde092", phase),
  prof = await mkdtemp(join(tmpdir(), "folio-versuch-")),
  root = join(prof, "Material");
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(prof, "material.json"), JSON.stringify({ root }));
const d = blank("Gruppenversuch"),
  s = d.slides[0],
  cat = slide("Kategorien"),
  bars = slide("Reihenauswahl"),
  cc = emptyChart("line");
cc.data = [
  ["Gruppe", "Wert (g)"],
  ["Kontrolle", "2"],
  ["1", "4"],
  ["2", "6"],
];
const t = (id, tsv, props) =>
  item("table", {
    id,
    x: 40,
    y: 70,
    w: 480,
    h: 190,
    size: 16,
    table: pasteCells(makeTable(1, 1), 0, 0, tsv),
    ...props,
  });
s.items = [t("quelle", "Zeit (min)\tProbe A (g)\tProbe B (g)\n0\t1\t\n1\t2\t")];
cat.items = [
  item("chart", { id: "mixed", chart: cc, x: 670, y: 100, w: 420, h: 210 }),
  t("unklar", "Kontrolle\tnicht gemessen\n1\t2\n2\t3"),
];
const many = emptyChart("bar");
many.title = "Messwerte";
many.data = [
  [
    "Zeit (min)",
    ...Array.from({ length: 63 }, (_, i) => "Reihe " + (i + 1) + " (g)"),
  ],
  ["0", ...Array(63).fill("-1")],
  ["1,5", ...Array(63).fill("0")],
  ["10", ...Array(63).fill("2")],
];
bars.items = [
  {
    ...item("chart", {
      id: "viele",
      chart: many,
      x: 80,
      y: 55,
      w: 760,
      h: 452,
    }),
    h: 452,
  },
];
d.slides.push(cat, bars);
await writeFile(join(root, "Gruppenversuch.folio"), JSON.stringify(d));
let app, end;
try {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + prof],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const obj = (id) => p.locator('.paper [data-item="' + id + '"]'),
    thumb = (i) => p.locator(".thumb").nth(i),
    btn = (n) => p.getByRole("button", { name: n, exact: true }),
    snap = (n) => p.screenshot({ path: join(out, n + ".png") }),
    panel = p.getByRole("menu", { name: "Diagrammdaten" }),
    m = p.getByRole("menu", { name: "Daten zuordnen" }),
    plots = p.locator(".paper [data-kind=chart]"),
    cell = (r, c) => obj("quelle").locator('[data-cell="' + r + "-" + c + '"]'),
    saved = () =>
      p.evaluate(async () => {
        if (!(await window.folioFlushForClose()))
          throw Error("Speicherung fehlgeschlagen");
        const w = (await window.folioDesktop.open()).workspace;
        return w.live?.doc ?? w.entries.find((e) => e.doc.id === w.active).doc;
      });
  await cell(0, 0).waitFor();
  await thumb(2).click();
  const svg = obj("viele").locator("svg[data-chart-type]"),
    neg = await svg
      .locator("rect")
      .evaluateAll(
        (els) =>
          els.filter(
            (e) =>
              +e.getAttribute("height") < 0 || +e.getAttribute("width") < 0,
          ).length,
      );
  console.log("091-11 Negative Rechteckmaße", neg);
  assert.equal(neg > 0, before);
  await snap("Viele-Reihen");
  if (!before) {
    await obj("viele").dblclick();
    await panel.getByText("Reihen auswählen", { exact: true }).click();
    await panel.getByLabel("Reihe 63 (g)", { exact: true }).check();
    await panel.getByTitle("Datenbearbeitung schließen").click();
    assert.ok(await svg.locator('[data-series="62"]').count());
  }
  await thumb(1).click();
  const rows = await obj("mixed")
    .locator("[data-series] circle")
    .evaluateAll((els) => els.map((e) => +e.dataset.row));
  console.log("091-12 Gezeichnete Kategorien", rows);
  assert.deepEqual(rows, before ? [1, 2] : [0, 1, 2]);
  await obj("unklar").locator('[data-cell="1-0"]').click();
  await btn("Diagramm aus Tabelle").click();
  await p.getByTitle("Liniendiagramm", { exact: true }).click();
  await p.waitForTimeout(100);
  assert.equal(await m.count(), before ? 0 : 1);
  console.log("091-13 Zuordnung", await m.count());
  if (!before) {
    assert.ok(!(await m.getByLabel("Erste Zeile als Überschrift").isChecked()));
    await snap("Kopfzeile");
    await p.keyboard.press("Escape");
  }
  await thumb(0).click();
  await btn("Live präsentieren").click();
  const live = p.locator(".studio.live"),
    yes = btn("Trotzdem präsentieren");
  await live.or(yes).first().waitFor();
  if (await yes.isVisible()) await yes.click();
  await live.waitFor();
  if (!before) end = await recordWindow(app, join(out, "Gruppenversuch.webm"));
  const pick = async (type) => {
    await cell(1, 0).click();
    await btn("Diagramm aus Tabelle").click();
    await p.getByTitle(type, { exact: true }).click();
  };
  await pick("Liniendiagramm");
  const line = plots
    .filter({ has: p.locator("svg[data-chart-type=line]") })
    .first();
  await line.waitFor();
  let chart = (await saved()).slides[0].items.find((o) => o.chart).chart;
  console.log("091-14 Verknüpfte Spalten", chart.data[0]);
  assert.equal(chart.source.series.length, before ? 1 : 2);
  if (before) {
    await snap("Vorbereitete-Reihe");
  } else {
    await p.waitForTimeout(700);
    await pick("Punktdiagramm");
    await p.waitForTimeout(650);
    const charts = () => p.locator(".paper [data-kind=chart]");
    assert.equal(await charts().count(), 2);
    await btn("Werkzeuge einblenden").click();const second=charts().last();await second.click();
    const drag=async(l,dx,dy)=>{const b=await l.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:10});await p.mouse.up();};
    const geom=()=>second.evaluate(e=>[parseFloat(e.style.top),parseFloat(e.style.width)]);
    const [top,width]=await geom(),scale=(await second.boundingBox()).width/width;
    await drag(second,0,320*scale);assert.ok((await geom())[0]-top>270);
    await drag(p.locator('.paper [data-grip="e"]'),-25*scale,0);assert.ok((await geom())[1]<width-10);
    await btn("Werkzeuge ausblenden").click();console.log("Zweites Diagramm während der Präsentation verschoben und direkt verkleinert. Beide Diagramme bleiben sichtbar.");

    const edit = async (r, c, v) => {
      await cell(r, c).dblclick();
      await cell(r, c).locator("textarea").fill(v);
      await p.keyboard.press("Enter");
      await p.waitForTimeout(650);
    };
    await edit(1, 2, "3,5");
    await edit(2, 2, "5");
    const points = () => charts().locator('[data-series="1"] circle');
    assert.equal(await points().count(), 4);
    await p.keyboard.press("Meta+z");
    assert.equal(await points().count(), 2);
    await p.keyboard.press("Meta+Shift+z");
    assert.equal(await points().count(), 4);
    await snap("Live-Schuelerwerte");
    await edit(0, 2, "Probe B (kg)");
    const note = charts().locator('[data-field="selection"]');
    assert.equal(await note.count(), 2);
    assert.match(await note.first().textContent(), /1 von 2.*g/);
    await snap("Live-Einheitenwechsel");
    await p.waitForTimeout(700);
    await charts().last().click({button:"right"});
    await btn("Diagrammdaten bearbeiten").click();
    await panel.getByLabel("Einheit der Wertachse").selectOption("kg");
    await panel.getByTitle("Datenbearbeitung schließen").click();
    assert.match(await note.last().textContent(), /kg/);
    assert.equal(await points().count(), 2);
    await p.keyboard.press("Meta+z");
    assert.equal(await points().count(), 0);
    await p.keyboard.press("Meta+Shift+z");
    assert.equal(await points().count(), 2);
    if (end) {
      await p.waitForTimeout(700);
      const stop = end;
      end = null;
      await stop();
    }
    await p.getByTitle("Live-Präsentation beenden").click();
    await btn("Änderungen übernehmen").click();
    await p.locator(".studio.editor").waitFor();
    await saved();
    const pdf = join(out, "Gruppenversuch.pdf");
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, pdf);
    await p.getByTitle("Mehr", { exact: true }).click();
    await btn("PDF exportieren").click();
    await btn("Exportieren").click();
    for (
      let i = 0;
      i < 100 &&
      !(await readFile(pdf).then(
        () => true,
        () => false,
      ));
      i++
    )
      await p.waitForTimeout(100);
    const txt = execFileSync(
      "python3",
      [
        "-c",
        "import sys,pymupdf;d=pymupdf.open(sys.argv[1]);s=d[0].get_text();print(s);assert '1 von 2' in s and 'kg' in s and len(d[0].get_drawings())>6 and not d[0].get_images()",
        pdf,
      ],
      { encoding: "utf8" },
    );
    console.log("Suchbares Vektor-PDF", txt);
  }
} finally {
  if (end) await end().catch((err) => console.error("Aufnahme", err));
  await app?.close();
  await rm(prof, { recursive: true, force: true });
}
