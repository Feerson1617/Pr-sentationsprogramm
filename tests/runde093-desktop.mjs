import { execFileSync } from "node:child_process";
import { _electron } from "playwright-core";
import { recordWindow } from "./record-window.mjs";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
import { emptyChart, bind } from "../src/chart.ts";
import { makeTable, pasteCells } from "../src/table.ts";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde093", phase),
  prof = await mkdtemp(join(tmpdir(), "folio-093-")),
  root = join(prof, "Material");
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(prof, "material.json"), JSON.stringify({ root }));
const d = blank("Messdaten im Unterricht"),
  tab = (id, tsv) =>
    item("table", {
      id,
      x: 40,
      y: 50,
      w: 420,
      h: 160,
      size: 18,
      table: pasteCells(makeTable(1, 1), 0, 0, tsv),
    }),
  ch = (id, c) =>
    item("chart", { id, x: 560, y: 50, w: 610, h: 390, chart: c }),
  data = "Zeit (min)\tA (g)\tB (g)\n0\t1\t2\n1\t2\t3";
const cats = emptyChart("line");
cats.xScale = "category";
cats.title = "Altersgruppen";
cats.data = [
  ["Altersgruppe", "Anzahl"],
  ["10-19", "4"],
  ["20-29", "7"],
  ["30-39", "3"],
];
d.slides[0].items = [ch("alter", cats)];
const s1 = slide("Versuch"),
  s2 = slide("Verknüpfte Auswahl"),
  s3 = slide("Freie Auswahl");
s1.items = [
  tab("versuch", "Zeit (min)\tA (g)\tB (g)\n0\t1\tfehlt\n1\t2\tfehlt"),
];
const t = tab("quelle", data),
  c = bind(t, "line", 0, [1, 2], 0, undefined, true);
c.visibleSeries = [1];
s2.items = [t, ch("gebunden", c)];
s3.items = [
  ch("frei", {
    ...emptyChart("line"),
    data: data.split("\n").map((x) => x.split("\t")),
    visibleSeries: [1],
  }),
];
d.slides.push(s1, s2, s3);
const notes = slide("Notizen ohne Messwerte");
notes.items = [
  tab("notizen", "Zeit (min)\tNotizen\t\n0\tKontrolle\t\n1\t22\t"),
];
d.slides.push(notes);
await writeFile(join(root, "Unterricht.folio"), JSON.stringify(d));
let app, p, stop;
const launch = async () => {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + prof],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await p.locator(".paper").waitFor();
};
const obj = (id) => p.locator('.paper [data-item="' + id + '"]'),
  btn = (name) => p.getByRole("button", { name, exact: true }),
  goto = async (n) => p.locator(".thumb").nth(n).click(),
  panel = () => p.getByRole("menu", { name: "Diagrammdaten" }),
  snap = async (name) => p.screenshot({ path: join(out, name + ".png") }),
  series = (id, k) => obj(id).locator('[data-series="' + k + '"] circle'),
  flush = () =>
    p.evaluate(async () => {
      if (!(await window.folioFlushForClose()))
        throw Error("Speicherung fehlgeschlagen");
      const w = (await window.folioDesktop.open()).workspace;
      return w.entries.find((e) => e.doc.id === w.active).doc;
    });
