import { test } from "node:test";
import assert from "node:assert/strict";
import {
  workshop,
  workshopLayout,
  newCard,
  inclination,
  validWorkshop,
  dropCards,
} from "../src/workshop";
import { methodPages } from "../src/method-print";
import { blank, item, documentVersion } from "../src/model";
function check(b: ReturnType<typeof workshop>) {
  const view = workshopLayout(b, 1220, 670);
  for (const p of view.places) {
    assert.ok(p.y >= 64 && p.y + p.h < 670);
    if (p.zone === "beam")
      assert.ok(
        Math.abs(
          (p.x + p.w / 2 - view.center) / view.radius - p.card.position!,
        ) < 1e-10,
      );
    for (const q of view.places)
      if (q !== p && q.page === p.page)
        assert.ok(
          p.y + p.h <= q.y ||
            q.y + q.h <= p.y ||
            p.x + p.w <= q.x ||
            q.x + q.w <= p.x,
        );
  }
  assert.equal(new Set(view.places.map((p) => p.card.id)).size, b.cards.length);
  return view;
}
for (const n of [10, 20, 30, 50])
  test("Wippe – " + n + " Karten, Stapel, Entnahme, Seiten und PDF", () => {
    const b = workshop("balance");
    b.cards = Array.from({ length: n }, (_, i) => ({
      ...newCard("Beitrag ".repeat((i % 9) + 1)),
      position: i % 2 ? 0.988 : 0.989,
    }));
    assert.ok(validWorkshop(b));
    const view = check(b);
    assert.ok(inclination(b.cards) > 0.99);
    assert.ok(view.pageCount.get("beam")! > 1);
    const i = Math.floor(n / 2),
      picked = b.cards[i];
    dropCards(b, [picked.id], view.main + 50, 220, view);
    assert.equal(picked.position, null);
    check(b);
    const d = blank();
    d.slides[0].items.push(item("workshop", { workshop: b, w: 1220, h: 670 }));
    assert.equal(documentVersion(d), 3);
    const output = methodPages(d, [0]);
    assert.ok(output.pages.length > 1);
    assert.equal(d.slides.length, 1);
    b.cards.pop();
    check(b);
  });
test("Wippe – Neigung unabhängig von Farbe, Format, Länge, Höhe und Ablage", () => {
  const b = workshop("balance");
  b.cards = [
    { ...newCard("a"), position: -0.6 },
    { ...newCard("lang ".repeat(120)), position: 0.6 },
    newCard(),
  ];
  b.cards[1].style = { size: 30, bold: true };
  assert.equal(inclination(b.cards), 0);
  for (let i = 0; i < 80; i++) {
    const view = check(b);
    dropCards(b, [b.cards[0].id], view.center + 71, 130 + i, view);
    assert.equal(b.cards[0].position, 71 / view.radius);
  }
  const n = inclination(b.cards);
  b.cards[0].text = "länger";
  b.cards[0].color = "#ff0000";
  assert.equal(inclination(b.cards), n);
  b.cards[0].position = 1.1;
  assert.ok(!validWorkshop(b));
  b.cards[0].position = null;
  b.cards[0].id = b.cards[1].id;
  assert.ok(!validWorkshop(b));
});

