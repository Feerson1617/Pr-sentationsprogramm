import test from "node:test";
import assert from "node:assert/strict";
import { item, copyItems, blank } from "../src/model";
import {
  emptyValueSquare,
  emptyTriangle,
  changeValueSquare as apply,
  validValueSquare,
  valueGeometry,
  applyValueAction,
  valueSource,
  triangleKeys,
} from "../src/value-square";
import {
  triangleLayout,
  shares,
  percentages,
  tagBoxes,
  tagName,
  labelBoxes,
} from "../src/method-layout";

test("Bestehendes Wertequadrat behält Datenformat und Geometrie bei sechs individuellen Beschriftungen", () => {
  const old = {
    version: 1,
    axes: { top: "Schutz", bottom: "", left: "", right: "" },
    next: 2,
    positions: [
      {
        id: 1,
        x: -0.31,
        y: 0.58,
        name: "Obst",
        color: "#264b2e",
        hatch: false,
      },
    ],
  };
  assert.ok(validValueSquare(old));
  const before = JSON.stringify(old);
  let plan = apply(old, {
    type: "axis",
    axis: "x",
    text: "Einkommen der Bauern",
  });
  plan = apply(plan, { type: "axis", axis: "y", text: "Umweltschutz" });
  assert.deepEqual(
    labelBoxes(960, 650, plan).map((b) => b.value),
    ["", "", "Schutz", "", "Umweltschutz", "Einkommen der Bauern"],
  );
  for (const key of [
    "x",
    "y",
    "left",
    "right",
    "top",
    "bottom",
    "legend1",
    "tag1",
  ]) {
    const patch = {
      font: "Nunito",
      size: 28,
      color: "#335079",
      bold: true,
      italic: true,
      underline: true,
      align: "center" as const,
      dx: 0.04,
      dy: -0.02,
    };
    plan = apply(plan, { type: "style", key, patch });
    assert.deepEqual(plan.styles?.[key], patch);
  }
  assert.equal(JSON.stringify(old), before);
  assert.deepEqual(
    valueGeometry(960, 650, plan.positions[0]),
    valueGeometry(960, 650, old.positions[0]),
  );
  assert.deepEqual(plan.positions, old.positions);
});

