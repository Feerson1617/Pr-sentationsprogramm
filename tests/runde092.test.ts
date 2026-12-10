import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChartArt } from "../src/ChartArt";
import {
  chartLayout,
  emptyChart,
  displayedSeries,
  numericX,
  xKind,
  suggest,
  bind,
  syncCharts,
  validChart,
  type ChartType,
} from "../src/chart";
import { blank, item, copyItems } from "../src/model";
import { makeTable, pasteCells, structure } from "../src/table";
import { constrainGeometry } from "../src/geometry";
const table = (s: string) => pasteCells(makeTable(1, 1), 0, 0, s);
const chart = (type: ChartType = "line", n = 3) => ({
  ...emptyChart(type),
  title: "Gruppenversuch",
  xLabel: "Zeit (min)",
  yLabel: "Ergebnis (g)",
  data: [
    [
      "Zeit (min)",
      ...Array.from({ length: n }, (_, i) => "Reihe " + (1 + i) + " (g)"),
    ],
    ...["0", "1,5", "10"].map((x, i) => [x, ...Array(n).fill(String(i - 1))]),
  ],
});
test("091-11 · Alle Typen, Mindestfläche, Titel, Achsen und 1 bis 63 Reihen bleiben endlich und passen ohne Überlagerung", () => {
  for (const type of ["line", "column", "bar", "scatter"] as const)
    for (const w of [220, 360, 600, 760, 1000, 1280])
      for (const n of [1, 7, 12, 15, 32, 63])
        for (const explicit of [true, false]) {
          const c = chart(type, n);
          if (explicit)
            c.visibleSeries = Array.from({ length: n }, (_, k) => k);
          const o = item("chart", { chart: c, w, h: 30 }),
            l = chartLayout(c, o.w, o.h);
          assert.ok(l.bottom - l.top >= 52 - 1e-8 && l.right - l.left >= 60);
          assert.ok(l.bottom + l.legend.height < o.h);
          const svg = renderToStaticMarkup(createElement(ChartArt, { it: o }));
          assert.doesNotMatch(
            svg,
            /(?:width|height|r)="(?:-|NaN|Infinity)|(?:cx|cy|x|y)="(?:NaN|Infinity)/,
          );
          assert.equal(
            (svg.match(/data-legend=/g) ?? []).length,
            l.legend.count,
          );
          assert.equal(
            l.selection.indices.length,
            explicit ? n : Math.min(n, 12),
          );
          if (n > 12 && !explicit)
            assert.match(svg, new RegExp("12 von " + n + " Reihen"));
          const before = { ...o };
          constrainGeometry(o, before);
          assert.equal(o.h, before.h);
          if (type === "scatter" || type === "line") {
            const p = [
              ...svg.matchAll(/data-row="(\d)" cx="([^"]*)" cy="([^"]*)"/g),
            ].slice(0, 3);
            assert.equal(p.length, 3);
            assert.ok(+p[0][3] > +p[2][3] && +p[0][2] < +p[2][2]);
          } else {
            const group = svg.match(
              /<g data-series="0"[^>]*>([\s\S]*?)<\/g>/,
            )![1];
            const rects = [...group.matchAll(/<rect\b([^>]*)>/g)].map(
              ([, attrs]) =>
                Object.fromEntries(
                  [...attrs.matchAll(/(x|y|width|height)="([^"]+)"/g)].map(
                    ([, k, v]) => [k, Number(v)],
                  ),
                ),
            );
            const [negative, zero, positive] = rects;
            assert.equal(rects.length, 3);
            if (type === "bar") {
              assert.ok(negative.y < positive.y && negative.x < zero.x);
              assert.equal(positive.x, zero.x);
              assert.ok(positive.width > 0 && negative.width > 0);
            } else {
              assert.ok(negative.x < positive.x && positive.y < zero.y);
              assert.equal(negative.y, zero.y);
              assert.ok(positive.height > 0 && negative.height > 0);
            }
          }
        }
});
test("091-12 · Gemischte Kategorien bewahren Kontrolle, explizite Skalen und ausgeschlossene Zeilen sind nachvollziehbar", () => {
  const c = emptyChart("line");
  c.data = [
    ["Gruppe", "Wert (g)"],
    ["Kontrolle", "2"],
    ["1", "4"],
    ["2", "6"],
    ["", "3"],
    ["1e999", "7"],
    ["#NV", "4"],
  ];
  assert.equal(numericX(c), false);
  assert.deepEqual(chartLayout(c, 400).excluded, [3, 4, 5]);
  assert.deepEqual(
    [xKind("0"), xKind(" A "), xKind(" "), xKind("1,2.4")],
    ["number", "category", "missing", "invalid"],
  );
  c.xScale = "numeric";
  assert.deepEqual(chartLayout(c, 400).excluded, [0, 3, 4, 5]);
  c.xScale = "category";
  assert.equal(numericX(c), false);
  c.type = "scatter";
  assert.equal(numericX(c), true);
  c.type = "line";
  c.xScale = "auto";
  c.data.splice(1, 1);
  assert.equal(numericX(c), true);
});
test("091-13 und 091-14 · Mehrdeutige erste Datenzeile, vorbereitete Reihen, Notizen und leere Spalten", () => {
  for (const value of [
    "nicht gemessen",
    "Gerät belegt",
    "ausstehende Rückmeldung",
  ]) {
    const t = table("Kontrolle\t" + value + "\n1\t2\n2\t3"),
      q = suggest(t, [0, 1, 2], [0, 1], "line");
    assert.ok(q.ambiguous);
    assert.equal(q.mapping.header, false);
  }
  const t = table(
      "Zeit (min)\tA (g)\tB (g)\tNotizen\t\n0\t1\t\tWiederholung\t\n1\t2\t\t\t",
    ),
    q = suggest(t, [0, 1, 2], [0, 1, 2, 3, 4], "line");
  assert.equal(q.ambiguous, false);
  assert.equal(q.mapping.header, true);
  assert.deepEqual(q.mapping.series, [1, 2]);
  t.cells[0][2].text = "B (kg)";
  assert.equal(suggest(t, [0, 1, 2], [0, 1, 2, 3, 4], "line").ambiguous, true);
});
test("091-15 · Sichtbare Reihen, Einheiten, Quellenkopie und Null bleiben unterscheidbar", () => {
  const d = blank(),
    t = item("table", {
      table: table("Zeit (min)\tA (g)\tB (g)\n0\t3\t\n1\t4\t"),
    }),
    c = bind(t, "line", 0, [1, 2], 0, undefined, true),
    o = item("chart", { chart: c });
  d.slides[0].items = [t, o];
  t.table!.cells[1][2].text = "0";
  t.table!.cells[0][2].text = "B (kg)";
  syncCharts(d);
  assert.match(
    renderToStaticMarkup(createElement(ChartArt, { it: o })),
    /data-field="selection"[^>]*>1 von 2 Reihen · g</,
  );
  c.unitGroup = "kg";
  assert.deepEqual(displayedSeries(c).indices, [1]);
  assert.equal(c.data[1][2], "0");
  assert.equal(c.data[2][2], "");
  const [a, b] = copyItems([t, o]);
  assert.equal(b.chart!.source!.table, a.id);
  assert.equal(b.chart!.unitGroup, "kg");
  c.visibleSeries = [1];
  t.table = structure(t.table!, "cols", 2, -1);
  syncCharts(d);
  assert.equal(c.visibleSeries, undefined);
  assert.ok(validChart(c));
  assert.deepEqual(displayedSeries(c).indices, [0]);
});
