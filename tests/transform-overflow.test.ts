import assert from "node:assert/strict";
import test from "node:test";
import { item, type Item } from "../src/model";
import { resizeSelection, type Grip } from "../src/transform";

test("Zu kleine Textflächen lassen sich schrittweise und ohne Rücksprung vergrößern", (t) => {
  // Fixed text metrics isolate the resize calculation from the system fonts.
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      body: { append() {} },
      createElement: () => ({
        isConnected: true,
        style: {},
        setAttribute() {},
        scrollWidth: 50,
        scrollHeight: 30,
        getBoundingClientRect: () => ({ height: 30 }),
      }),
    },
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const resize = (it: Item, grip: Grip, x: number, y: number) => ({
    ...it,
    ...resizeSelection([it], grip, { x, y }).changes.get(it.id),
  });
  const text = item("text", { html: "ABC", w: 100, h: 10, size: 30 });
  for (const y of [26, 23, 20, 19.5, 19, 10, 2]) {
    const next = resize(text, "s", 0, y);
    assert.ok(Math.abs(next.h - (text.h + y)) < 1e-6);
    assert.equal(next.y, text.y);
    assert.equal(next.size, text.size);
  }
  const partial = resize(text, "s", 0, 7);
  assert.ok(resize(partial, "s", 0, -6).h >= partial.h - 1e-6);
  assert.ok(resize(partial, "e", -85, 0).w > 49);
  const repaired = resize(partial, "s", 0, 20);
  assert.ok(resize(repaired, "s", 0, -30).h >= 29.98);

  const shape = item("shape", { html: "ABC", w: 25, h: 50, size: 30 });
  const wider = resize(shape, "w", -5, 0);
  assert.equal(wider.w, 30);
  assert.equal(wider.x + wider.w, shape.x + shape.w);
  assert.equal(wider.size, shape.size);
  assert.ok(resize(wider, "e", -10, 0).w >= wider.w - 1e-6);
  assert.ok(resize(wider, "s", 0, -40).h > 34);

  const timer = item("timer", { x: 340, w: 110, h: 110 });
  const group = [text, timer];
  const larger = resizeSelection(group, "se", { x: 30, y: 10 }).changes;
  assert.ok(larger.get(text.id)!.h! > text.h);
  assert.ok(larger.get(timer.id)!.w! > timer.w);
  const smaller = resizeSelection(group, "e", { x: -180, y: 0 }).changes;
  assert.ok(smaller.get(timer.id)!.w! >= 104);
  assert.ok(smaller.get(timer.id)!.w! < timer.w);
});
