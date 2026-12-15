import test from "node:test";
import assert from "node:assert/strict";
import {
  changeValueSquare as change,
  emptyAssessment,
  emptyTriangle,
  validValueSquare,
} from "../src/value-square";
import { triangleLayout } from "../src/method-layout";

test("Dreiecke behalten ihren fachlichen Modus beim Öffnen, Bearbeiten und Speichern", () => {
  const old = change(emptyTriangle(), { type: "add", x: 0.7, y: 0.3 });
  const snapshot = JSON.stringify(old);
  assert.ok(validValueSquare(JSON.parse(snapshot)));
  assert.throws(() => change(old, { type: "move", id: 1, x: 0.7, y: 0.4 }));
  assert.throws(() => change(old, { type: "move", id: 1, x: 0, y: 0, z: 0 }));
  assert.equal(JSON.stringify(old), snapshot);
  let current = emptyAssessment();
  for (let i = 0; i < 12; i++) {
    current = change(current, { type: "add", x: 1, y: 1, z: i / 11 });
    assert.equal(current.positions[i].hatch, false);
    current = change(current, { type: "fill", id: i + 1, value: true });
  }
  assert.ok(validValueSquare(JSON.parse(JSON.stringify(current))));
  assert.throws(() =>
    change(current, { type: "triangle", patch: { assessment: undefined } }),
  );
  assert.throws(() => change(current, { type: "add", x: 0, y: 0, z: 0 }));
  for (const z of [-1, 1.01, NaN, Infinity, undefined])
    assert.throws(() =>
      change(current, { type: "move", id: 1, x: 0, y: 0, z }),
    );
  for (const invalid of [
    { width: 0 },
    { opacity: 101 },
    { opacity: NaN },
    { inks: ["red", "green", "blue"] },
    { rings: [true, true, true] },
    { dashed: 1 },
  ]) {
    const copy = structuredClone(current);
    Object.assign(copy.triangle!.assessment!, invalid);
    assert.equal(validValueSquare(copy), false);
  }
});
test("Drei Achsen gleicher Länge, Projektion ohne gegenseitige Normierung", () => {
  for (const [w, h] of [
    [120, 400],
    [840, 625],
    [1400, 400],
  ]) {
    const { axis, center, project, height } = triangleLayout(w, h);
    for (let i = 0; i < 3; i++)
      for (let n = 0; n <= 100; n++) {
        const p = axis(i, n / 100);
        assert.ok(
          Math.abs(
            Math.hypot(p.x - center.x, p.y - center.y) -
              (((height * 2) / 3) * n) / 100,
          ) < 1e-8,
        );
        assert.ok(Math.abs(project(p, i) - n / 100) < 1e-8);
        assert.equal(project(p, (i + 1) % 3), 0);
      }
  }
});
