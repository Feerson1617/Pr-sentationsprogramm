import { _electron } from "playwright-core";
import { recordWindow } from "./record-window.mjs";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
import { makeTable, pasteCells } from "../src/table.ts";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde094", phase),
  prof = await mkdtemp(join(tmpdir(), "folio-rollen-")),
  root = join(prof, "Material");
const cases = [
  ["Gruppennummern", "Gruppe\tZeit (s)\n1\t12\n2\t15", "Säulendiagramm", 0, 1],
  [
    "Gruppenbezeichnungen",
    "Gruppe\tZeit (s)\nA\t12\nB\t15",
    "Balkendiagramm",
    0,
    1,
  ],
  [
    "Probennummern",
    "Dauer (s)\tProbe\n8\t1\n10\t2\n9\t10",
    "Liniendiagramm",
    1,
    0,
  ],
  ["Ortsvergleich", "Dauer (min)\tOrt\n4\tA\n6\tB", "Säulendiagramm", 1, 0],
  ["Probennamen", "Probe\tStrecke (m)\nA\t1\nB\t2", "Balkendiagramm", 0, 1],
  [
    "Zeitreihe",
    "A (g)\tNotizen\tZeit (min)\tB (g)\n2\tnahe am Rand\t0\tfehlt\n4\t\t1,5\t#NV\n6\t\t10\t–",
    "Punktdiagramm",
    2,
    0,
  ],
  [
    "Mehrdeutig",
    "Masse (g)\tTemperatur (°C)\n3\t12\n4\t15",
    "Liniendiagramm",
    0,
    1,
  ],
  ["Textgruppen in XY", "Ort\tDauer (min)\nA\t4\nB\t6", "Punktdiagramm", 0, 1],
  [
    "XY mit Kennung",
    "Gruppe\tB (g)\tZeit (s)\n1\tfehlt\t0\n2\t#NV\t10",
    "Punktdiagramm",
    2,
    1,
  ],
];
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(prof, "material.json"), JSON.stringify({ root }));
const d = blank("Spaltenrollen im Unterricht");
d.slides = cases.map(([name, tsv], i) => {
  const s = slide(name);
  s.items = [
    item("table", {
      id: "t" + i,
      x: 35,
      y: 70,
      w: 425,
      h: 180,
      size: 17,
      table: pasteCells(makeTable(1, 1), 0, 0, tsv),
    }),
  ];
  return s;
});
await writeFile(join(root, "Unterricht.folio"), JSON.stringify(d));
const app = await _electron.launch({
  executablePath: resolve(bundle, "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + prof],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
let stop;
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await p.locator(".paper").waitFor();
  const btn = (name) => p.getByRole("button", { name, exact: true }),
    snap = (n) => p.screenshot({ path: join(out, n + ".png") });
  if (!before) stop = await recordWindow(app, join(out, "Spaltenrollen.webm"));
  for (const [i, [name, tsv, type, x, y]] of cases.entries()) {
    if (before && i > 1) break;
    await p.locator(".thumb").nth(i).click();
    await p
      .locator('.paper [data-item="t' + i + '"] [data-cell="1-0"]')
      .click();
    await btn("Diagramm aus Tabelle").click();
    await p.getByTitle(type, { exact: true }).click();
    const map = p.getByRole("menu", { name: "Daten zuordnen" }),
      svg = p.locator(".paper svg[data-chart-type]");
    await map.or(svg).first().waitFor();
    const dialog = await map.isVisible(),
      rows = tsv.split("\n").map((v) => v.split("\t"));
    console.log(name, type, dialog ? "Zuordnung" : "direkt in zwei Klicks");
    if (dialog) {
      const val = Number(await map.locator("select").inputValue());
      console.log("X-Vorauswahl", val, rows[0][val]);
      assert.equal(val, before ? 1 : x);
      await snap(name + "-Zuordnung");
      if (!before && i === 7)
        assert.ok(
          await map
            .getByText(/Textkategorien ergeben keine Punkte/)
            .isVisible(),
        );
      if (before || i === 7) {
        await p.keyboard.press("Escape");
        continue;
      }
      await btn("Diagramm erstellen").click();
    }
    if (!before) assert.equal(dialog, i >= 6);
    await svg.waitFor();
    const val = await p.evaluate(async (i) => {
      if (!(await window.folioFlushForClose()))
        throw Error("Speicherung fehlgeschlagen");
      const w = (await window.folioDesktop.open()).workspace;
      return w.entries
        .find((e) => e.doc.id === w.active)
        .doc.slides[i].items.find((o) => o.chart).chart;
    }, i);
    const hints = await svg.locator("[data-series] title").allTextContents();
    console.log("Reihenfolge", val.data[0], "gezeichnete Werte", hints);
    const xx = before ? 1 : x,
      yy = before ? 0 : y;
    assert.equal(val.data[0][0], rows[0][xx]);
    assert.equal(val.data[0][1], rows[0][yy]);
    if (i === 8) {
      assert.deepEqual(val.data[0], ["Zeit (s)", "B (g)"]);
      assert.deepEqual(hints, []);
      assert.equal(await svg.locator("[data-series] circle").count(), 0);
    } else
      for (const r of rows.slice(1))
        assert.ok(
          hints.includes(rows[0][yy] + " · " + r[xx] + " · " + r[yy]),
          JSON.stringify(hints),
        );
    if (!before && [2, 5].includes(i)) {
      const pos = await svg
        .locator('[data-series="0"] circle')
        .evaluateAll((a) => a.map((e) => Number(e.getAttribute("cx"))));
      const ratio = (pos[1] - pos[0]) / (pos[2] - pos[0]);
      assert.ok(Math.abs(ratio - (i === 2 ? 0.5 : 0.15)) < 1e-6);
      console.log("Mittlerer X-Abstand", ratio);
      if (i === 5) {
        assert.equal(await svg.locator('[data-series="1"] circle').count(), 0);
        assert.deepEqual(val.data[0], ["Zeit (min)", "A (g)", "B (g)"]);
      }
    }
    await snap(name);
    if (!before) await p.waitForTimeout(500);
  }
  if (!before) {
    const end = stop;
    stop = null;
    await end();
    const pdf = join(out, "Spaltenrollen.pdf");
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
    const txt = execFileSync(
      "python3",
      [
        "-c",
        "import sys,pymupdf;d=pymupdf.open(sys.argv[1]);assert len(d)==int(sys.argv[2]) and len(d[0].get_drawings())>0;print(d[0].get_text());",
        pdf,
        String(cases.length),
      ],
      { encoding: "utf8" },
    );
    assert.ok(txt.includes("Zeit (s)") && txt.includes("Gruppe"));
    console.log(
      "Nativer PDF-Export mit durchsuchbaren Beschriftungen bestätigt.",
    );
  }
} finally {
  if (stop) await stop().catch(() => {});
  await app.close();
  await rm(prof, { recursive: true, force: true });
}
