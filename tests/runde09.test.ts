import test from "node:test";
import assert from "node:assert/strict";
import {
  bind,
  suggest,
  numberValue,
  axisScale,
  validChart,
  syncCharts,
} from "../src/chart";
import { item, blank, copyItems } from "../src/model";
import { makeTable, pasteCells, validTable, structure } from "../src/table";
import { alterTracks } from "../src/table-edit";
import { makeTemplate, insertSlides } from "../src/slide-transfer";
function setup() {
  const d = blank(),
    t = item("table", {
      table: pasteCells(
        makeTable(1, 1),
        0,
        0,
        "Zeit\tA\tB\n0\t-1\t2\n1,5\t\t0\n10\t9\t7",
      ),
    }),
    a = item("chart", {
      chart: bind(t, "line", 0, [1, 2], 0, undefined, true),
    }),
    b = item("chart", { chart: bind(t, "scatter", 0, [2], 0, [0, 2], true) });
  d.slides[0].items.push(t, a, b);
  return {
    d,
    t,
    a: a as typeof a & { chart: NonNullable<typeof a.chart> },
    b: b as typeof b & { chart: NonNullable<typeof b.chart> },
  };
}
test("Zahlen, Lücken und endliche Skalen von subnormal bis MAX_VALUE", () => {
  for (const [s, n] of [
    ["0", 0],
    ["-2,5", -2.5],
    ["−1.2e2", -120],
    ["", null],
    ["  ", null],
    ["0 x", null],
    ["1,2.4", null],
    ["1e333", null],
  ] as const)
    assert.equal(numberValue(s), n);
  for (const values of [
    [0],
    [1e-320, 2e-320],
    [-Number.MAX_VALUE, Number.MAX_VALUE],
    [Number.MIN_VALUE, Number.MIN_VALUE * 2],
    [1, 1 + Number.EPSILON],
    [-7, -1],
  ]) {
    const a = axisScale(values);
    for (const n of values) assert.ok(a.at(n) >= 0 && a.at(n) <= 1);
    assert.ok(
      a.ticks.every((t) => Number.isFinite(t.at) && Number.isFinite(t.value)),
    );
  }
});
test("Vollständige Reihe wächst. Teilbereich folgt der ursprünglichen Messzeile", () => {
  const { t, d, a, b } = setup();
  t.table = alterTracks(t.table!, "rows", "insert", [], 1);
  t.table = pasteCells(t.table, 1, 0, "12\t22\t33");
  t.table = alterTracks(t.table, "cols", "duplicate", [1]);
  syncCharts(d);
  assert.deepEqual(a.chart.data[1], ["12", "22", "33"]);
  assert.deepEqual(b.chart.data, [
    ["Zeit", "B"],
    ["1,5", "0"],
  ]);
  t.table = structure(t.table, "cols", 1, -1);
  syncCharts(d);
  assert.deepEqual(a.chart.data[1], ["12", "33"]);
  assert.ok(validChart(a.chart) && validTable(t.table));
});
test("Gelöschte Quelle entfernt alte Daten; Undo-Snapshot ist unabhängig", () => {
  const { t, d, a } = setup(),
    old = structuredClone(d),
    before = structuredClone(a.chart.data);
  d.slides[0].items.shift();
  syncCharts(d);
  assert.ok(a.chart.sourceMissing);
  assert.ok(a.chart.data.flat().every(v=>v===""));
  assert.equal(a.chart.source!.table,t.id);
  assert.deepEqual(old.slides[0].items[1].chart!.data,before);
  assert.equal(old.slides[0].items[1].chart!.source!.table, t.id);
});
test("Gemeinsame Kopie, isoliertes Diagramm und Vorlagentransfer", () => {
  const { d, t, a } = setup();
  const pair = copyItems([t, a], 0, new Set(), false);
  assert.equal(pair[1].chart!.source!.table, pair[0].id);
  const isolated=copyItems([a],0,new Set(),false)[0].chart!;
  assert.ok(isolated.sourceMissing);
  assert.ok(isolated.data.flat().every(v=>v===""));
  assert.equal(copyItems([a], 0, new Set(), false)[0].chart!.source, undefined);
  const other = blank();
  insertSlides(other, makeTemplate(d, d.slides[0].id, "Messung", "Physik"), 1);
  const [nt, na] = other.slides[1].items;
  assert.equal(na.chart!.source!.table, nt.id);
});
test("Erkennung mehrerer Reihen und unklarer Zuordnungen; keine erfundenen Daten", () => {
  const { t, a } = setup();
  assert.equal(
    suggest(t.table!, [0, 1, 2, 3], [0, 1, 2], "line").ambiguous,
    false,
  );
  assert.equal(
    suggest(t.table!, [1, 2, 3], [0, 1, 2], "scatter").ambiguous,
    true,
  );
  assert.equal(a.chart.data[2][1], "");
  assert.ok(!validChart({ ...a.chart, data: [["abc"]] }));
});
