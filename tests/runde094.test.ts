import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  bind,
  displayedSeries,
  suggest,
  numericX,
  syncCharts,
  type ChartType,
} from "../src/chart";
import { item, blank } from "../src/model";
import { ChartArt } from "../src/ChartArt";
import { makeTable, pasteCells } from "../src/table";
const types: ChartType[] = ["column", "bar", "line", "scatter"];
type Column = [string, ...string[]];
const orders = <T>(cols: T[]): T[][] =>
  cols.length
    ? cols.flatMap((c, i) =>
        orders(cols.filter((_, k) => k !== i)).map((rest) => [c, ...rest]),
      )
    : [[]];
function plan(cols: Column[], type: ChartType) {
  const rs = cols[0].map((_, r) => r),
    cs = cols.map((_, k) => k),
    t = pasteCells(
      makeTable(1, 1),
      0,
      0,
      rs.map((r) => cols.map((c) => c[r]).join("\t")).join("\n"),
    );
  const q = suggest(t, rs, cs, type);
  return {
    t,
    ...q,
    x: cols[q.mapping.x][0],
    ys: q.mapping.series.map((k) => cols[k][0]),
  };
}
test("093-06/07 · Fünf Kategorienüberschriften, Nummern, Text und gemischte Kennungen, beide Spaltenfolgen und vier Typen", () => {
  let count = 0;
  for (const [id, y] of [
    ["Gruppe", "Zeit (s)"],
    ["Probe", "Dauer (s)"],
    ["Ort", "Dauer (min)"],
    ["Probe", "Strecke (m)"],
    ["Küvetten-ID", "Zeit (s)"],
  ])
    for (const labels of [
      ["1", "2", "10"],
      ["A", "B", "C"],
      ["A", "2", "10"],
      ["01", "02", "10"],
    ])
      for (const cols of orders<Column>([
        [id, ...labels],
        [y, "12", "15", "0"],
      ]))
        for (const type of types) {
          const q = plan(cols, type);
          assert.ok(q.mapping.header);
          assert.equal(q.x, id);
          assert.deepEqual(q.ys, [y]);
          assert.equal(q.ambiguous, type === "scatter");
          assert.equal(q.mapping.numeric, type === "scatter");
          if (type !== "scatter") {
            const c = bind(
              item("table", { table: q.t }),
              type,
              q.mapping.x,
              q.mapping.series,
              0,
              undefined,
              q.mapping.numeric,
            );
            assert.deepEqual(
              c.data.slice(1).map((r) => r[0]),
              labels,
            );
            const svg = renderToStaticMarkup(
              createElement(ChartArt, { it: item("chart", { chart: c }) }),
            );
            for (const [i, n] of ["12", "15", "0"].entries())
              assert.ok(svg.includes(y + " · " + labels[i] + " · " + n));
          }
          count++;
        }
  assert.equal(count, 160);
});
test("Zeitreihe, Notizen und ausstehende Messwerte über alle 24 Spaltenfolgen und vier Typen", () => {
  let count = 0;
  for (const cols of orders<Column>([
    ["A (g)", "2", "3", "4"],
    ["Zeit (min)", "0", "1,5", "10"],
    ["Notizen", "Kontrolle", "99", ""],
    ["B (g)", "fehlt", "#NV", "–"],
  ]))
    for (const type of types) {
      const q = plan(cols, type);
      assert.equal(q.x, "Zeit (min)");
      assert.deepEqual(q.ys.toSorted(), ["A (g)", "B (g)"]);
      assert.ok(!q.ambiguous);
      assert.equal(q.mapping.numeric, true);
      const d = blank(),
        t = item("table", { table: q.t }),
        c = bind(t, type, q.mapping.x, q.mapping.series, 0, undefined, true);
      d.slides[0].items = [t, item("chart", { chart: c })];
      const source = structuredClone(c.source);
      q.t.cells[1][cols.findIndex((col) => col[0] === "B (g)")].text = "0";
      syncCharts(d);
      assert.deepEqual(c.source, source);
      assert.equal(c.data[1][c.data[0].indexOf("B (g)")], "0");
      assert.equal(numericX(c), true);
      count++;
    }
  assert.equal(count, 96);
});
test("Kennung und zwei Größen verlangen eine Entscheidung, XY bevorzugt eine messbare Achse auch bei vorbereiteter Y-Reihe", () => {
  for (const marker of ["3", "fehlt"])
    for (const cols of orders<Column>([
      ["Gruppe", "1", "2"],
      ["Zeit (s)", "0", "10"],
      ["Probe A (g)", marker, marker],
    ]))
      for (const type of types) {
        const q = plan(cols, type);
        if (type === "scatter") {
          assert.equal(q.x, "Zeit (s)");
          assert.deepEqual(q.ys, ["Probe A (g)"]);
          assert.ok(q.ambiguous);
        } else {
          assert.equal(q.x, "Gruppe");
          assert.ok(q.ambiguous);
          assert.ok(!q.ys.includes("Gruppe"));
        }
      }
});
test("Mehrdeutige Messpaare und mehrere Kennungen werden vorgelegt, Wertebereiche, reine Notizen und Einheiten bleiben erhalten", () => {
  for (const cols of orders<Column>([
    ["Masse (g)", "3", "4"],
    ["Temperatur (°C)", "15", "14"],
  ]))
    for (const type of types) assert.ok(plan(cols, type).ambiguous);
  for (const cols of orders<Column>([
    ["Station", "Nord", "Süd"],
    ["Zeit (s)", "3", "9"],
  ])) {
    const q = plan(cols, "column");
    assert.equal(q.x, "Station");
    assert.deepEqual(q.ys, ["Zeit (s)"]);
    assert.equal(q.ambiguous, false);
  }
  assert.ok(
    plan(
      [
        ["Station", "1", "2"],
        ["Zeit (s)", "3", "9"],
      ],
      "line",
    ).ambiguous,
  );
  const a = plan(
    [
      ["Gruppe", "1", "2"],
      ["Ort", "Nord", "Süd"],
      ["Dauer (min)", "2", "3"],
    ],
    "column",
  );
  assert.ok(a.ambiguous);
  assert.deepEqual(a.ys, ["Dauer (min)"]);
  const b = plan(
    [
      ["Zeit (s)", "0", "1"],
      ["Notizen", "2", "3"],
    ],
    "bar",
  );
  assert.ok(b.ambiguous);
  assert.deepEqual(b.ys, []);
  const u = plan(
    [
      ["Klasse", "10-19", "20–29"],
      ["A (g)", "2", "4"],
      ["B (kg)", "3", "5"],
    ],
    "line",
  );
  assert.ok(u.ambiguous);
  assert.equal(u.x, "Klasse");
  assert.equal(u.mapping.numeric, false);
  assert.deepEqual(u.ys, ["A (g)"]);
  const ch = bind(
    item("table", { table: u.t }),
    "line",
    0,
    [1, 2],
    0,
    undefined,
    false,
  );
  assert.equal(displayedSeries(ch).unit, "g");
  ch.unitGroup = "kg";
  assert.deepEqual(displayedSeries(ch).indices, [1]);
  assert.equal(ch.data[2][1], "4");
});
