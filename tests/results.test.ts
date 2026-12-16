import test from "node:test";
import assert from "node:assert/strict";
import { blank, item, documentVersion, copyItems } from "../src/model";
import {
  visibleResult,
  methodTemplate,
  resultDocument,
  applyMethod,
} from "../src/results";
import { captureSlides, insertSlides } from "../src/slide-transfer";
import {
  workshop,
  newCard,
  workshopLayout,
  validWorkshop,
} from "../src/workshop";
import { partKey, visibleBoard, revealIds } from "../src/cover";
import { studentPDF } from "../src/pdf-editions";
import { scormSnapshot } from "../src/scorm-export";
import {
  lifeLines,
  addLifeLine,
  removeLifeLine,
  validLife,
} from "../src/life-lines";
import { adopt, livingDock, statement } from "../src/living";
import { methods } from "../src/methods";
import { readDoc } from "../src/validation";
Object.assign(globalThis, { CSS: { supports: () => true } });

function balance() {
  const d = blank(),
    s = d.slides[0],
    b = workshop("balance");
  b.cards = [
    { ...newCard("Schule"), position: -0.34, style: { size: 39, bold: true } },
    { ...newCard("Lösung"), position: 0.78, cover: true },
  ];
  const it = item("workshop", { workshop: b });
  s.items = [it];
  return { d, s, it, b };
}

test("Wippe – noch verdeckte Argumente verändern weder Neigung noch Ausgabestand", () => {
  const { d, s, it, b } = balance();
  const empty = new Set<string>(),
    id = partKey(it.id, "card", b.cards[1].id);
  const saved = visibleResult(d, s);
  s.states = [saved];
  assert.ok(workshopLayout(visibleBoard(it.id, b, empty), 1220, 670).slope < 0);
  assert.deepEqual(revealIds(s.items, id, [], 0), [id]);
  const shown = new Set([id]);
  assert.ok(workshopLayout(visibleBoard(it.id, b, shown), 1220, 670).slope > 0);
  assert.equal(
    visibleResult(d, s, [], shown).items[0].workshop!.cards.length,
    2,
  );
  const other = copyItems(s.items)[0];
  assert.equal(visibleBoard(other.id, other.workshop!, shown).cards.length, 1);
  b.cards[0].text = "Nachher";
  assert.equal(saved.items[0].workshop!.cards[0].text, "Schule");
  for (const v of [studentPDF(d), scormSnapshot(d, false)])
    assert.doesNotMatch(JSON.stringify(v), /Schule|Lösung|states/);
  assert.equal(documentVersion(d), 4);
});

test("Stände – keine Verschachtelung, keine globalen oder flüchtigen Inhalte, keine stummen Zukunftsformate", () => {
  const { d, s } = balance();
  s.states = [visibleResult(d, s)];
  const checked = readDoc(d);
  assert.equal(checked.version, 4);
  assert.throws(() => readDoc({ ...d, version: 5 }));
  const state = s.states[0];
  state.items[0].global = true;
  assert.throws(() => readDoc(d));
  delete state.items[0].global;
  Object.assign(state, { states: [] });
  assert.throws(() => readDoc(d));
});
test("Medien und Verbindungen – Transfer in anderes Format mit gleicher Ressourcen-ID", () => {
  const d = blank(),
    s = d.slides[0];
  d.media.bild = "Quelle";
  const image = item("image", { asset: "bild" });
  s.items = [image];
  const dock = adopt(d, s, [image.id])!;
  s.items.push(statement(d, s, dock));
  s.items.push(livingDock(d));
  s.states = [visibleResult(d, s, [image.id])];
  assert.equal(s.states[0].items.length, 3);
  s.items = [];
  const target = blank();
  target.media.bild = "Andere";
  target.width = 1600;
  target.height = 900;
  insertSlides(target, captureSlides(d, [s.id]), 1);
  const result = target.slides[1].states![0],
    board = result.items.find((o) => o.workshop)!;
  const copy = result.items.find((o) => o.kind === "image")!;
  assert.equal(copy.living, board.id);
  assert.equal(target.media[copy.asset!], "Quelle");
  assert.equal(copy.w, image.w * 1.25);
  const out = resultDocument(target, [result, result]);
  assert.equal(Object.keys(out.media).length, 1);
  assert.notEqual(out.slides[0].items[0].id, out.slides[1].items[0].id);
});

