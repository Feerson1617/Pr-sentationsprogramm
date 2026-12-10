import test from "node:test";
import assert from "node:assert/strict";
import { bind, suggest, syncCharts, type ChartType } from "../src/chart";
import { blank, item } from "../src/model";
import { makeTable, pasteCells } from "../src/table";

function setup(cols: string[][], type: ChartType) {
  const rows = cols[0].map((_, r) => r);
  const t = pasteCells(
    makeTable(1, 1),
    0,
    0,
    rows.map((r) => cols.map((c) => c[r]).join("\t")).join("\n"),
  );
  const plan = () =>
    suggest(
      t,
      rows,
      cols.map((_, c) => c),
      type,
    );
  return { t, plan };
}
const types = ["line", "scatter"] as const;
test("094-05 · Die vorbereitete Zeit bleibt numerisches X, unabhängig von Fehlwerten und Spaltenposition", () => {
  for (const type of types)
    for (const reversed of [false, true])
      for (const markers of [
        ["", "", ""],
        ["fehlt", "fehlt", "fehlt"],
        ["#NV", "#NV", "#NV"],
        ["nicht gemessen", "–", " #N/A "],
      ]) {
        const cols = [
          ["Zeit (min)", ...markers],
          ["Temperatur (°C)", "15", "17", "18"],
        ];
        if (reversed) cols.reverse();
        const x = Number(reversed),
          y = 1 - x,
          { t, plan } = setup(cols, type),
          q = plan();
        assert.deepEqual(q, {
          ambiguous: true,
          mapping: { header: true, numeric: true, x, series: [y] },
        });
        const d = blank(),
          source = item("table", { table: t }),
          c = bind(source, type, x, [y], 0, undefined, q.mapping.numeric);
        d.slides[0].items = [source, item("chart", { chart: c })];
        const original = structuredClone(c.source);
        for (const [r, v] of ["0", "1,5", "10"].entries()) {
          t.cells[r + 1][x].text = v;
          syncCharts(d);
          assert.deepEqual(c.source, original);
          assert.deepEqual(c.data[r + 1], [v, cols[y][r + 1]]);
          assert.deepEqual(plan().mapping, q.mapping);
        }
        assert.equal(plan().ambiguous, false);
      }
});
test("094-05 · Konkurrierende Koordinaten und ungerichtete Messgrößen bleiben überprüfbar", () => {
  for (const type of types)
    for (const h of [
      ["X (m)", "X (s)"],
      ["Masse (g)", "Temperatur (°C)"],
    ])
      for (const reversed of [false, true]) {
        const cols = [
          [h[0], "", "fehlt"],
          [h[1], "15", "17"],
        ];
        if (reversed) cols.reverse();
        assert.equal(setup(cols, type).plan().ambiguous, true);
      }
  for (const values of [
    ["", "fehlt"],
    ["3", "4"],
  ]) {
    const { plan } = setup(
      [
        ["Gruppe", "1", "2"],
        ["B (g)", ...values],
        ["Zeit (min)", "", "#NV"],
      ],
      "scatter",
    );
    assert.deepEqual(plan(), {
      ambiguous: true,
      mapping: { x: 2, series: [1], header: true, numeric: true },
    });
  }
});
test("094-05 · Gruppe als Kategorie und vorbereitete Zeit als Messreihe bleiben direkt nutzbar", () => {
  for (const type of ["column", "bar", "line"] as const)
    for (const reversed of [false, true]) {
      const cols = [
        ["Gruppe", "1", "2"],
        ["Zeit (s)", "", "#NV"],
      ];
      if (reversed) cols.reverse();
      const x = Number(reversed);
      assert.deepEqual(setup(cols, type).plan(), {
        ambiguous: false,
        mapping: { x, series: [1 - x], header: true, numeric: false },
      });
    }
});
