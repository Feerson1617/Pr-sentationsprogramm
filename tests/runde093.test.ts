import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  emptyChart,
  numericX,
  chartLayout,
  displayedSeries,
  suggest,
  bind,
  syncCharts,
  validChart,
  type Chart,
} from "../src/chart";
import { ChartArt } from "../src/ChartArt";
import { item, blank } from "../src/model";

import { makeTable, pasteCells, structure } from "../src/table";
const make = (tsv: string) => pasteCells(makeTable(1, 1), 0, 0, tsv);
const points = (c: Chart) =>
  [
    ...renderToStaticMarkup(
      createElement(ChartArt, { it: item("chart", { chart: c }) }),
    ).matchAll(/data-row="(\d+)"/g),
  ].map((m) => Number(m[1]));
test("092-08 · Klassen und Jahresintervalle bleiben Bezeichnungen, XY erfordert eine Zahl", () => {
  const c = emptyChart("line");
  const labels = [
    "10-19",
    "20–29",
    "30—39",
    "1990-1999",
    "2000 – 2009",
    "−5−−1",
    "Kontrolle",
    "9",
    "1,5",
  ];
  c.data = [
    ["Klasse", "Anzahl"],
    ...labels.map((v, i) => [v, String(i)]),
    ["", "12"],
    ["Kontrolle B", "fehlt"],
    ["Kontrolle C", "1e999"],
  ];
  for (const scale of ["category", "auto"] as const) {
    c.xScale = scale;
    assert.equal(numericX(c), false);
    assert.deepEqual(
      points(c),
      labels.map((_, i) => i),
    );
    assert.deepEqual(chartLayout(c, 600).excluded, [9]);
  }
  for (const type of ["line", "scatter"] as const) {
    c.type = type;
    c.xScale = "numeric";
    assert.deepEqual(points(c), [7, 8]);
    assert.equal(chartLayout(c, 600).excluded.length, 8);
  }
  c.type = "line";
  c.xScale = "auto";
  c.data = [
    ["Klasse", "Anzahl"],
    ["01-09", "1"],
    ["10", "0"],
  ];
  assert.equal(numericX(c), false);
  assert.deepEqual(points(c), [0, 1]);
  c.xScale = "category";
  c.data = [
    ["Code", "Wert"],
    ["1.2.3", "0"],
    ["", "2"],
    ["0", "#NV"],
  ];
  assert.deepEqual(points(c), [0]);
});
test("092-09 · Messspalten behalten ihre Rolle bei bekannten und unbekannten Angaben", () => {
  for (const marker of [
    "",
    "fehlt",
    "–",
    "nicht gemessen",
    "#NV",
    "Messgerät noch im Nachbarkurs",
  ]) {
    const t = make(
      "Zeit (min)\tA (g)\tB (g)\tNotizen\t\n0\t1\t" +
        marker +
        "\tProbe vertauscht\t\n1\t2\t" +
        marker +
        "\t\t",
    );
    for (const type of ["line", "scatter", "bar", "column"] as const) {
      const q = suggest(t, [0, 1, 2], [0, 1, 2, 3, 4], type);
      assert.equal(q.mapping.x, 0);
      assert.deepEqual(q.mapping.series, [1, 2]);
      assert.equal(q.mapping.header, true);
      assert.equal(q.ambiguous, marker.startsWith("Messgerät"));
    }
    const reordered = make(
      "A (g)\tZeit (min)\tB (g)\n1\t0\t" + marker + "\n2\t1\t" + marker,
    );
    const q = suggest(reordered, [0, 1, 2], [0, 1, 2], "line");
    assert.equal(q.mapping.x, 1);
    assert.deepEqual(q.mapping.series, [0, 2]);
  }
  const t = make("Zeit (min)\tA (g)\tB (kg)\n0\t1\tfehlt\n1\t2\t–");
  const q = suggest(t, [0, 1, 2], [0, 1, 2], "line");
  assert.equal(q.mapping.x, 0);
  assert.equal(q.ambiguous, true);
  assert.deepEqual(q.mapping.series, [1]);
});
test("092-09 · Notiz und unbenutzte Spalte allein werden nicht als Messreihe vorausgewählt", () => {
  const t = make("Zeit (min)\tNotizen\t\n0\tKontrolle\t\n1\t22\t");
  const q = suggest(t, [0, 1, 2], [0, 1, 2], "line");
  assert.equal(q.mapping.header, true);
  assert.equal(q.ambiguous, true);
  assert.equal(q.mapping.x, 0);
  assert.deepEqual(q.mapping.series, []);
});
test("092-10 · Auswahl über Löschen, Einheitenwechsel und Lesen älterer leerer Auswahlen", () => {
  const d = blank(),
    t = item("table", {
      table: make("Zeit (s)\tA (g)\tB (g)\tC (kg)\n0\t1\t2\t3\n1\t4\t5\t6"),
    }),
    c = bind(t, "line", 0, [1, 2, 3], 0, undefined, true);
  d.slides[0].items = [t, item("chart", { chart: c })];
  c.visibleSeries = [1];
  t.table!.cells[0][2].text = "B (kg)";
  syncCharts(d);
  assert.deepEqual(displayedSeries(c).indices, [0]);
  assert.equal(c.data[1][2], "2");
  c.unitGroup = "kg";
  assert.deepEqual(displayedSeries(c).indices, [1]);
  assert.equal(c.data[2][3], "6");
  t.table = structure(t.table!, "cols", 2, -1);
  syncCharts(d);
  assert.equal(c.visibleSeries, undefined);
  assert.deepEqual(displayedSeries(c).indices, [1]);
  assert.deepEqual(c.data[1], ["0", "1", "3"]);
  const standalone = { ...c, source: undefined, visibleSeries: [] };
  d.slides[0].items.push(item("chart", { chart: standalone }));
  const recovered: typeof d = JSON.parse(JSON.stringify(d));
  syncCharts(recovered);
  for (const o of recovered.slides[0].items.slice(1)) {
    assert.ok(validChart(o.chart));
    assert.deepEqual(displayedSeries(o.chart!).indices, [1]);
    assert.deepEqual(points(o.chart!), [0, 1]);
  }
});
