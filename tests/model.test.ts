import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  slide,
  item,
  copyItems,
  clockAction,
  remaining,
  formatTime,
  slideNumbers,
  startLive,
  endLive,
  liveChanges,
  persistableLiveDoc,
  descendants,
  type Workspace,
} from "../src/model";
function initial(): Workspace {
  const doc = blank("Original");
  doc.slides[0].items.push(item("timer"));
  return {
    version: 1,
    active: doc.id,
    entries: [{ doc, folder: "", favorite: true, touched: 0 }],
    folders: [],
    live: null,
  };
}
test("Live-Kopie isoliert das Original und verwirft Änderungen", () => {
  const w = initial(),
    s = startLive(w, 0);
  s.live!.doc.name = "Stunde";
  assert.equal(w.entries[0].doc.name, "Original");
  assert.equal(startLive(s, 0), s);
  assert.deepEqual(endLive(s, "discard"), w);
});
test("Übernahme behält Projektidentität und Favorit", () => {
  const s = startLive(initial(), 0);
  s.live!.doc.slides.push(slide());
  const w = endLive(s, "apply");
  assert.equal(w.entries.length, 1);
  assert.equal(w.active, s.active);
  assert.equal(w.entries[0].favorite, true);
  assert.equal(w.entries[0].doc.slides.length, 2);
  assert.equal(w.live, null);
});
test("Unterrichtsfassung mit eigener Identität und eingebetteten Medien", () => {
  const s = startLive(initial(), 0);
  s.live!.doc.media.a = "bild";
  const w = endLive(s, "copy", "Stunde 2");
  assert.notEqual(w.active, s.active);
  assert.deepEqual(w.entries[0].doc.media, {});
  assert.equal(w.entries[1].doc.media.a, "bild");
  assert.equal(w.entries[1].doc.name, "Stunde 2");
});
test("Laufende Uhr folgt der Deadline unabhängig von Renderzyklen", () => {
  const c = clockAction(undefined, 120, 1000, "toggle");
  assert.equal(remaining(c, 120, 11400), 109600);
  assert.equal(remaining(c, 120, 999999), 0);
});
test("Minuten und Sekunden verändern die laufende Deadline exakt", () => {
  let c = clockAction(undefined, 120, 1000, "toggle");
  c = clockAction(c, 120, 1044, "adjust", 60);
  assert.equal(c.end, 181000);
  c = clockAction(c, 120, 1900, "adjust", -1);
  assert.equal(c.end, 180000);
});
test("Pause, Anpassung und Fortsetzen bewahren die Restzeit", () => {
  let c = clockAction(undefined, 10, 100, "toggle");
  c = clockAction(c, 10, 4100, "toggle");
  assert.equal(c.left, 6000);
  c = clockAction(c, 10, 5000, "adjust", 1);
  assert.equal(c.end, null);
  assert.equal(c.left, 7000);
  c = clockAction(c, 10, 8000, "toggle");
  assert.equal(c.end, 15000);
});
test("Null bleibt stehen, bis bewusst Zeit hinzugefügt und gestartet wird", () => {
  let c = clockAction(undefined, 2, 100, "toggle");
  c = clockAction(c, 2, 250, "adjust", -60);
  assert.equal(c.left, 0);
  assert.equal(c.end, null);
  assert.equal(clockAction(c, 2, 300, "toggle").end, null);
  c = clockAction(c, 2, 500, "adjust", 1);
  assert.equal(c.end, null);
  assert.equal(c.left, 1000);
  assert.equal(clockAction(c, 2, 600, "reset").left, 2000);
});
test("Später Wake-up startet einen abgelaufenen Timer nicht erneut", () => {
  const c = clockAction(undefined, 2, 0, "toggle");
  assert.equal(clockAction(c, 2, 9000, "adjust", 60).end, null);
  assert.equal(formatTime(59999), "1:00");
});
test("PDF-Auswahl ist eindeutig und in Dokumentreihenfolge", () => {
  assert.deepEqual(slideNumbers("3,1-2,1", 3), [0, 1, 2]);
  assert.deepEqual(slideNumbers("", 2), [0, 1]);
  for (const input of ["0", "2-1", "1,5", "a"])
    assert.throws(() => slideNumbers(input, 3));
});
test("Gruppenkopie erhält unabhängige IDs und Positionen", () => {
  const a = item("shape", { group: "g" }),
    b = item("text", { group: "g" });
  const [x, y] = copyItems([a, b], 20);
  assert.notEqual(x.id, a.id);
  assert.notEqual(x.group, a.group);
  assert.equal(x.group, y.group);
  assert.equal(x.x, a.x + 20);
});
test("Ordner können nicht in eigene Nachkommen verschoben werden", () => {
  assert.deepEqual(
    [
      ...descendants(
        [
          { id: "b", parent: "a", name: "B" },
          { id: "a", parent: "root", name: "A" },
        ],
        "root",
      ),
    ].sort(),
    ["a", "b", "root"],
  );
});