try {
  await launch();
  await goto(0);
  await obj("alter").waitFor();
  if (!before) stop = await recordWindow(app, join(out, "Nachkorrektur.webm"));
  console.log("092-08 native Messpunkte", await series("alter", 0).count());
  assert.equal(await series("alter", 0).count(), before ? 0 : 3);
  await snap("Altersgruppen");
  if (!before) await p.waitForTimeout(1000);
  await goto(1);
  const cell = (r, k) =>
    obj("versuch").locator('[data-cell="' + r + "-" + k + '"]');
  await cell(1, 0).click();
  await btn("Diagramm aus Tabelle").click();
  await p.getByTitle("Liniendiagramm", { exact: true }).click();
  const map = p.getByRole("menu", { name: "Daten zuordnen" });
  await p.locator(".paper [data-kind=chart]").or(map).first().waitFor();
  if (await map.count()) {
    console.log("092-09 Zuordnung X", await map.locator("select").inputValue());
    assert.equal(await map.locator("select").inputValue(), before ? "2" : "0");
    await snap("Zuordnung");
    if (before) await p.keyboard.press("Escape");
    else await btn("Diagramm erstellen").click();
  } else assert.ok(!before);
  if (!before) {
    const c = (await flush()).slides[1].items.find((o) => o.chart).chart;
    assert.deepEqual(c.data[0], ["Zeit (min)", "A (g)", "B (g)"]);
    const pts = p.locator('.paper [data-series="1"] circle');
    assert.equal(await pts.count(), 0);
    await btn("Live präsentieren").click();
    await p.locator(".studio.live").waitFor();
    await cell(1, 2).dblclick();
    await cell(1, 2).locator("textarea").fill("0");
    await p.keyboard.press("Enter");
    await pts.first().waitFor();
    assert.equal(await pts.count(), 1);
    await snap("Messwert-Live");
    await p.waitForTimeout(1100);
    await p.getByTitle("Live-Präsentation beenden").click();
    await btn("Änderungen übernehmen").click();
    await p.locator(".studio.editor").waitFor();
    console.log(
      "092-09 Zeit als X, A und B gebunden, späterer Nullwert in Live sichtbar.",
    );
  }
  await goto(2);
  if (!before) {
    const header = obj("quelle").locator('[data-cell="0-2"]');
    await header.dblclick();
    await header.locator("textarea").fill("B (kg)");
    await p.keyboard.press("Enter");
    await series("gebunden", 0).first().waitFor();
    assert.equal(await series("gebunden", 1).count(), 0);
    assert.match(
      await obj("gebunden").locator('[data-field="selection"]').textContent(),
      /1 von 2 Reihen · g/,
    );
    await snap("Einheitenwechsel");
    await p.waitForTimeout(850);
    await p.keyboard.press("Meta+z");
    await series("gebunden", 1).first().waitFor();
    console.log(
      "Geänderte Einheit bei expliziter Auswahl zeigt kompatible Reihe. Undo stellt B wieder her.",
    );
  }
  await obj("quelle").locator('[data-cell="1-2"]').click();
  await btn("Spalte 3 auswählen").click();
  await btn("Löschen").click();
  const verify = async (id, expected) => {
    const a = await series(id, 0).count();
    console.log(id, "verbleibende Punkte", a);
    assert.equal(a, expected);
  };
  await verify("gebunden", before ? 0 : 2);
  await snap("Restliche-Reihe");
  if (!before) await p.waitForTimeout(1100);
  if (!before) {
    await p.keyboard.press("Meta+z");
    await series("gebunden", 1).first().waitFor();
    assert.equal(await series("gebunden", 0).count(), 0);
    await p.keyboard.press("Meta+Shift+z");
    await verify("gebunden", 2);
  }
  await goto(3);
  await obj("frei").dblclick();
  await panel().getByLabel("Messzeile 1, Spalte 3").click();
  await panel().getByTitle("Datenreihe entfernen").click();
  await panel().getByTitle("Datenbearbeitung schließen").click();
  await verify("frei", before ? 0 : 2);
  if (!before) {
    await p.keyboard.press("Meta+z");
    await series("frei", 1).first().waitFor();
    await p.keyboard.press("Meta+Shift+z");
    await verify("frei", 2);
    const saved = await flush();
    await obj("frei").dblclick();
    await panel().getByLabel("Messzeile 1, Spalte 2").fill("88");
    await panel().getByTitle("Datenbearbeitung schließen").click();
    await flush();
    const key = await p.evaluate(async (id) => {
      for (const r of await window.folioDesktop.versions(id)) {
        const d = await window.folioDesktop.recover(id, r.key);
        const c = d.slides[3].items[0].chart;
        if (c.data[0].length === 2 && c.data[1][1] === "1") return r.key;
      }
    }, saved.id);
    assert.ok(key, "Früherer Stand mit verbleibender Reihe verfügbar");
    if (stop) {
      const end = stop;
      stop = null;
      await end();
    }
    await app.close();
    app = null;
    await launch();
    for (const [n, id] of [
      [2, "gebunden"],
      [3, "frei"],
    ]) {
      await goto(n);
      await verify(id, 2);
    }
    await btn("Materialbibliothek").click();
    await p.getByTitle("Projektaktionen").first().click();
    await btn("Früheren Stand öffnen").click();
    await p.getByLabel("Gesicherter Stand").selectOption(key);
    await btn("Als Kopie öffnen").click();
    await p
      .locator(".crumb-doc")
      .filter({ hasText: "Wiederherstellung" })
      .waitFor();
    const recovered = await flush();
    assert.notEqual(recovered.id, saved.id);
    for (const [n, id] of [
      [2, "gebunden"],
      [3, "frei"],
    ]) {
      assert.deepEqual(
        recovered.slides[n].items.at(-1).chart.data,
        saved.slides[n].items.at(-1).chart.data,
      );
      await goto(n);
      await verify(id, 2);
    }
    const orig = await p.evaluate(
      async (id) =>
        (await window.folioDesktop.open()).workspace.entries.find(
          (e) => e.doc.id === id,
        ).doc,
      saved.id,
    );
    assert.equal(orig.slides[3].items[0].chart.data[1][1], "88");
    await snap("Wiederhergestellte-Reihe");
    await goto(4);
    await obj("notizen").locator('[data-cell="1-0"]').click();
    await btn("Diagramm aus Tabelle").click();
    await p.getByTitle("Liniendiagramm", { exact: true }).click();
    const currentMap = p.getByRole("menu", { name: "Daten zuordnen" });
    await currentMap.waitFor();
    assert.equal(await currentMap.locator("select").inputValue(), "0");
    assert.equal(await btn("Diagramm erstellen").isDisabled(), true);
    assert.equal(
      await currentMap.getByLabel("Notizen", { exact: true }).isChecked(),
      false,
    );
    await snap("Keine-Messspalten");
    await p.keyboard.press("Escape");
    console.log("Notizen und leere Spalte bleiben ohne Messreihe ungewählt.");
    const pdf = join(out, "Unterricht.pdf");
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, pdf);
    await p.getByTitle("Mehr", { exact: true }).click();
    await btn("PDF exportieren").click();
    await btn("Exportieren").click();
    for (
      let i = 0;
      i < 120 &&
      !(await readFile(pdf).then(
        () => true,
        () => false,
      ));
      i++
    )
      await p.waitForTimeout(100);
    const text = execFileSync(
      "python3",
      [
        "-c",
        "import sys,pymupdf; d=pymupdf.open(sys.argv[1]); print(d[0].get_text()); assert len(d[0].get_drawings())>0",
        pdf,
      ],
      { encoding: "utf8" },
    );
    for (const label of ["10-19", "20-29", "30-39"])
      assert.ok(text.includes(label));
    console.log(
      "Alle drei Altersklassen stehen als durchsuchbarer Text im nativen Vektor-PDF.",
    );
    console.log(
      "Native Undo/Redo, erneuter Prozessstart und gespeicherter Versionsstand für beide Diagrammquellen bestätigt.",
    );
  }
} finally {
  if (stop) await stop().catch(() => {});
  await app?.close();
  await rm(prof, { recursive: true, force: true });
}
