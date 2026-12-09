import test from "node:test";
import assert from "node:assert/strict";
import { blank, slide, item, clone } from "../src/model";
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