import {
  reorder,
  setLayer,
  stackItems,
  type LayerCommand,
} from "../src/layers";
test("Alle vier Ebenenbefehle bewahren die relative Gruppenreihenfolge", () => {
  const shapes = ["a", "b", "c", "d", "e"].map((id) => item("shape", { id })),
    selected = new Set(["b", "c"]);
  for (const [cmd, result] of Object.entries({
    forward: "adbce",
    backward: "bcade",
    front: "adebc",
    back: "bcade",
  })) {
    assert.equal(
      reorder(shapes, selected, cmd as LayerCommand)
        .map((i) => i.id)
        .join(""),
      result,
    );
  }
  assert.equal(shapes.map((i) => i.id).join(""), "abcde");
});
test("Auch folienübergreifende Widgets nehmen am normalen Stapel teil", () => {
  const d = blank();
  const overlay = item("shape"),
    timer = item("timer", { global: true });
  d.slides[0].items.push(timer);
  const next = slide();
  next.items.push(overlay);
  d.slides.push(next);
  assert.deepEqual(stackItems(d, next), [timer, overlay]);
  setLayer(d, next, new Set([timer.id]), "front");
  assert.deepEqual(stackItems(d, next), [overlay, timer]);
  setLayer(d, next, new Set([timer.id]), "backward");
  assert.deepEqual(stackItems(d, next), [timer, overlay]);
  assert.deepEqual(
    stackItems(JSON.parse(JSON.stringify(d)), next).map((i) => i.id),
    [timer.id, overlay.id],
  );
  assert.equal(next.items.length, 1);
});
test("Fortschrittsring verteilt eine spontane Zeitkorrektur über die Gesamtdauer", () => {
  const start = clockAction(undefined, 120, 0, "toggle");
  const longer = clockAction(start, 120, 60000, "adjust", 60);
  assert.equal(remaining(longer, 120, 60000) / longer.span!, 2 / 3);
  const shorter = clockAction(longer, 120, 60000, "adjust", -80);
  assert.equal(remaining(shorter, 120, 60000) / shorter.span!, 0.4);
  const paused = clockAction(shorter, 120, 61000, "toggle");
  assert.equal(paused.span, shorter.span);
  assert.equal(clockAction(paused, 120, 62000, "reset").left, 120000);
  assert.equal(clockAction(start, 120, 130000, "adjust", 12).span, 12000);
});

test("Only runtime state and temporary timer/app do not require a save decision",()=>{
  const w=startLive(initial(),0);
  const original=JSON.stringify(w.entries[0].doc);
  w.live!.clocks[w.live!.doc.slides[0].items[0].id]=clockAction(undefined,300,1000,"toggle");
  w.live!.doc.slides[0].items.push(item("timer",{temporary:true,global:true}),item("app",{temporary:true,global:false}));
  assert.equal(liveChanges(w).changed,false);
  assert.equal(JSON.stringify(persistableLiveDoc(w.live!.doc)),original);
  assert.equal(w.live!.doc.slides[0].items.length,3);
  assert.equal(JSON.stringify(endLive(w,"apply").entries[0].doc),original);
});
test("A permanent edit survives and is counted even when a session widget is present",()=>{
  const w=startLive(initial(),0);
  w.live!.doc.slides[0].items.push(item("text",{html:"Sicherung"}),item("timer",{temporary:true}));
  assert.deepEqual(liveChanges(w),{changed:true,slides:1,details:"1 Folie wurde geändert"});
  const out=endLive(w,"copy");
  assert.equal(out.entries[0].doc.slides[0].items.length,1);
  assert.deepEqual(out.entries[1].doc.slides[0].items.map(i=>i.kind),["timer","text"]);
});
