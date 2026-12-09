import test from "node:test";
import assert from "node:assert/strict";
import "./library-adapter";
import { strokeItem, eraseHit, inkColor, navigateStep } from "../src/board";
import {
  blank,
  item,
  slide,
  startLive,
  endLive,
  copyItems,
  clone,
} from "../src/model";
import { readDoc } from "../src/validation";
import { insertSlides, captureSlides } from "../src/slide-transfer";
import { setLayer, stackItems } from "../src/layers";
import { planPrint } from "../src/pdf-compose";
test("Vektorstriche behalten beim Übertragen, Skalieren, Gruppieren und Ebenenwechsel ihren Inhalt", () => {
  const d = blank(),
    s = d.slides[0],
    pen = strokeItem(
      [
        [10, 10],
        [100, 80],
        [110, 100],
      ],
      "pen",
      "#2353ac",
      4,
    );
  pen.group = "g";
  const model = item("app", {
    app: { id: "a", rev: "a".repeat(64), entry: "index.html", name: "Modell" },
  });
  s.items.push(pen, model);
  assert.ok(readDoc(d));
  setLayer(d, s, new Set([pen.id]), "front");
  assert.equal(stackItems(d, s).at(-1).id, pen.id);
  const target = blank();
  target.width /= 2;
  target.height /= 2;
  insertSlides(target, captureSlides(d, [s.id]), 1);
  const pasted = target.slides[1].items.find((i) => i.kind === "ink");
  assert.equal(pasted.w, pen.w / 2);
  assert.notEqual(pasted.group, pen.group);
  assert.deepEqual(pasted.ink, pen.ink);
  assert.ok(readDoc(target));
  const cp = copyItems([pen])[0];
  assert.notEqual(cp.id, pen.id);
  assert.deepEqual(cp.ink, pen.ink);
});
test("Radierpfad trifft Strichsegmente, respektiert Rotation, Sperren, Sichtbarkeit und Objektart", () => {
  const pen = strokeItem(
    [
      [10, 20],
      [110, 20],
    ],
    "pen",
    "#000000",
    4,
  );
  assert.ok(eraseHit(pen, [50, 0], [50, 40], 1));
  assert.equal(eraseHit(pen, [50, 40], [70, 40], 2), false);
  assert.ok(eraseHit({ ...pen, rotation: 90 }, [40, 50], [80, 50], 1));
  for (const state of [
    { hidden: true },
    { locked: true },
    { kind: "shape" as const },
  ])
    assert.equal(eraseHit({ ...pen, ...state }, [50, 0], [50, 40], 2), false);
});
test("Navigation gruppiert gleiche Schritte, überspringt Lücken und kehrt zum vorherigen Zustand zurück", () => {
  const d = blank(),
    s = d.slides[0];
  s.items.push(
    item("shape", { reveal: 2 }),
    item("timer", { reveal: 2 }),
    item("shape", { reveal: 9 }),
    item("shape", { reveal: 5, hidden: true }),
  );
  d.slides.push(slide());
  let state = { index: 0, step: 0 };
  for (const [delta, index, step] of [
    [1, 0, 2],
    [1, 0, 9],
    [1, 1, 0],
    [-1, 0, 9],
    [-1, 0, 2],
    [-1, 0, 0],
    [-1, 0, 0],
  ]) {
    state = navigateStep(d, state.index, state.step, delta);
    assert.deepEqual(state, { index, step });
  }
});
test("PDF-Druckplan erhält Vektoren, Abdeckungen und alle Einblendschritte unter Ausschluss verborgener Elemente", () => {
  const d = blank(),
    s = d.slides[0],
    p = strokeItem(
      [
        [1, 1],
        [9, 9],
      ],
      "marker",
      "#f1be26",
      20,
    );
  s.items.push(
    item("image", { pdfAsset: "orig" }),
    p,
    item("shape", { cover: true, reveal: 2 }),
    item("shape", { hidden: true }),
  );
  const plan = planPrint(d, [0]);
  assert.equal(plan.layers[0].filter((l) => "marker" in l).length, 1);
  assert.deepEqual(
    plan.slices.flatMap((sl) => sl.items).map((i) => i.kind),
    ["shape"],
  );
  assert.equal(inkColor("#000000", true), "#aeaeae");
});
test("Unterrichtsfassung übernimmt Tafelinhalt ohne flüchtige Navigationsdaten, Verwerfen bewahrt Quelle", () => {
  const d = blank(),
    w = {
      version: 1 as const,
      entries: [{ doc: d, folder: "", favorite: false, touched: 1 }],
      folders: [],
      active: d.id,
      live: null,
    };
  const running = startLive(w, 0);
  running.live.doc.slides[0].items.push(
    strokeItem([[3, 5]], "pen", "#000000", 4),
  );
  running.live.step = 3;
  assert.deepEqual(endLive(clone(running), "discard").entries[0].doc, d);
  assert.equal(
    endLive(clone(running), "copy").entries.at(-1).doc.slides[0].items.length,
    1,
  );
  assert.ok(readDoc(endLive(running, "apply").entries[0].doc));
});