test("Persönliche Vorlagen – getrennte Ergebnisse und erhaltene Schrift", () => {
  const { d, s, b } = balance();
  d.media.private = "Lösung";
  s.notes = "Lösung";
  s.states = [visibleResult(d, s)];
  const style = methodTemplate(d, s, [], "Struktur", "style"),
    full = methodTemplate(d, s, [], "Vorbereitet", "full");
  assert.doesNotMatch(JSON.stringify(style), /Schule|Lösung|private/);
  assert.equal(style.slides[0].items[0].workshop!.preset!.style.size, 39);
  assert.ok(validWorkshop(style.slides[0].items[0].workshop));
  assert.equal(readDoc(style).template!.method, "style");
  const dest = blank();
  applyMethod(dest, full, 0, true);
  applyMethod(dest, full, 0, false);
  assert.equal(dest.slides.length, 2);
  dest.slides[0].items[0].workshop!.cards[0].text = "A";
  assert.equal(dest.slides[1].items[0].workshop!.cards[0].text, "Schule");
  assert.equal(b.cards[0].text, "Schule");
});
test("Sortierboard – vorbereitete Zuordnung weder als unzugeordnet noch im Export", () => {
  const d = blank(),
    s = d.slides[0],
    b = workshop("sort");
  b.categories[0].cover = true;
  b.categories[0].name = "Lösung";
  b.cards = [
    { ...newCard("Geheim"), category: b.categories[0].id },
    newCard("Bereit"),
  ];
  s.items.push(item("workshop", { workshop: b }));
  const safe = studentPDF(d);
  assert.doesNotMatch(JSON.stringify(safe), /Lösung|Geheim/);
  assert.equal(safe.slides[0].items[0].workshop!.cards.length, 1);
  assert.equal(b.cards.length, 2);
});
test("Lebenslinien – verdeckte Spalte bleibt nach Löschung und Ergänzung geschützt", () => {
  const d = blank(),
    s = d.slides[0],
    c = lifeLines();
  addLifeLine(c);
  c.life!.covers = [null, "zweite"];
  c.data[0][2] = "Lösung";
  c.data[1][2] = "0.844";
  removeLifeLine(c, 0);
  addLifeLine(c);
  assert.ok(validLife(c));
  s.items.push(item("chart", { chart: c }));
  const result = studentPDF(d);
  assert.doesNotMatch(JSON.stringify(result), /Lösung|0.844/);
  assert.deepEqual(result.slides[0].items[0].chart!.visibleSeries, [1]);
  c.life!.covers = ["doppelt", "doppelt"];
  assert.ok(!validLife(c));
});
for (const method of methods)
  test("Bereich, Vorlage und Vergleich · " + method.name, () => {
    const d = blank(),
      s = d.slides[0];
    s.items = method.create(d);
    const state = visibleResult(d, s, [s.items[0].id]);
    assert.equal(state.items.length, s.items.length);
    const out = resultDocument(d, [state]);
    assert.equal(out.slides[0].items.length, s.items.length);
    const design = methodTemplate(d, s, [], "Struktur", "style");
    assert.equal(design.slides[0].items.length, s.items.length);
    for (const o of design.slides[0].items)
      for (const e of o.connection?.ends ?? [])
        assert.ok(design.slides[0].items.some((i) => i.id === e.target));
  });

import { hiddenDataSources } from "../src/cover";
import { relationBoard } from "../src/board-generators";
test("Wirkungsgefüge – kein vorauseilender Pfeil verrät ein abgedecktes Ziel", () => {
  const d = blank(),
    s = d.slides[0];
  s.items = relationBoard(d);
  const node = s.items[3];
  node.cover = true;
  const hidden = hiddenDataSources(d, s, new Set(), 0);
  assert.ok(s.items.slice(0, 2).every((e) => hidden.has(e.id)));
  assert.equal(hiddenDataSources(d, s, new Set([node.id]), 0).size, 0);
  assert.equal(visibleResult(d, s).items.length, 2);
});

test("Wirkungsgefüge – Struktur trägt Grundbegriffe und feste sichtbare Beschriftungen, keine Antworten",()=>{
  const d=blank(),s=d.slides[0];s.items=relationBoard(d);
  s.items[2].locked=true;s.items[2].html="<b>Einflussgröße</b>";
  s.items[3].html="Schülerantwort";
  s.items[0].html="verborgene Lösung";s.items[0].cover=true;s.items[0].locked=true;
  const design=methodTemplate(d,s,[],"Wirkung","style");
  const structure=JSON.stringify(design);
  assert.match(structure,/Einflussgröße/);
  assert.match(structure,/Weitere Folge/);
  assert.doesNotMatch(structure,/Schülerantwort|verborgene Lösung/);
  assert.match(JSON.stringify(methodTemplate(d,s,[],"Alle","full")),/Schülerantwort/);
});

test("Verdeckter Methodenbezug – Markierungen und abgeleitete Verbindungen bleiben auch in der Schülerfassung verborgen",()=>{
  const d=blank(),s=d.slides[0];
  const dock=item("workshop",{workshop:workshop("living"),cover:true});
  const label=item("shape",{html:"Geheime Aussage",living:dock.id,statement:true});
  s.items=[dock,label];
  assert.ok(hiddenDataSources(d,s,new Set()).has(label.id));
  assert.doesNotMatch(JSON.stringify(studentPDF(d)),/Geheime Aussage/);
  assert.equal(visibleResult(d,s).items.length,0);
  assert.equal(visibleResult(d,s,[],new Set([dock.id])).items.length,2);
});
