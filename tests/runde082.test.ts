import "./library-adapter";
import { makeTable } from "../src/table";
import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, item } from "../src/model";
import { outsideSlide } from "../src/geometry";
import { wrapCaption } from "../src/shape-label";
import { readDoc } from "../src/validation";
import {
  captureFormat,
  applyFormat,
  makeTemplate,
} from "../src/slide-transfer";

test("Vorschaubeschriftungen behalten Wortgrenzen, Leerzeilen und ganze Unicode-Zeichen", () => {
  const measure = (s: string) => [...s].length;
  assert.deepEqual(wrapCaption("Erste Zeile\n\nZweite", 5, measure), [
    "Erste",
    "Zeile",
    "",
    "Zweit",
    "e",
  ]);
  assert.deepEqual(wrapCaption("🔴🟠🟡", 2, measure), ["🔴🟠", "🟡"]);
});

test("Folienrand berücksichtigt alle vier Kanten und Drehungen", () => {
  const table = item("table", {
    table: makeTable(1, 1),
    x: 10,
    y: 10,
    w: 80,
    h: 80,
  });
  assert.equal(outsideSlide(table, 100, 100), false);
  assert.equal(outsideSlide({ ...table, rotation: 45 }, 100, 100), true);
  for (const xy of [{ x: -1 }, { y: -1 }, { x: 21 }, { y: 21 }])
    assert.equal(outsideSlide({ ...table, ...xy }, 100, 100), true);
});

test("Vertikale Formausrichtung übersteht Dokument-, Vorlagen- und Formattransfer", () => {
  const doc = blank("Formen"),
    sl = doc.slides[0];
  const source = item("shape"),
    dest = item("shape");
  sl.items = [source];
  assert.equal(readDoc(doc).slides[0].items[0].verticalAlign, undefined);
  for (const alignment of ["top", "middle", "bottom"] as const) {
    source.verticalAlign = alignment;
    assert.equal(readDoc(doc).slides[0].items[0].verticalAlign, alignment);
    assert.equal(
      makeTemplate(doc, sl.id, "Formen", "").slides[0].items[0].verticalAlign,
      alignment,
    );
    applyFormat(dest, captureFormat(source));
    assert.equal(dest.verticalAlign, alignment);
  }
  assert.throws(() =>
    readDoc({
      ...doc,
      slides: [{ ...sl, items: [{ ...source, verticalAlign: "baseline" }] }],
    }),
  );
});

test("082-04 · Nachgestellte Leerzeichen erzeugen keine zusätzliche Zeile", () => {
  const width = (s: string) => s.length;
  assert.deepEqual(wrapCaption("ABC   ", 3, width), ["ABC"]);
  assert.deepEqual(wrapCaption("ABC  \n\nDEF", 3, width), ["ABC", "", "DEF"]);
});
