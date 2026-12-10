import { rotateSelection } from "../src/transform";
import { test } from "node:test";
import a from "node:assert/strict";
import { makeTable, validTable, pasteCells } from "../src/table";
import {
  alterTracks,
  resizeGrid,
  validRange,
  inRange,
} from "../src/table-edit";
import {
  gridTracks,
  frameFloor,
  cellMinimum,
  gridStyle,
  fitTableFrame,
} from "../src/table-layout";
import { constrainGeometry } from "../src/geometry";
import { blank, item, slide, copyItems } from "../src/model";
import {
  resizeSelection,
  grips,
  gripPoint,
  selectionFrame,
} from "../src/transform";
import {
  captureSlides,
  makeTemplate,
  insertSlides,
} from "../src/slide-transfer";
import { stackItems } from "../src/layers";
import { dragEnd, world } from "../src/connectors";
import { labelBox } from "../src/shape-label";
import { styleItem } from "../src/design";
import { readDoc } from "../src/validation";
import { LibraryStore } from "./library-adapter";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
const near = (x: number, y: number) =>
  a.ok(Math.abs(x - y) < 1e-6, `${x} ≉ ${y}`);
test("R08-01 · 1–64 Achsenwerte an beiden Grenzen, keine Änderung bei gleichem oder fast gleichem Gewicht", () => {
  for (const axis of ["rows", "cols"] as const)
    for (let n = 1; n <= 64; n++) {
      const t = makeTable(axis === "rows" ? n : 1, axis === "cols" ? n : 1),
        all = [...t[axis].keys()];
      for (const v of [0.1, 100]) {
        t[axis].fill(v);
        a.equal(alterTracks(t, axis, "equal", all), t);
      }
      t[axis][0] = 100 - 1e-13;
      a.equal(alterTracks(t, axis, "equal", all), t);
      t[axis] = all.map((i) => (i % 2 ? 0.1 : 100));
      const next = alterTracks(t, axis, "equal", all);
      a.ok(validTable(next));
      a.ok(next[axis].every((v) => v === next[axis][0]));
      near(
        next[axis][0],
        (Math.ceil(n / 2) * 100 + Math.floor(n / 2) * 0.1) / n,
      );
      const doc = blank();
      doc.slides[0].items = [item("table", { table: next })];
      a.ok(readDoc(doc));
    }
});
test("R08-01 · letzte gültige Datei bleibt nach bewusst beschädigtem Gewicht erhalten", async (t) => {
  const d = await mkdtemp(join(tmpdir(), "folio-081-datei-"));
  t.after(() => rm(d, { recursive: true, force: true }));
  const root = join(d, "M");
  await mkdir(root);
  const st = new LibraryStore(root, join(d, "P"));
  await st.open();
  const doc = blank(),
    obj = item("table", { table: makeTable(2, 6) });
  doc.slides[0].items = [obj];
  obj.table!.cols.fill(0.1);
  const save = () =>
    st.save({
      changes: [
        {
          type: "project",
          id: doc.id,
          value: { doc, folder: "", favorite: false, touched: 1 },
        },
      ],
      active: doc.id,
      live: null,
    });
  await save();
  obj.table = alterTracks(obj.table!, "cols", "equal", [0, 1, 2, 3, 4, 5]);
  await save();
  obj.table!.cols[0] = 0.09999999999999999;
  await a.rejects(save(), /Ungültige Tabelle/);
  const saved = await new LibraryStore(root, join(d, "P")).open();
  a.deepEqual(
    saved.entries[0].doc.slides[0].items[0].table.cols,
    Array(6).fill(0.1),
  );
});
test("R08-02/03 · Rahmen, Linien und tatsächlich verfügbare Fläche bei allen Achsanzahlen", () => {
  for (const axis of ["rows", "cols"] as const)
    for (let n = 1; n <= 64; n++)
      for (const gap of [0, 0.5, 2, 50, 4096]) {
        const t = makeTable(axis === "rows" ? n : 1, axis === "cols" ? n : 1);
        t[axis] = t[axis].map((_, i) => (i % 2 ? 100 : 0.1));
        const it = item("table", { table: t, w: 8, h: 4, strokeWidth: gap }),
          length = axis === "rows" ? it.h : it.w,
          tracks = gridTracks(t[axis], length, gap, cellMinimum[axis]);
        a.ok(tracks.every((k) => k.width + 1e-6 >= cellMinimum[axis]));
        near(tracks.reduce((s, k) => s + k.width, 0) + gap * (n + 1), length);
        a.ok(!gridStyle(t[axis], length, gap, axis).includes("NaN"));
      }
  const it = item("table", { w: 160, h: 120, table: makeTable(1, 1) });
  it.table = pasteCells(
    it.table!,
    0,
    0,
    Array.from({ length: 64 }, () => Array(64).fill("Ü")),
  );
  constrainGeometry(it);
  a.equal(it.h, 1410);
  a.equal(it.w, 1922);
  a.equal(it.table.cells[63][63].text, "Ü");
  it.strokeWidth = 50;
  constrainGeometry(it);
  a.equal(it.h, 4530);
  it.table = alterTracks(it.table, "rows", "delete", [62, 63]);
  fitTableFrame(it);
  a.equal(it.table.rows.length, 62);
  const raw = blank();
  raw.slides[0].items = [{ ...it, w: 1, h: 1 }];
  const fixed = readDoc(raw).slides[0].items[0];
  a.ok(fixed.h >= frameFloor(fixed, "rows"));
  a.equal(raw.slides[0].items[0].h, 1);
});
test("Acht Griffe, Gruppen, Rotation und Transfer respektieren die Zellfläche", () => {
  const tab = item("table", { rotation: 24, w: 300, h: 212, strokeWidth: 4 }),
    shape = item("shape", { x: 450, y: 385, rotation: -12 });
  for (const parts of [[tab], [tab, shape]])
    for (const grip of Object.keys(grips) as (keyof typeof grips)[]) {
      const [x, y] = grips[grip],
        f = selectionFrame(parts),
        p = gripPoint(f, x, y),
        opp = gripPoint(f, -x, -y);
      const result = resizeSelection(parts, grip, {
          x: (opp.x - p.x) * 1.5,
          y: (opp.y - p.y) * 1.5,
        }),
        next = { ...tab, ...result.changes.get(tab.id) };
      a.ok(
        next.w >= frameFloor(next, "cols") &&
          next.h >= frameFloor(next, "rows"),
      );
      a.deepEqual(next.table, tab.table);
      const fixed = gripPoint(
        selectionFrame(
          parts.map((v) => ({ ...v, ...result.changes.get(v.id) })),
        ),
        -x,
        -y,
      );
      near(fixed.x, opp.x);
      near(fixed.y, opp.y);
    }
  const from = blank(),
    to = blank();
  from.slides[0].items = [tab];
  to.width = 400;
  to.height = 300;
  insertSlides(to, captureSlides(from, [from.slides[0].id]), 1);
  const transferred = to.slides[1].items[0];
  a.ok(transferred.w >= frameFloor(transferred, "cols"));
  a.ok(transferred.h >= frameFloor(transferred, "rows"));
  const weights = [0.1, 1, 10, 3],
    len = 540,
    gap = 2;
  const before = gridTracks(weights, len, gap, 28);
  const after = gridTracks(
    resizeGrid(weights, 2, 25, len, gap, "cols"),
    len,
    gap,
    28,
  );
  near(before[0].width, after[0].width);
  near(before[1].width, after[1].width);
  near(after[2].width - before[2].width, 25);
});
test("Vorlagen lokalisieren globale Timer und Verbindungen auch aus 0.8-Dateien; normale Folienkopie behält globale Platzierung", () => {
  const source = blank(),
    owner = source.slides[0],
    local = slide();
  source.slides.push(local);
  const timer = item("timer", { global: true, group: "g" }),
    b = item("shape", { x: 500, group: "g", global: true }),
    line = dragEnd(
      item("shape", { shape: "arrow", global: true }),
      1,
      world(b, { x: 0.5, y: 0.5 }),
      [b],
    );
  owner.items = [timer, b, line];
  local.order = [line.id, b.id, timer.id];
  const template = makeTemplate(source, local.id, "Versuch", "");
  const target = blank();
  target.slides.push(slide());
  const before = structuredClone(target.slides);
  insertSlides(target, template, 1);
  a.deepEqual([target.slides[0], target.slides[2]], before);
  a.equal(stackItems(target, target.slides[0]).length, 0);
  a.equal(stackItems(target, target.slides[2]).length, 0);
  const parts = stackItems(target, target.slides[1]);
  a.deepEqual(
    parts.map((p) => p.kind),
    ["shape", "shape", "timer"],
  );
  a.ok(parts.every((p) => !p.global));
  a.equal(parts[0].connection!.ends[1].target, parts[1].id);
  a.equal(parts[1].group, parts[2].group);
  parts[2].global = true;
  a.equal(stackItems(target, target.slides[0]).length, 1);
  const normal = blank();
  insertSlides(normal, captureSlides(source, [local.id]), 1);
  a.equal(stackItems(normal, normal.slides[0]).length, 3);
});
test("Zellbereiche, Anker und Mehrfachauswahl bleiben bei verkleinerter Tabelle gültig", () => {
  const t = makeTable(2, 2);
  for (const ext of [
    { axis: "rows" as const, indices: [3, 17] },
    { axis: "cols" as const, indices: [0, 8] },
    { cells: ["31-3", "8-0"] },
    { anchor: [23, 14] as [number, number] },
  ]) {
    const s = validRange({ id: "a", r: 4, c: 8, ...ext }, t);
    a.ok(s.r < 2 && s.c < 2);
    a.ok(t.cells.some((row, r) => row.some((_, c) => inRange(s, r, c))));
  }
});
test("Formbeschriftung bleibt beim Kopieren, Vorlagentransfer und Seitenzug erhalten, skaliert an den Ecken", () => {
  for (const type of [
    "rect",
    "round",
    "ellipse",
    "triangle",
    "line",
    "arrow",
  ] as const) {
    const it = item("shape", {
      shape: type,
      html: "<b>Diffusion</b>",
      size: 24,
      rotation: 0,
      w: 200,
      h: 100,
    });
    for (const grip of Object.keys(grips) as (keyof typeof grips)[]) {
      const [x, y] = grips[grip],
        z = {
          ...it,
          ...resizeSelection([it], grip, { x: x * 20, y: y * 10 }).changes.get(
            it.id,
          ),
        };
      near(z.size!, x && y ? 26.4 : 24);
      a.equal(z.html, it.html);
      if (x && y && !["line", "arrow"].includes(type)) {
        near(labelBox(z).x, 1.1 * labelBox(it).x);
      }
    }
    const copy = copyItems([it])[0];
    a.notEqual(copy.id, it.id);
    a.equal(copy.html, it.html);
    const d = blank();
    d.slides[0].items = [it];
    const tmpl = makeTemplate(d, d.slides[0].id, "Begriffe", "");
    const target = blank();
    target.width /= 2;
    insertSlides(target, tmpl, 1);
    a.equal(target.slides[1].items[0].size, 12);
    a.equal(target.slides[1].items[0].html, it.html);
    styleItem(it, { size: 31, font: "Nunito", color: "#123456" });
    a.equal(it.font, "Nunito");
    a.equal(it.size, 31);
  }
});

