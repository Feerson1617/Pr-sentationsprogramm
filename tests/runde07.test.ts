import test from "node:test";
import assert from "node:assert/strict";
import { item, blank, copyItems } from "../src/model";
import { makeTable, structure, pasteCells, validTable } from "../src/table";
import { dragEnd, world, syncLines } from "../src/connectors";
import { insertSlides, captureSlides } from "../src/slide-transfer";
import { resizeSelection } from "../src/transform";
test("TSV wächst rechteckig, behält Zellstile, Undo-Ausgangsdaten bleiben unverändert", () => {
  const t = makeTable(2, 2);
  t.cells[1][1].fill = "#221144";
  const v = pasteCells(t, 1, 1, "A\tB\r\nC\tD\r\n");
  assert.ok(validTable(v));
  assert.equal(v.cells[2][2].text, "D");
  assert.equal(v.cells[1][1].fill, t.cells[1][1].fill);
  assert.equal(t.cells[1][1].text, "");
  for (const axis of ["rows", "cols"] as const)
    assert.deepEqual(structure(structure(t, axis, 0, 1), axis, 1, -1), t);
  assert.throws(() => makeTable(0, 2));
  assert.throws(() => pasteCells(t, 0, 1, "x\t".repeat(65)));
  assert.ok(!validTable({ ...t, cols: [NaN, 1] }));
});
test("Tabellenschrift, Innenabstand in em und Rahmen folgen der Eckskalierung", () => {
  const t = item("table"),
    p = resizeSelection([t], "se", { x: t.w, y: t.h }).changes.get(t.id)!;
  assert.equal(p.size, t.size! * 2);
  assert.equal(p.strokeWidth, t.strokeWidth! * 2);
  assert.equal(
    resizeSelection([t], "e", { x: t.w, y: 0 }).changes.get(t.id)!.size,
    undefined,
  );
});
test("Linien folgen lokalen Ankern bei Drehung und Größe, Kopie + Transfer binden intern, Löschen löst am letzten Ort", () => {
  const d = blank(),
    a = item("shape"),
    b = item("shape", { x: 760, rotation: 38 }),
    anchor = { x: 0.2, y: 0.4 };
  let line = item("shape", { shape: "arrow" });
  line = dragEnd(line, 0, world(a, anchor), [a, b]);
  line = dragEnd(line, 1, world(b, anchor), [a, b]);
  d.slides[0].items = [a, b, line];
  a.x += 100;
  b.rotation += 50;
  b.h *= 1.6;
  syncLines(d);
  line = d.slides[0].items[2];
  function close(a: { x: number; y: number }, b: { x: number; y: number }) {
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-6);
  }
  close(world(line, line.connection!.ends[0]), world(a, anchor));
  close(world(line, line.connection!.ends[1]), world(b, anchor));
  const copies = copyItems([a, b, line], 24);
  assert.equal(copies[2].connection!.ends[0].target, copies[0].id);
  assert.equal(copies[2].connection!.ends[1].target, copies[1].id);
  const other = blank();
  other.width = 960;
  insertSlides(other, captureSlides(d, [d.slides[0].id]), 1);
  const [ac, bc, lc] = other.slides[1].items;
  assert.equal(lc.connection!.ends[1].target, bc.id);
  close(world(lc, lc.connection!.ends[0]), world(ac, anchor));
  const last = world(b, anchor);
  d.slides[0].items = [a, line];
  syncLines(d);
  const unbound = d.slides[0].items[1];
  assert.equal(unbound.connection!.ends[1].target, undefined);
  close(world(unbound, unbound.connection!.ends[1]), last);
  const single = copyItems([line], 0, new Set(), false)[0];
  assert.ok(single.connection!.ends.every((e) => !e.target));
});
