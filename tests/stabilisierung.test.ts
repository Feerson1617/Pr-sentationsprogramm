import test from "node:test";
import assert from "node:assert/strict";
import { magnet, snapAxis } from "../src/geometry";
import { resizeSelection } from "../src/transform";
import { item } from "../src/model";
import { makeTable, validTable, structure } from "../src/table";
import { validLabelStyle } from "../src/label-style";
import { bind, syncCharts, validChart, seriesLabels } from "../src/chart";
import { blank, persistableLiveDoc } from "../src/model";

test("Kein Sprung an der Einrastgrenze, höchstens drei Pixel Korrektur", () => {
  for (const s of [0.37, 0.77, 1, 1.5, 2.1, 4]) {
    let prev = -8;
    for (let j = -800; j <= 800; j++) {
      const x = j / 100,
        d = magnet(-x / s, 6 / s) * s;
      if (Math.abs(x) >= 6) assert.ok(Math.abs(d) < 1e-8);
      if (Math.abs(x) <= 3) assert.ok(Math.abs(x + d) < 1e-8);
      assert.ok(Math.abs(d) <= 3 + 1e-8);
      assert.ok(x + d >= prev - 1e-8 && x + d - prev <= 0.020001);
      prev = x + d;
    }
  }
});
test("Kein Satz beim Wechsel zwischen eng benachbarten Hilfslinien", () => {
  for (const gap of [0.5, 2, 4, 6, 8, 11]) {
    const lines = [
      { start: 200, size: 0 },
      { start: 200 + gap, size: 0 },
    ];
    let last = 200;
    for (let i = 0; i <= gap * 100; i++) {
      const x = 200 + i / 100;
      const match = snapAxis(x, 0, 1280, lines, 6, true)!;
      const pos = x + magnet(match.delta, 6, match.opposite);
      assert.ok(pos >= last - 1e-8 && pos - last < 0.021);
      last = pos;
    }
    assert.equal(last, 200 + gap);
  }
  for (let travel = 0; travel <= 6; travel += 0.1)
    assert.equal(magnet(2, 6, Infinity, travel), 0);
});
test("Kleine bewusste Größenänderung am bereits eingerasteten Griff", () => {
  for (const kind of [
    "timer",
    "shape",
    "image",
    "camera",
    "chart",
    "table",
    "text",
    "valueSquare",
    "valueLegend",
    "ink",
    "app",
    "audio",
    "video",
  ] as const) {
    const obj = item(kind, { x: 400, y: 175, w: 240, h: 185 });
    const snap = {
      tolerance: 6,
      width: 1280,
      height: 720,
      others: [],
      travel: 5,
    };
    const moved = resizeSelection(
      [obj],
      "se",
      { x: 4, y: 3 },
      snap,
    ).changes.get(obj.id)!;
    assert.ok(moved.w! > obj.w + 3 && moved.h! > obj.h + 2, kind);
    assert.ok(
      Math.abs(moved.x! - 400) < 0.001 && Math.abs(moved.y! - 175) < 0.001,
    );
  }
});
test("Zellformate und unabhängige Legendenstile folgen der ursprünglichen Datenreihe", () => {
  const doc = blank(),
    t = item("table", { table: makeTable(3, 4) }),
    o = item("chart");
  const chart = bind(t, "column", 0, [1, 2, 3], 0, undefined, false);
  doc.slides[0].items.push(t, o);
  o.chart = chart;
  const style = {
    bold: true,
    size: 28,
    color: "#2864b5",
    italic: true,
    underline: true,
  };
  Object.assign(t.table!.cells[0][3], style);
  chart.labels = {
    title: { size: 26 },
    legend0: { bold: true },
    legend2: style,
  };
  assert.deepEqual(seriesLabels(chart, [2, 0]), {
    title: { size: 26 },
    legend0: style,
    legend1: { bold: true },
  });
  t.table = structure(t.table!, "cols", 1, -1);
  syncCharts(doc);
  assert.deepEqual(chart.labels, { title: { size: 26 }, legend1: style });
  assert.equal(t.table.cells[0][2].size, 28);
  assert.equal(t.table.cells[1][2].size, undefined);
  assert.ok(validChart(chart) && validTable(t.table));
  t.table.cells[0][2].size = Infinity;
  assert.ok(!validTable(t.table));
  for (const bad of [
    { size: 0 },
    { size: "42" },
    { size: 161 },
    { size: NaN },
    { bold: 1 },
    { color: "url(x)" },
    { underline: "no" },
    { position: "fixed" },
  ]) {
    assert.ok(!validLabelStyle(bad));
    assert.ok(!validChart({ ...chart, labels: { title: bad as never } }));
  }
  assert.ok(!validChart({ ...chart, labels: { legend5: style } }));
});

import { berlinTime } from "../src/berlin-time";

test("Berliner Uhrzeit folgt beiden Zeitwechseln und der Mitternacht", () => {
  for (const [instant, value] of [
    ["2026-03-29T00:59:59Z", "01:59"],
    ["2026-03-29T01:00:00Z", "03:00"],
    ["2026-10-25T00:59:59Z", "02:59"],
    ["2026-10-25T01:00:00Z", "02:00"],
    ["2026-12-15T23:00:00Z", "00:00"],
    ["2026-07-14T22:00:00Z", "00:00"],
  ])
    assert.equal(berlinTime(Date.parse(instant)), value);
});
test("Vorbereitete Uhr bleibt erhalten, spontane Uhr bleibt flüchtig, alte Timer bleiben Countdowns", () => {
  const d = blank("Zeitwerkzeuge");
  d.slides[0].items = [
    item("timer"),
    item("timer", { wallClock: true }),
    item("timer", { wallClock: true, temporary: true }),
  ];
  const saved = persistableLiveDoc(d);
  assert.deepEqual(
    saved.slides[0].items.map((o) => o.wallClock),
    [undefined, true],
  );
  assert.equal(d.slides[0].items.length, 3);
});