test("Drehgriff erhält Gruppenabstände und Seitenmaße, rastet bei 15 Grad ein und lässt freie Winkel zu", () => {
  const items = [
    item("shape", { x: 10, y: 120, w: 200, h: 100, rotation: 12 }),
    item("text", { x: 220, y: 280, w: 180, h: 80, rotation: 43 }),
  ];
  for (const [request, snap, expected] of [
    [28, true, 30],
    [28, false, 28],
    [-44, true, -45],
    [38, true, 38],
  ] as const) {
    const { changes, delta } = rotateSelection(items, request, snap);
    near(delta, expected);
    const centers = (v: typeof items) =>
      v.map((it) => [it.x + it.w / 2, it.y + it.h / 2]);
    const distance = (v: number[][]) =>
      Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]);
    const result = items.map((it) => ({ ...it, ...changes.get(it.id) }));
    near(distance(centers(result)), distance(centers(items)));
    result.forEach((v, i) => {
      near(v.rotation, items[i].rotation + expected);
      near(v.w, items[i].w);
      near(v.h, items[i].h);
    });
  }
});
test("Alte Formabdeckung und neue Textabdeckung behalten Inhalte, Link und Schritt auch in der Einzelfolienvorlage", () => {
  const d = blank(),
    target = slide();
  d.slides.push(target);
  const items = [
    item("shape", {
      cover: true,
      html: "<b>Hilfe</b>",
      link: target.id,
      reveal: 2,
    }),
    item("text", { cover: true, html: "Antwort", reveal: 1 }),
  ];
  d.slides[0].items = items;
  const doc = d;
  a.equal(doc.slides[0].items[0].link, target.id);
  a.equal(doc.slides[0].items[0].cover, true);
  const dest = blank();
  insertSlides(dest, makeTemplate(doc, doc.slides[0].id, "Hilfe", ""), 1);
  dest.slides[1].items.forEach((v, i) => {
    a.equal(v.cover, true);
    a.equal(v.html, items[i].html);
    a.equal(v.reveal, items[i].reveal);
  });
});
