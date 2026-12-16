import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lifeLines,
  addLifeLine,
  removeLifeLine,
  lifeView,
} from "../src/life-lines";
import { validChart, displayedSeries } from "../src/chart";
import {
  cycleRating,
  decisionMatrix,
  setRatings,
  validTable,
} from "../src/table";
import { alterTracks } from "../src/table-edit";
import {
  newCard,
  template,
  templates,
  workshop,
  workshopLayout,
  dropCards,
  categories,
  validWorkshop,
  entry,
} from "../src/workshop";
import { blank, item } from "../src/model";
import { methodPages } from "../src/method-print";

test("Lebenslinien – eigene Skala, freie Ereignisse, Gruppen und Fortsetzung", () => {
  const c = lifeLines();
  addLifeLine(c);
  c.data[0][1] = "Gruppe (A)";
  c.data[0][2] = "Gruppe (B)";
  c.data[1] = ["Nach der Blüte", "0.1", "-1"];
  assert.deepEqual(displayedSeries(c).indices, [0, 1]);
  c.visibleSeries = [1];
  assert.deepEqual(displayedSeries(c).indices, [1]);
  assert.ok(validChart(c));
  removeLifeLine(c, 0);
  assert.equal(c.data[1][1], "-1");
  assert.deepEqual(c.visibleSeries, [0]);
  for (let i = 0; i < 80; i++) c.data.push([String(i), ""]);
  assert.equal(lifeView(c, 8).data.length, 6);
  assert.ok(validChart(c));
  const d = blank();
  d.slides[0].items.push(item("chart", { chart: c }));
  assert.equal(methodPages(d, [0]).pages.length, 9);
  c.data[2][1] = "1.3";
  assert.ok(!validChart(c));
});
test("Matrix – Bewertung und Begründung bleiben unabhängig, strukturelle Änderungen", () => {
  let t = decisionMatrix();
  t.cells[1][1].text = "Begründung";
  t = cycleRating(t, 1, 1);
  const id = t.cells[1][1].rating;
  assert.ok(id);
  t = alterTracks(t, "rows", "duplicate", [1]);
  assert.equal(t.cells[2][1].rating, id);
  t = alterTracks(t, "cols", "insert", [], 1);
  assert.equal(t.cells[2][1].rating, undefined);
  assert.equal(t.cells[2][2].rating, id);
  assert.ok(validTable(t));
  t = setRatings(t, t.ratings!.slice(1));
  assert.ok(validTable(t));
  assert.equal(t.cells[1][2].text, "Begründung");
  assert.equal(t.cells[1][2].rating, undefined);
  t.cells[2][1].rating = id;
  assert.ok(!validTable(t));
});
test("Sortierboard – 9 Vorlagen ohne automatische Lösung und ohne Kartenverlust", () => {
  let b = workshop("sort");
  b.cards = Array.from({ length: 50 }, () =>
    newCard("Mehrere Zeilen\nArgument"),
  );
  for (const name of Object.keys(templates) as (keyof typeof templates)[]) {
    b = template(b, name);
    assert.ok(validWorkshop(b));
    assert.ok(b.cards.every((c) => !c.category));
    const layout = workshopLayout(b, 1220, 670);
    for (const [i, z] of layout.zones.slice(1).entries())
      dropCards(b, [b.cards[i].id], z.x + z.w / 2, z.y + z.h / 2, layout);
    assert.equal(b.cards.filter((c) => c.category).length, b.categories.length);
    if (name === "Placemat") {
      const z = layout.zones[5];
      assert.ok(
        z.x < layout.center &&
          z.x + z.w > layout.center &&
          z.y < 335 &&
          z.y + z.h > 335,
      );
    }
    assert.equal(workshopLayout(b, 1220, 670).places.length, 50);
  }
  b = categories(
    b,
    Array.from({ length: 25 }, (_, i) => entry(String(i), "#225544")),
  );
  assert.ok(validWorkshop(b));
  assert.equal(workshopLayout(b, 1220, 670, 6).zones.length, 2);
});
