import test from "node:test";
import assert from "node:assert/strict";
import { item, blank } from "../src/model";
import {
  chartColors,
  chartMinHeight,
  contrastOnWhite,
  legendLayout,
  displayedSeries,
  numericX,
  changeType,
  emptyChart,
  bind,
  syncCharts,
  suggest,
  unitOf,
  validChart,
  type ChartType,
} from "../src/chart";
import { makeTable, pasteCells, structure } from "../src/table";
import { constrainGeometry, fitsMinimum } from "../src/geometry";
import {
  grips,
  selectionFrame,
  resizeSelection,
  gripPoint,
  type Grip,
} from "../src/transform";
import { makeTemplate, insertSlides } from "../src/slide-transfer";
const types: ChartType[] = ["line", "column", "bar", "scatter"];
const sample = () => {
  const c = emptyChart("column");
  c.data = [
    ["Zeit (min)", "Temperatur (°C)", "Masse (g)"],
    ["0", "1", "3"],
    ["1,5", "0", ""],
    ["10", "-2", "12"],
  ];
  return c;
};
test("Automatische und ausdrücklich kategoriale Achsen über alle 16 Typwechsel", () => {
  for (const a of types)
    for (const b of types)
      for (const scale of ["auto", "numeric", "category"] as const) {
        const c = { ...sample(), type: a, xScale: scale },
          data = JSON.stringify(c.data);
        Object.assign(c, changeType(c, b));
        assert.equal(numericX(c), b === "scatter" || scale !== "category");
        assert.equal(c.xScale, scale);
        assert.equal(JSON.stringify(c.data), data);
        assert.ok(validChart(c));
      }
  const legacy = sample();
  delete legacy.xScale;
  Object.assign(legacy, changeType(legacy, "line"));
  assert.equal(numericX(legacy), true);
});
test("Erkennbare Einheiten getrennt auswählbar und unbekannte Angaben bleiben unbekannt", () => {
  const c = sample();
  assert.deepEqual(displayedSeries(c).indices, [0]);
  assert.equal(legendLayout(c, 220).count, 1);
  assert.equal(legendLayout({ ...c, legend: false }, 220).count, 0);
  c.unitGroup = "g";
  assert.deepEqual(displayedSeries(c).indices, [1]);
  assert.equal(unitOf("Zeit [min]"), "min");
  assert.equal(unitOf("Geschwindigkeit (m/s)"), "m/s");
  assert.equal(unitOf("Wert (unbekannt)"), "");
  const t = pasteCells(
    makeTable(1, 1),
    0,
    0,
    c.data.map((r) => r.join("\t")).join("\n"),
  );
  const g = suggest(t, [0, 1, 2, 3], [0, 1, 2], "line");
  assert.ok(g.ambiguous);
  assert.deepEqual(g.mapping.series, [1]);
  for (const value of ["", "fehlt", "?", "ungültig"]) {
    const t = pasteCells(
      makeTable(1, 1),
      0,
      0,
      "Probe A\t" + value + "\nProbe B\t2\nProbe C\t3",
    );
    const g = suggest(t, [0, 1, 2], [0, 1], "column");
    assert.ok(g.ambiguous);
    assert.equal(g.mapping.header, false);
  }
});
test("Bis zu 63 Reihen, doppelte und blasse Wunschfarben, vollständige Legendenfläche", () => {
  const c = sample();
  c.data = [
    ["X", ...Array.from({ length: 63 }, (_, i) => "Messreihe " + (i + 1))],
  ];
  c.colors = Array(63).fill("#ffffff");
  const pal = chartColors(c, Array(63).fill("#dddddd"));
  assert.equal(new Set(pal).size, 63);
  assert.ok(pal.every((v) => contrastOnWhite(v) >= 3.1));
  assert.ok(chartMinHeight(c, 220) > chartMinHeight(c, 1000));
  const it = item("chart", { chart: c, w: 220, h: 30 });
  assert.ok(fitsMinimum(it));
});
test("Gegenanker und Endzustand beim Verkleinern und Vergrößern mit acht Griffen, Drehungen, Gruppen und magnetischen Zielen", () => {
  for (const angle of [0, 18, 45, 91])
    for (const grouped of [false, true])
      for (const grip of Object.keys(grips) as Grip[])
        for (const factor of [0.06, 0.78, 1.4]) {
          const it = item("chart", {
              chart: sample(),
              x: 120,
              y: 90,
              w: 380,
              h: 245,
              rotation: angle,
            }),
            items = grouped
              ? [
                  it,
                  item("shape", {
                    x: 530,
                    y: 220,
                    w: 135,
                    h: 90,
                    rotation: -angle,
                  }),
                ]
              : [it],
            f = selectionFrame(items),
            [hx, hy] = grips[grip],
            p = gripPoint(f, hx, hy),
            a = gripPoint(f, -hx, -hy),
            d = {
              x: (p.x - a.x) * (factor - 1),
              y: (p.y - a.y) * (factor - 1),
            };
          const { changes } = resizeSelection(items, grip, d, {
            width: 1280,
            height: 720,
            others: [{ x: 109, y: 120, w: 200, h: 100 }],
            tolerance: 8,
          });
          const after = items.map((o) => ({ ...o, ...changes.get(o.id) })),
            a2 = gripPoint(selectionFrame(after), -hx, -hy);
          assert.ok(Math.hypot(a.x - a2.x, a.y - a2.y) < 1e-6);
          after.forEach((v, i) => {
            assert.ok(fitsMinimum(v, items[i]));
            const commit = { ...v };
            constrainGeometry(commit, items[i]);
            assert.deepEqual(commit, v);
          });
        }
});
test("Kleinere Vorlagenziele behalten Mindestmaß und Abstände der gemeinsam übertragenen Gruppe", () => {
  const d = blank(),
    t = blank();
  t.width = d.width / 2;
  t.height = d.height / 2;
  const a = item("chart", {
      chart: sample(),
      x: 10,
      y: 15,
      w: 240,
      h: 170,
      group: "g",
    }),
    b = item("shape", { x: 260, y: 15, w: 120, h: 80, group: "g" });
  d.slides[0].items = [a, b];
  insertSlides(t, makeTemplate(d, d.slides[0].id, "Messung", ""), 1);
  const [x, y] = t.slides[1].items;
  assert.equal(x.group, y.group);
  assert.ok(fitsMinimum(x));
  assert.ok(Math.abs((y.x - x.x) / (b.x - a.x) - x.w / a.w) < 1e-8);
});
test("Kopfzeile, Datenreihe, letzte Bereichszeile und X-Spalte werden über stabile IDs aufgelöst", () => {
  for (const part of ["series", "fixed", "x"]) {
    const d = blank(),
      src = item("table", {
        table: pasteCells(
          makeTable(1, 1),
          0,
          0,
          "Zeit\tR1 (g)\tR2 (g)\n0\t1\t2\n5\t3\t4",
        ),
      }),
      v = item("chart", {
        chart: bind(
          src,
          "line",
          0,
          [1, 2],
          0,
          part === "fixed" ? [0, 2] : undefined,
          true,
        ),
      });
    d.slides[0].items = [src, v];
    const original=structuredClone(src.table!);
    const c = v.chart!,header=c.source!.header;
    src.table = structure(src.table!, "rows", 0, -1);
    syncCharts(d);
    // A selected header is part of the semantic mapping. Deleting it must
    // not silently reuse the old labels or reinterpret the remaining rows.
    assert.equal(c.source!.header, header);
    assert.ok(c.sourceMissing);
    assert.ok(c.data.flat().every(v=>v===""));
    src.table=original;syncCharts(d);
    assert.equal(c.sourceMissing,undefined);
    assert.deepEqual(c.data[0],["Zeit","R1 (g)","R2 (g)"]);
    src.table!.cells[0][2].text="Eigener Name (g)";syncCharts(d);
    const copy = structuredClone(c.data);
    src.table = structure(
      src.table!,
      part === "fixed" ? "rows" : "cols",
      part === "fixed" ? 2 : part === "x" ? 0 : 1,
      -1,
    );
    syncCharts(d);
    if (part === "series") {
      assert.deepEqual(c.data[0], ["Zeit", "Eigener Name (g)"]);
      assert.equal(c.source!.series.length, 1);
    } else {
      assert.ok(c.sourceMissing);
      assert.ok(c.source);
      assert.ok(c.data.flat().every(v=>v===""));
      assert.notDeepEqual(c.data,copy);
    }
  }
});