import { positionMap } from "../src/workshop";
test("Gemeinsamer Zug bewahrt die Abstände bis an beide Außenkanten", () => {
  const b = workshop("balance");
  b.cards = [-0.5, 0.1, 0.4, 0.7].map((position) => ({
    ...newCard("Beitrag"),
    position,
  }));
  const ids = b.cards.slice(0, 3).map((c) => c.id);
  for (const x of [100, 880, 423, 600]) {
    const v = workshopLayout(b, 1220, 670);
    dropCards(b, ids, x, 230, v, ids[1]);
    const [a, c, d, e] = b.cards.map((c) => c.position!);
    assert.ok(Math.abs(c - a - 0.6) < 1e-10 && Math.abs(d - c - 0.3) < 1e-10);
    assert.equal(e, 0.7);
    assert.ok(validWorkshop(b));
  }
});
for (const n of [10, 20, 30, 50])
  test("Gesamtübersicht behält " + n + " Beiträge ohne Kollisionen", () => {
    const b = workshop("balance");
    b.cards = [
      ...Array.from({ length: n }, (_, i) => ({
        ...newCard("Text ".repeat(i + 1)),
        position: i % 4 ? 0.92 : 0.917,
      })),
      newCard(),
    ];
    const saved = structuredClone(b),
      { points, offset } = positionMap(b);
    assert.equal(points.length, n);
    assert.equal(offset, inclination(b.cards) * 43);
    for (const p of points) {
      assert.ok(Math.abs((p.x - 380) / 285 - p.card.position!) < 1e-10);
      assert.ok(p.y > 0);
      for (const q of points)
        if (p !== q)
          assert.ok(
            Math.abs(p.x - q.x) >= p.width || Math.abs(p.y - q.y) >= p.height,
          );
    }
    assert.deepEqual(b, saved);
  });

import {
  template,
  vennShapes,
  positionLine,
  categories,
  entry,
} from "../src/workshop";
for (const name of ["Venn-Diagramm", "SWOT-Analyse"] as const)
  test(
    name + " – 120 Karten, stabile Bereiche, PDF und freie Anordnung",
    () => {
      const b = template(workshop("sort"), name);
      const d = blank();
      d.slides[0].items.push(item("workshop", { workshop: b }));
      assert.equal(documentVersion(d), 4);
      b.cards = Array.from({ length: 120 }, (_, i) => ({
        ...newCard("Beitrag " + i + "\nmit einer längeren Begründung"),
        category: b.categories[i % b.categories.length].id,
      }));
      const view = check(b);
      assert.ok(validWorkshop(b));
      assert.ok(methodPages(d, [0]).pages.length > 1);
      assert.ok(
        validWorkshop(
          categories(b, [...b.categories, entry("Frei", "#aabbcc")]),
        ),
      );
      if (b.swot) {
        assert.deepEqual(b.swot.axes, [
          "Intern",
          "Extern",
          "Förderlich",
          "Hinderlich",
        ]);
        b.swot.english = true;
        assert.ok(
          workshopLayout(b, 1220, 670).zones[3].name.includes("Opportunities"),
        );
        b.swot.axes.pop();
        assert.ok(!validWorkshop(b));
      } else {
        const { left, right } = vennShapes(view.main, 670);
        for (const p of view.places) {
          const i = b.categories.findIndex((z) => z.id === p.card.category);
          assert.equal(p.x > right.x, i !== 0);
          assert.equal(p.x + p.w < left.x + left.w, i !== 2);
        }
        b.alpha = 2;
        assert.ok(!validWorkshop(b));
      }
    },
  );
test("Positionslinie – Namen und freie Punkte, auch einseitig kein Gesamturteil", () => {
  const b = positionLine();
  b.midpoint = "Offen";
  b.cards = Array.from({ length: 50 }, (_, i) => ({
    ...newCard(i % 4 ? "" : "Name"),
    position: 0.91 + i * 0.001,
  }));
  const layout = check(b);
  assert.equal(layout.slope, 0);
  assert.ok(validWorkshop(b));
  const d = blank();
  d.slides[0].items.push(item("workshop", { workshop: b }));
  assert.equal(documentVersion(d), 4);
  assert.equal(layout.places[1].w, 52);
  assert.ok(layout.places[0].w > 52);
});
test("Schräge Wippe – dicht benachbarte, aber nicht identische Horizontalpositionen", () => {
  const b = workshop("balance");
  for (const n of [10, 20, 30, 50, 100, 250]) {
    b.cards = Array.from({ length: n }, (_, i) => ({
      ...newCard("Beitrag"),
      position: i % 2 ? 0.91 : 0.79,
    }));
    const { points, offset, base } = positionMap(b);
    for (const p of points) {
      assert.ok(p.y + p.height / 2 < base + (offset * (p.x - 380)) / 350);
      for (const q of points)
        if (q !== p)
          assert.ok(
            Math.abs(p.x - q.x) >= p.width || Math.abs(p.y - q.y) >= p.height,
          );
    }
  }
});
