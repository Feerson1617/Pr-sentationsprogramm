import { _electron } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { blank, item } from "../src/model.ts";
import { makeTable, pasteCells } from "../src/table.ts";
import { bind, suggest } from "../src/chart.ts";
const prepared = process.argv.includes("--vorbereitete-reihe"),
  col = prepared ? 2 : 1;
const dir = await mkdtemp(join(tmpdir(), "folio-neustart-")),
  root = join(dir, "Material"),
  out = resolve(
    process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde091",
    "nachher",
  ),
  bundle = resolve(process.argv[2], "Contents/MacOS/Folio");
let app;
try {
  await mkdir(root);
  await mkdir(out, { recursive: true });
  await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
  const doc = blank("Messung"),
    t = item("table", {
      x: 10,
      y: 15,
      w: 360,
      h: 190,
      table: pasteCells(
        makeTable(1, 1),
        0,
        0,
        prepared
          ? "Zeit (min)\tProbe A (g)\tProbe B (g)\n0\t1\t\n10\t20\t"
          : "Zeit (min)\tWeg (m)\n0\t1\n10\t20",
      ),
    }),
    chart = item("chart", {
      x: 560,
      y: 160,
      w: 420,
      h: 220,
      chart: bind(
        t,
        "line",
        0,
        prepared
          ? suggest(t.table, [0, 1, 2], [0, 1, 2], "line").mapping.series
          : [1],
        0,
        undefined,
        true,
      ),
    });
  doc.slides[0].items = [t, chart];
  if (prepared)
    doc.slides[0].items.push(
      item("chart", {
        x: 45,
        y: 422,
        w: 420,
        h: 210,
        chart: bind(t, "scatter", 0, [1, 2], 0, undefined, true),
      }),
    );
  await writeFile(join(root, "Messung.folio"), JSON.stringify(doc));
  const launch = async () => {
    app = await _electron.launch({
      executablePath: bundle,
      args: ["--user-data-dir=" + dir],
      env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
    });
    const p = await app.firstWindow();
    p.setDefaultTimeout(7500);
    await p.locator(".paper [data-kind=chart]").first().waitFor();
    return p;
  };
  let p = await launch();
  const figures = () => p.locator(".paper [data-kind=chart]").first(),
    panel = () => p.getByRole("menu", { name: "Diagrammdaten" });
  const save = () =>
    p.evaluate(async () => {
      if (!(await window.folioFlushForClose()))
        throw Error("Speicherung fehlgeschlagen");
      const w = (await window.folioDesktop.open()).workspace;
      return w.entries.find((e) => e.doc.id === w.active).doc;
    });
  async function change(v) {
    await figures().dblclick();
    await panel()
      .getByLabel("Messzeile 1, Spalte " + (col + 1))
      .fill(v);
    await panel().getByTitle("Datenbearbeitung schließen").click();
    return await save();
  }
  await change("11,25");
  const expected = await change("31,5");
  const original = expected.slides[0].items[1].chart;
  await app.close();
  app = null;
  p = await launch();
  let live = await save();
  assert.deepEqual(live.slides[0].items[1].chart, original);
  assert.equal(live.slides[0].items[0].table.cells[1][col].text, "31,5");
  console.log(
    "Nach vollständigem Beenden und erneutem Start dieselbe aktive Präsentation, Tabellenbindung und gespeicherter Messwert 31,5.",
  );
  const key = await p.evaluate(
    async ({ id, col }) => {
      for (const rev of await window.folioDesktop.versions(id)) {
        const d = await window.folioDesktop.recover(id, rev.key);
        if (d.slides[0].items[1].chart.data[1][col] === "11,25") return rev.key;
      }
    },
    { id: doc.id, col },
  );
  assert.ok(key);
  await p
    .getByRole("button", { name: "Materialbibliothek", exact: true })
    .click();
  await p.getByTitle("Projektaktionen").first().click();
  await p.getByRole("button", { name: "Früheren Stand öffnen" }).click();
  await p.getByLabel("Gesicherter Stand").selectOption(key);
  await p.getByRole("button", { name: "Als Kopie öffnen" }).click();
  await p
    .locator(".crumb-doc")
    .filter({ hasText: "Wiederherstellung" })
    .waitFor();
  live = await save();
  assert.notEqual(live.id, doc.id);
  assert.equal(live.slides[0].items[1].chart.source.table, t.id);
  assert.equal(live.slides[0].items[1].chart.data[1][col], "11,25");
  const modified = await change("42");
  if (prepared) {
    assert.equal(modified.slides[0].items[2].chart.data[1][col], "42");
    assert.equal(modified.slides[0].items[1].chart.data[2][col], "");
    console.log(
      "Beide Diagramme der wiederhergestellten Kopie bleiben mit der vorbereiteten Reihe verbunden. Ungefüllte Zelle bleibt leer.",
    );
  }
  assert.equal(modified.slides[0].items[0].table.cells[1][col].text, "42");
  const stored = await p.evaluate(async (id) => {
    const w = (await window.folioDesktop.open()).workspace;
    return w.entries.find((e) => e.doc.id === id).doc;
  }, doc.id);
  assert.equal(stored.slides[0].items[1].chart.data[1][col], "31,5");
  await p.screenshot({ path: join(out, "Wiederherstellung.png") });
  console.log(
    "Früheren Stand 11,25 über die native Bibliothek als Kopie geöffnet und neu bearbeitet. Die wiederhergestellte Bindung folgt der Eingabe; das Ausgangsprojekt behält 31,5.",
  );
} finally {
  await app?.close();
  await rm(dir, { recursive: true, force: true });
}
