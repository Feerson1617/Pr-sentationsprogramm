import { addPrintTargets, printLayers } from "../src/method-print";
import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, item, copyItems } from "../src/model";
import { adopt, attach, statement } from "../src/living";
import { syncLines, validConnection, world } from "../src/connectors";
import { markBox } from "../src/references";
import { insertSlides } from "../src/slide-transfer";

test("Lebendige Methode – gemeinsame Kopie und Transfer behalten interne Bezüge", () => {
  const d = blank(),
    sl = d.slides[0],
    a = item("shape"),
    b = item("chart");
  sl.items.push(a, b);
  const host = adopt(d, sl, [a.id, b.id])!;
  assert.equal(sl.items.length, 3);
  assert.equal(a.living, host.id);
  const c = statement(d, sl, host);
  sl.items.push(c);
  attach(d, sl, {
    source: c.id,
    target: b.id,
    start: world(b, { x: 0.3, y: 0.1 }),
    end: world(b, { x: 0.5, y: 0.7 }),
  });
  b.rotation = 33;
  b.x += 98;
  b.w += 201;
  syncLines(d);
  const line = sl.items.at(-1)!;
  assert.ok(validConnection(line.connection!));
  const expected = world(b, { x: 0.4, y: 0.4 }),
    actual = world(line, line.connection!.ends[1]);
  assert.ok(Math.hypot(expected.x - actual.x, expected.y - actual.y) < 1e-6);
  const slice = printLayers(d, [{ ...sl, items: [line] }])[0];
  const targets = new Map();
  addPrintTargets(slice.items, targets);
  assert.equal(targets.get(b.id), b);
  assert.equal(targets.get(c.id), c);
  assert.equal(slice.items.length, 1);
  const other = blank();
  insertSlides(other, d, 1);
  for (const items of [copyItems(sl.items, 30), other.slides[1].items]) {
    assert.equal(items.length, 5);
    assert.equal(items[0].living, items[2].id);
    assert.notEqual(items[0].living, a.living);
    assert.deepEqual(
      items[4].connection?.ends.map((e) => e.target),
      [items[3].id, items[1].id],
    );
  }
  sl.items.splice(1, 1);
  syncLines(d);
  assert.ok(!sl.items.some((i) => i.connection));
  sl.items = sl.items.filter((i) => i !== host);
  syncLines(d);
  assert.equal(a.living, undefined);
  assert.equal(c.statement, undefined);
});
test("Ausschnitt – Bildreferenz bei verschobenem Rand, außerhalb und nach Wiederherstellung", () => {
  const d = blank(),
    sl = d.slides[0],
    image = item("image", { w: 400, h: 400, x: 10, y: 15 });
  sl.items.push(image);
  const host = adopt(d, sl, [image.id])!,
    c = statement(d, sl, host);
  sl.items.push(c);
  const start = world(image, { x: 0.4, y: 0.4 });
  attach(d, sl, {
    source: c.id,
    target: image.id,
    start,
    end: start,
    image: { w: 800, h: 800 },
  });
  const mark = sl.items.at(-1)!.connection!.ends[1].mark!;
  image.cropRect = { x: 0.2, y: 0.2, w: 0.4, h: 0.4 };
  assert.equal(markBox(image, mark)?.x, 0.5);
  image.cropRect.x = 0.6;
  assert.equal(markBox(image, mark), undefined);
  delete image.cropRect;
  assert.equal(markBox(image, mark)?.x, 0.4);
});
