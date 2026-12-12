import test from "node:test";
import assert from "node:assert/strict";
import { blank, slide, item, clone, copyItems } from "../src/model";
import {
  applyFormat,
  captureFormat,
  captureSlides,
  insertSlides,
  moveSlides,
  removeSlides,
  selectionProject,
} from "../src/slide-transfer";
import { stackItems } from "../src/layers";
test("Folienübernahme bewahrt PDF-Originale, Widgetrevisionen, Gruppen und Ebenen bei Medienkollision", () => {
  const source = blank(),
    [owner] = source.slides,
    first = slide(),
    second = slide();
  source.slides.push(first, second);
  const app = item("app", {
    global: true,
    app: {
      id: "bio",
      name: "Biologie",
      entry: "index.html",
      rev: "a".repeat(64),
    },
  });
  owner.items.push(app);
  const picture = item("image", {
    asset: "bild",
    pdfAsset: "original",
    pdfPage: 2,
    group: "g",
  });
  const text = item("text", { group: "g", targetIds: [app.id, picture.id] });
  first.items.push(picture, text);
  first.order = [picture.id, app.id, text.id];
  second.bgAsset = "bild";
  source.media = { bild: "PNG", original: "PDF", anderes: "B" };
  const saved = clone(source),
    snap = captureSlides(source, [second.id, first.id]),
    target = blank();
  target.media.bild = "bestehendes Bild";
  insertSlides(target, snap, 1);
  const [other, a, b] = target.slides;
  const [img, global, t] = stackItems(target, a);
  assert.deepEqual(t.targetIds, [global.id, img.id]);
  assert.equal(global.app.rev, app.app.rev);
  assert.equal(t.group, img.group);
  assert.notEqual(t.group, "g");
  assert.notEqual(img.id, picture.id);
  assert.equal(target.media[img.asset], "PNG");
  assert.equal(target.media[img.pdfAsset], "PDF");
  assert.equal(b.bgAsset, img.asset);
  assert.equal(target.media.bild, "bestehendes Bild");
  assert.equal(target.media.anderes, undefined);
  assert.ok(stackItems(target, other).some((i) => i === global));
  assert.deepEqual(source, saved);
  insertSlides(source, snap, 2);
  assert.equal(
    source.slides.flatMap((s) => s.items.filter((it) => it.global)).length,
    1,
  );
  const portable = selectionProject(snap);
  assert.equal(portable.slides.length, 2);
  assert.notEqual(portable.id, source.id);
});
test("Gemeinsames Verschieben und Löschen bewahrt Reihenfolge und globale Elemente", () => {
  const d = blank(),
    a = d.slides[0],
    b = slide(),
    c = slide(),
    e = slide();
  d.slides.push(b, c, e);
  const timer = item("timer", { global: true });
  b.items.push(timer);
  moveSlides(d, [e.id, b.id], 0);
  assert.deepEqual(
    d.slides.map((s) => s.id),
    [b.id, e.id, a.id, c.id],
  );
  removeSlides(d, [e.id, b.id]);
  assert.deepEqual(
    d.slides.map((s) => s.id),
    [a.id, c.id],
  );
  assert.ok(stackItems(d, c).includes(timer));
  removeSlides(d, [a.id, c.id]);
  assert.equal(d.slides.length, 2);
});
test("Formatübertragung erhält Inhalt, Sperre, Identität, Geometrie und Laufzeitkonfiguration", () => {
  const source = item("timer", { color: "red", seconds: 7, global: true }),
    target = item("timer", { seconds: 61, x: 9, sound: true }),
    before = clone(target);
  applyFormat(target, captureFormat(source));
  assert.deepEqual(target, { ...before, color: "red" });
  const text = item("text", { html: "Lernziel", locked: true }),
    orig = clone(text);
  applyFormat(text, captureFormat(item("text", { size: 12 })));
  assert.deepEqual(orig, text);
  applyFormat(target, captureFormat(text));
  assert.equal(target.seconds, 61);
});
test("CA-03 · Medien treffen auf Dokument-, Folien-, Objekt- und Gruppenkennungen", () => {
  const target = blank(),
    s = target.slides[0],
    obj = item("shape", { group: "unterricht" });
  s.items.push(obj);
  const source = blank();
  for (const id of [target.id, s.id, obj.id, obj.group]) {
    source.media[id] = "data:image/png;base64,QQ==";
    source.slides[0].items.push(item("image", { asset: id }));
  }
  insertSlides(target, captureSlides(source, [source.slides[0].id]), 1);
  const keys = [
    target.id,
    ...Object.keys(target.media),
    ...target.slides.flatMap((sl) => [
      sl.id,
      ...sl.items.flatMap((it) => (it.group ? [it.id, it.group] : [it.id])),
    ]),
  ];
  assert.equal(keys.length, new Set(keys).size);
  for (const it of target.slides[1].items)
    assert.equal(target.media[it.asset], source.media[obj.id]);
});
test("Ausrichten am gedrehten Gruppenrahmen, sechs Bildschirmpixel Toleranz, Mitte, Kanten und Abstände", async () => {
  const { bounds, scaled, snapAxis, slidePoint } =
    await import("../src/geometry");
  const a = item("shape", { x: 10, y: 15, w: 60, h: 20, rotation: 90 }),
    b = item("timer", { x: 100, y: 25, w: 80, h: 80 });
  const box = bounds([a, b]);
  assert.equal(box.x, 30);
  assert.equal(box.y, -5);
  assert.equal(box.w, 150);
  assert.equal(box.h, 110);
  const ratio = 1.5;
  const x = scaled(a, box, ratio),
    y = scaled(b, box, ratio);
  assert.equal(y.x - x.x, (b.x - a.x) * ratio);
  for (const scale of [0.5, 1, 1.8]) {
    const delta = 5 / scale;
    const fit = snapAxis(640 - 75 + delta, 150, 1280, [], 6 / scale);
    assert.equal(fit.line, 640);
    assert.ok(Math.abs(fit.delta + delta) < 0.001);
    assert.equal(
      snapAxis(640 - 75 + 7 / scale, 150, 1280, [], 6 / scale),
      undefined,
    );
  }
  assert.equal(
    snapAxis(
      113,
      30,
      500,
      [
        { start: 50, size: 30 },
        { start: 82, size: 30 },
      ],
      4,
    ).line,
    112,
  );
  assert.deepEqual(
    slidePoint(
      200,
      190,
      { left: 40, top: 70, width: 640, height: 480 },
      960,
      720,
    ),
    { x: 240, y: 180 },
  );
});

test("Objektkopien binden Verweise innerhalb der Auswahl neu und lösen fremde Ziele beim Projektwechsel", () => {
  const a = item("shape"),
    b = item("timer"),
    line = item("shape", { shape: "arrow", targetIds: [a.id, b.id] });
  const [ac, bc, lc] = copyItems([a, b, line], 24, new Set(), false);
  assert.deepEqual(lc.targetIds, [ac.id, bc.id]);
  assert.deepEqual(line.targetIds, [a.id, b.id]);
  assert.equal(copyItems([line], 24, new Set(), false)[0].targetIds, undefined);
  assert.deepEqual(copyItems([line])[0].targetIds, [a.id, b.id]);
});
