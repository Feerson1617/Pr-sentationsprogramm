import test from "node:test";
import assert from "node:assert/strict";
import { blank, item, slide, copyItems, clone } from "../src/model";
import { parseTSV, makeTable, pasteCells } from "../src/table";
import { applyDesign, styleItem, validDesign } from "../src/design";
import {
  makeTemplate,
  captureSlides,
  insertSlides,
  removeSlides,
  moveSlides,
} from "../src/slide-transfer";
import { readDoc, readWorkspace } from "../src/validation";
import "./library-adapter";
test("TSV dekodiert gekapselte Tabs, Zeilenumbrüche, Leerfelder und Anführungszeichen", () => {
  for (const nl of ["\r\n", "\r", "\n"]) {
    const t = parseTSV(
      '"Grün' + nl + 'Gelb"\t"1\t2"\t"„Maß“ ""Öl"""' + nl + "\tß\t" + nl,
    );
    assert.deepEqual(t, [
      ["Grün\nGelb", "1\t2", '„Maß“ "Öl"'],
      ["", "ß", ""],
    ]);
  }
  assert.deepEqual(parseTSV('""\t\n\n'), [["", ""], [""]]);
  assert.deepEqual(parseTSV('"kein Ende'), [['"kein Ende']]);
  const base = makeTable(2, 2);
  base.cells[1][1] = { text: "Original", fill: "#334455", align: "center" };
  const out = pasteCells(base, 1, 1, '"ä\nö"\t"x\ty"\nEnde');
  assert.deepEqual(out.cells[1][1], {
    text: "ä\nö",
    fill: "#334455",
    align: "center",
  });
  assert.equal(out.cells[1][2].text, "x\ty");
  assert.equal(out.cells[2][2].text, "");
  assert.equal(base.cells[1][1].text, "Original");
  assert.throws(() => pasteCells(base, 63, 0, "a\nb"));
  assert.throws(() => parseTSV('"unvollständig\tBlock'));
});
test("Nur gesetzte Präsentationsvorgaben wirken auf neue oder ausdrücklich aktualisierte Objekte", () => {
  const d = blank(),
    t = item("text"),
    tab = item("table"),
    locked = item("shape", { locked: true });
  tab.table!.cells[0][0].fill = "#ffffee";
  d.slides[0].items = [t, tab, locked];
  d.slides.push({ ...slide(), bgAsset: "held" });
  d.design = {
    bg: "#225588",
    size: 36,
    strokeWidth: 5,
    fill: "#663322",
    font: "Nunito",
    palette: ["#ffffff"],
  };
  assert.equal(t.size, 30);
  assert.equal(styleItem(item("text"), d.design).size, 36);
  assert.equal(styleItem(item("table"), { bg: "#ffffff" }).size, 26);
  const before = clone(d);
  applyDesign(d);
  assert.equal(t.size, 36);
  assert.equal(tab.font, "Nunito");
  assert.equal(tab.table!.cells[0][0].fill, "#ffffee");
  assert.deepEqual(locked, before.slides[0].items[2]);
  assert.equal(d.slides[1].bg, before.slides[1].bg);
  assert.ok(validDesign(d.design));
  assert.equal(validDesign({ size: NaN }), false);
  assert.equal(validDesign({ palette: ["red"] }), false);
});
test("Links überdauern Reihenfolge und Namen; Kopien lösen projektfremde gleichnamige und gleich identifizierte Ziele", () => {
  const d = blank(),
    a = d.slides[0],
    b = slide(),
    c = slide();
  d.slides.push(b, c);
  a.items.push(item("shape", { link: b.id }), item("timer", { link: c.id }));
  b.items.push(item("camera", { link: a.id }));
  b.name = "Hilfe";
  moveSlides(d, [b.id], 0);
  assert.equal(a.items[0].link, b.id);
  const snap = captureSlides(d, [a.id, b.id]),
    copy = blank();
  copy.slides[0].id = c.id;
  let ids = insertSlides(copy, snap, 1);
  assert.equal(copy.slides[2].items[0].link, ids[0]);
  assert.equal(copy.slides[2].items[1].link, undefined);
  assert.equal(copy.slides[1].items[0].link, ids[1]);
  ids = insertSlides(d, snap, 3);
  assert.equal(d.slides[4].items[1].link, c.id);
  removeSlides(d, [b.id]);
  assert.equal(a.items[0].link, undefined);
  assert.equal(d.slides[3].items[0].link, ids[0]);
  assert.equal(copyItems(a.items, 0, new Set(), false)[1].link, undefined);
  assert.ok(readDoc(copy).slides[1].items[0].link);
});
test("Persönliche Vorlage enthält die eigene Folie und geerbte Ebenen, ohne Sitzungszustand oder externe Links", async () => {
  const d = blank(),
    a = d.slides[0],
    b = slide();
  d.slides.push(b);
  a.items = [item("timer", { seconds: 92, global: true })];
  b.items = [
    item("shape", { link: a.id, group: "g", reveal: 2 }),
    item("shape", { group: "g" }),
  ];
  b.order = [b.items[1].id, a.items[0].id, b.items[0].id];
  b.notes = "Vergleichen";
  d.design = { color: "#445566" };
  const t = makeTemplate(d, b.id, " Arbeitsauftrag ", " Physik ");
  assert.equal(t.slides.length, 1);
  assert.equal(t.template?.category, "Physik");
  assert.equal(t.name, "Arbeitsauftrag");
  assert.equal(t.slides[0].items[0].link, undefined);
  const stored = clone(t);
  const target = blank();
  target.width = 960;
  insertSlides(target, t, 1);
  const p = target.slides[1];
  assert.equal(p.notes, b.notes);
  assert.equal(p.items[0].w, b.items[0].w * 0.75);
  assert.equal(p.items[2].seconds, 92);
  assert.equal(p.items[0].group, p.items[1].group);
  assert.equal(p.items[0].reveal, 2);
  assert.deepEqual(p.order, [p.items[1].id, p.items[2].id, p.items[0].id]);
  p.items[0].fill = "#aaaaaa";
  assert.deepEqual(stored, t);
  assert.deepEqual(readDoc(t).template, t.template);
  const issues: string[] = [];
  const w = await readWorkspace(
    {
      version: 1,
      folders: [],
      active: t.id,
      live: null,
      entries: [t, target].map((doc) => ({
        doc,
        folder: "",
        favorite: false,
        touched: 1,
      })),
    },
    issues,
  );
  assert.deepEqual(issues, []);
  assert.equal(w.active, target.id);
});
import {
  alterTracks,
  resizeTracks,
  inRange,
  formatCells,
} from "../src/table-edit";
test("Innere Trenner tauschen nur Maße mit dem Nachbarn und begrenzen kleine Zellen", () => {
  const w = [1, 2, 1, 1],
    p = resizeTracks(w, 1, 44, 505, 1, 25);
  assert.equal(p[0], 1);
  assert.equal(p[3], 1);
  assert.equal(p[1] + p[2], 3);
  assert.ok(p[1] > 2);
  const tiny = resizeTracks(w, 0, -9999, 505, 1, 25);
  assert.ok(tiny[0] >= 0.25);
  assert.equal(tiny[0] + tiny[1], 3);
  assert.deepEqual(w, [1, 2, 1, 1]);
  assert.deepEqual(resizeTracks([0.1, 0.1], 0, -80, 10, 5, 20), [0.1, 0.1]);
});
test("Randaktionen bewahren Text, Zellstile, unabhängige Kopien, Achsenauswahl und Grenzen", () => {
  const t = makeTable(3, 3);
  t.rows = [1, 3, 2];
  t.cells[1][1] = { text: "Öl", bold: true, fill: "#223344", align: "center" };
  const newRow = alterTracks(t, "rows", "insert", [], 1);
  assert.equal(newRow.cells[1][1].text, "");
  assert.equal(newRow.cells[2][1].text, "Öl");
  const dup = alterTracks(t, "cols", "duplicate", [1]);
  assert.deepEqual(dup.cells[1][1], dup.cells[1][2]);
  dup.cells[1][2].text = "Neu";
  assert.equal(dup.cells[1][1].text, "Öl");
  assert.deepEqual(alterTracks(dup, "cols", "delete", [2]), t);
  assert.deepEqual(alterTracks(t, "rows", "equal", [0, 1]).rows, [2, 2, 2]);
  assert.equal(alterTracks(t, "rows", "delete", [0, 1, 2]), t);
  const selection = {
    id: "t",
    r: 1,
    c: 1,
    axis: "cols" as const,
    indices: [0, 2],
  };
  const styled = formatCells(t, selection, { color: "#334455" });
  assert.equal(styled.cells[0][2].color, "#334455");
  assert.deepEqual(styled.cells[1][1], t.cells[1][1]);
  assert.ok(inRange({ id: "t", r: 1, c: 1, anchor: [2, 2] }, 2, 1));
  assert.ok(!inRange({ id: "t", r: 1, c: 1, cells: ["2-1", "1-1"] }, 2, 2));
});