test("Dreieck bleibt gleichseitig, auch bei unterschiedlichen Seitenverhältnissen. Jeder Schwerpunkt ist eine einzige relative Wahl", () => {
  for (const [w, h] of [
    [940, 650],
    [1880, 1300],
    [460, 820],
    [1600, 430],
    [300, 300],
  ]) {
    const geo = triangleLayout(w, h);
    geo.corners.forEach((v, i) => {
      const q = geo.corners[(i + 1) % 3];
      assert.ok(Math.abs(Math.hypot(v.x - q.x, v.y - q.y) - geo.side) < 1e-8);
      assert.equal(percentages(geo.weights(v)!)[i], 100);
    });
    assert.equal(geo.weights({ x: 0, y: 0 }), null);
    for (const q of [
      { x: -100, y: 0 },
      { x: w + 1, y: h / 2 },
      { x: 0, y: h },
      { x: w / 2, y: h + 10 },
    ]) {
      const projected = shares(geo.weights(q, true)!);
      assert.ok(
        projected.every((v) => v >= 0 && v <= 1) &&
          Math.min(...projected) < 1e-8,
      );
    }
    for (let i = 0; i <= 100; i++)
      for (let j = 0; j <= 100 - i; j++) {
        const p = { x: i / 100, y: j / 100 },
          q = geo.weights(geo.point(p))!;
        assert.ok(Math.hypot(q.x - p.x, q.y - p.y) < 1e-9);
        assert.equal(
          percentages(q).reduce((a, b) => a + b),
          100,
        );
      }
  }
});
test("Drei Dimensionen und Skalen, Raster und Farbschema werden ohne fremde Eigenschaften gespeichert", () => {
  let plan = emptyTriangle();
  assert.deepEqual(plan.triangle?.dimensions, [
    "Ökologie",
    "Ökonomie",
    "Soziales",
  ]);
  for (const axis of triangleKeys)
    plan = apply(plan, { type: "axis", axis, text: axis + " frei" });
  plan = apply(plan, {
    type: "triangle",
    patch: {
      background: "#dceefd",
      grid: true,
      guides: true,
      line: "#21354a",
      stroke: 5,
      colors: ["#376bbd", "#ab3655", "#174512"],
    },
  });
  assert.ok(validValueSquare(JSON.parse(JSON.stringify(plan))));
  assert.deepEqual(
    labelBoxes(800, 600, plan).map((b) => b.value),
    triangleKeys.map((k) => k + " frei"),
  );
  for (const patch of [
    { stroke: 0 },
    { stroke: Infinity },
    { stroke: 17 },
    { colors: [] },
    { background: "url(foo)" },
    { guides: "true" },
    { extra: "0" },
  ])
    assert.equal(
      validValueSquare({ ...plan, triangle: { ...plan.triangle, ...patch } }),
      false,
    );
  for (const s of [
    { font: "bad" },
    { color: "currentColor" },
    { dx: NaN },
    { dy: 1.5 },
    { other: "x" },
    { align: "up" },
    { size: 0 },
    { size: 1e6 },
    { bold: 1 },
  ]) {
    assert.equal(validValueSquare({ ...plan, styles: { s0: s } }), false);
  }
  assert.equal(validValueSquare({ ...plan, styles: { legend7: {} } }), false);
  for (const p of [
    { x: 0.2, y: 0.9 },
    { x: -0.01, y: 0.6 },
    { x: 0.1, y: NaN },
  ])
    assert.throws(() => apply(plan, { type: "add", ...p }));
});
test("Doppelte Gruppen behalten unabhängige Farben, Namen und Formatierung bei Kopie, Positionswechsel und Löschen", () => {
  for (const triangle of [true, false]) {
    const d = blank(),
      b = item("valueSquare", {
        valueSquare: triangle ? emptyTriangle() : emptyValueSquare(),
      }),
      l = item("valueLegend", { valueSource: b.id });
    d.slides[0].items = [b, l];
    for (let i = 0; i < 12; i++)
      applyValueAction(d, b.id, { type: "add", x: 0.32, y: 0.37 });
    assert.throws(() =>
      applyValueAction(d, b.id, { type: "add", x: 0.1, y: 0.3 }),
    );
    applyValueAction(d, b.id, { type: "color", id: 2, color: "#ab2345" });
    applyValueAction(d, b.id, { type: "name", id: 2, text: "Pistì" });
    for (const [mode, expected] of [
      ["number", "2"],
      ["none", ""],
      ["name", "Pistì"],
      ["both", "2 · Pistì"],
    ] as const) {
      applyValueAction(d, b.id, { type: "mode", id: 2, mode });
      assert.equal(
        tagName(valueSource(d, l)!.valueSquare!.positions[1]),
        expected,
      );
    }
    const boxes = [...tagBoxes(954, 670, b.valueSquare!, 44).values()];
    for (const [i, p] of boxes.entries())
      for (const q of boxes.slice(i + 1))
        assert.ok(
          Math.abs(p.x - q.x) >= (p.w + q.w) / 2 ||
            Math.abs(p.y - q.y) >= (p.h + q.h) / 2,
        );
    const initial = b.valueSquare!.positions[1];
    applyValueAction(d, b.id, {
      type: "style",
      key: "tag2",
      patch: { dx: 0.21, dy: -0.15 },
    });
    assert.deepEqual(b.valueSquare!.positions[1], initial);
    if (triangle) {
      applyValueAction(d, b.id, {
        type: "move",
        id: 2,
        x: 0.765432,
        y: 0.234568,
      });
      assert.equal(b.valueSquare!.positions[1].x, 0.76543);
      assert.equal(b.valueSquare!.positions[0].x, 0.32);
    }
    const [copy, legend] = copyItems([b, l], 0, new Set(), false);
    assert.equal(legend.valueSource, copy.id);
    assert.notEqual(copy.id, b.id);
    assert.deepEqual(copy.valueSquare, b.valueSquare);
    applyValueAction(d, b.id, { type: "remove", id: 2 });
    assert.equal(b.valueSquare!.styles?.tag2, undefined);
    assert.ok(validValueSquare(b.valueSquare));
    assert.equal(copy.valueSquare!.positions.length, 12);
  }
});
