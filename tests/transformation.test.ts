import test from "node:test";
import assert from "node:assert/strict";
import { item } from "../src/model";
import {
  grips,
  resizeSelection,
  selectionFrame,
  gripPoint,
  type Grip,
} from "../src/transform";
import { strokeItem, eraseHit } from "../src/board";
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 0.00001, `${a} ≠ ${b}`);
for (const rotation of [0, 27, 90, 145, -64]) {
  test("Acht Griffe mit festem Gegenanker bei " + rotation + "°", () => {
    for (const grip of Object.keys(grips) as Grip[]) {
      const it = item("text", {
          x: 45,
          y: 200,
          w: 260,
          h: 143,
          size: 35,
          rotation,
        }),
        [hx, hy] = grips[grip];
      const frame = selectionFrame([it]),
        fixed = gripPoint(frame, -hx, -hy),
        handle = gripPoint(frame, hx, hy);
      const result = {
        ...it,
        ...resizeSelection([it], grip, {
          x: 0.38 * (handle.x - fixed.x),
          y: 0.38 * (handle.y - fixed.y),
        }).changes.get(it.id),
      };
      const after = gripPoint(selectionFrame([result]), -hx, -hy);
      close(after.x, fixed.x);
      close(after.y, fixed.y);
      close(result.w, it.w * (hx ? 1.38 : 1));
      close(result.h, it.h * (hy ? 1.38 : 1));
      close(result.size, it.size * (hx && hy ? 1.38 : 1));
    }
  });
}
test("Einrasten am aktiven Griff auch bei Drehung mit wahrer Führungslinie", () => {
  for (const grip of Object.keys(grips) as Grip[]) {
    const it = item("shape", { rotation: 29 }),
      [hx, hy] = grips[grip],
      f = selectionFrame([it]);
    const a = gripPoint(f, -hx, -hy),
      b = gripPoint(f, hx, hy),
      x = b.x + (b.x - a.x) * 0.2,
      y = b.y + (b.y - a.y) * 0.2;
    const res = resizeSelection(
      [it],
      grip,
      { x: (x - b.x) * 0.98, y: (y - b.y) * 0.98 },
      {
        width: 2000,
        height: 1000,
        tolerance: 6,
        others: [{ x, y, w: 20, h: 20 }],
      },
    );
    const r = gripPoint(
      selectionFrame([{ ...it, ...res.changes.get(it.id) }]),
      hx,
      hy,
    );
    assert.ok(res.guides.x !== undefined || res.guides.y !== undefined);
    if (res.guides.x !== undefined) close(res.guides.x, r.x);
    if (res.guides.y !== undefined) close(res.guides.y, r.y);
  }
});
test("Gemischte Gruppe bewahrt Gegenseite, Drehung und Schrift beim seitlichen Ziehen", () => {
  const items = [
    item("text", { x: 200, y: 40, rotation: 26 }),
    item("timer", { x: 20, y: 80 }),
    item("shape", { x: 119, y: 35, hidden: true, rotation: 45 }),
  ];
  const f = selectionFrame(items);
  for (const grip of Object.keys(grips) as Grip[]) {
    const [hx, hy] = grips[grip],
      a = gripPoint(f, -hx, -hy),
      patch = resizeSelection(items, grip, { x: hx * 61, y: hy * 44 }).changes;
    const next = items.map((it) => ({ ...it, ...patch.get(it.id) })),
      g = selectionFrame(next),
      b = gripPoint(g, -hx, -hy);
    close(a.x, b.x);
    close(a.y, b.y);
    next.forEach((v, i) => close(v.rotation, items[i].rotation));
    if (!hx) {
      close(f.w, g.w);
    }
    if (!hy) {
      close(f.h, g.h);
    }
  }
});
test("Elliptische Radiergrenzen bei Rotation, Streckung, Punkten und Strichenden", () => {
  for (const [sx, sy, rot] of [
    [5, 1, 0],
    [1, 5, 0],
    [5, 1, 90],
    [1.8, 1.8, 43],
  ]) {
    const it = strokeItem([[100, 100]], "pen", "#202020", 8);
    it.w *= sx;
    it.h *= sy;
    it.rotation = rot;
    const point = (x: number, y: number): [number, number] => {
      const a = (rot * Math.PI) / 180;
      return [
        it.x + it.w / 2 + x * Math.cos(a) - y * Math.sin(a),
        it.y + it.h / 2 + x * Math.sin(a) + y * Math.cos(a),
      ];
    };
    for (const [x, y] of [
      [4 * sx + 1.1, 0],
      [0, 4 * sy + 1.1],
    ])
      assert.equal(eraseHit(it, point(x, y), point(x, y), 1), false);
    for (const [x, y] of [
      [4 * sx + 0.9, 0],
      [0, 4 * sy + 0.9],
    ])
      assert.ok(eraseHit(it, point(x, y), point(x, y), 1));
  }
});
for (const rotation of [44, 44.9, 45, 45.1, 46]) {
  test("Stetige seitliche Gruppenänderung bei " + rotation + "°", () => {
    const timer = item("timer", { x: 40, y: 40, rotation });
    const items = [timer, item("shape", { x: 380, y: 50 })];
    const before = selectionFrame(items);
    for (const delta of [-0.8, -0.02, 0.02, 0.8]) {
      for (const grip of ["w", "e", "n", "s"] as const) {
        const [hx, hy] = grips[grip];
        const patch = resizeSelection(items, grip, {
          x: delta * hx * before.w,
          y: delta * hy * before.h,
        }).changes;
        const next = items.map((it) => ({ ...it, ...patch.get(it.id) }));
        const after = selectionFrame(next);
        const a = gripPoint(before, -hx, -hy),
          b = gripPoint(after, -hx, -hy);
        close(a.x, b.x);
        close(a.y, b.y);
        assert.equal(next[0].rotation, rotation);
        assert.ok(next[0].w >= 104 && next[0].h >= 104);
        assert.ok(Math.abs(next[0].w / timer.w - 1) <= Math.abs(delta) + 1e-10);
        assert.ok(Math.abs(next[0].h / timer.h - 1) <= Math.abs(delta) + 1e-10);
      }
    }
  });
}
