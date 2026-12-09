import { test } from "node:test";
import assert from "node:assert/strict";
import "./library-adapter";
import {
  blank,
  slide,
  item,
  clockAction,
  remaining,
  formatTime,
  slideNumbers,
  copyItems,
  startLive,
  endLive,
  descendants,
  duplicateFolder,
  placeItem,
} from "../src/model";
import { reorder, stackItems, setLayer } from "../src/layers";
import { readDoc, readWorkspace } from "../src/validation";
const d = blank();
const shape = () => item("shape");
const timer = () => item("timer");
const fixture = () => {
  const doc = blank("Test");
  doc.slides[0].items = [shape(), timer()];
  return doc;
};
const workspace = (doc) => ({
  version: 1,
  folders: [],
  entries: [{ doc, folder: "", favorite: false, touched: 10 }],
  active: doc.id,
  live: null,
});
function check(name, fn) {
  test(name, fn);
}
const now = 1000000;
const start = () => clockAction(undefined, 300, now, "toggle");
check("Timer start exact deadline", () =>
  assert.equal(start().end, now + 300000),
);
check("Timer remaining after time jump", () =>
  assert.equal(remaining(start(), 300, now + 27123), 272877),
);
check("Timer add one minute in flight", () =>
  assert.equal(
    clockAction(start(), 300, now + 1000, "adjust", 60).end,
    now + 360000,
  ),
);
check("Timer subtract second in flight", () =>
  assert.equal(
    clockAction(start(), 300, now + 1000, "adjust", -1).end,
    now + 299000,
  ),
);
check("Timer pause and resume", () => {
  let c = clockAction(start(), 300, now + 20000, "toggle");
  assert.equal(c.left, 280000);
  assert.equal(c.end, null);
  c = clockAction(c, 300, now + 200000, "toggle");
  assert.equal(c.end, now + 480000);
});
check("Timer pause adjustment stays paused", () =>
  assert.equal(
    clockAction(
      { left: 140000, end: null, finished: false },
      300,
      now,
      "adjust",
      60,
    ).end,
    null,
  ),
);
check("Timer no negative or unintended restart at zero", () => {
  const x = clockAction(start(), 300, now + 100, "adjust", -1000);
  assert.equal(x.left, 0);
  assert.equal(x.finished, true);
  assert.equal(clockAction(x, 300, now, "toggle").end, null);
});
check("Timer positive adjustment after expiry remains paused", () => {
  const x = clockAction(start(), 300, now + 301000, "adjust", 60);
  assert.equal(x.left, 60000);
  assert.equal(x.end, null);
  assert.equal(x.finished, false);
  assert.equal(x.span, 60000);
});
check("Timer cap after excessive addition", () => {
  const c = clockAction(start(), 300, now, "adjust", 99999999);
  assert.equal(c.left, 86400000);
  assert.equal(c.end, now + 86400000);
  assert.equal(c.span, 86400000);
});
check("Timer span follows extension and shrink", () => {
  let c = clockAction(start(), 300, now + 60000, "adjust", 60);
  assert.equal(c.left, 300000);
  assert.equal(c.span, 360000);
  c = clockAction(c, 300, now + 61000, "adjust", -60);
  assert.equal(c.span, 300000);
});
check("Timer reset to configured time", () =>
  assert.deepEqual(clockAction(start(), 300, now + 100000, "reset"), {
    left: 300000,
    end: null,
    finished: false,
  }),
);
check("Timer independent states", () => {
  const a = clockAction(undefined, 8, now, "toggle"),
    b = clockAction(undefined, 14, now, "toggle");
  assert.equal(remaining(a, 8, now + 10000), 0);
  assert.equal(remaining(b, 14, now + 10000), 4000);
});
check("Time display rounds last fractional second", () =>
  assert.equal(formatTime(1), "0:01"),
);
check("Time display 60 seconds", () => assert.equal(formatTime(60000), "1:00"));
check("Page selection all", () =>
  assert.deepEqual(slideNumbers("", 5), [0, 1, 2, 3, 4]),
);
check("Page selection deduplicated and document order", () =>
  assert.deepEqual(slideNumbers("4,2-3,2,1", 5), [0, 1, 2, 3]),
);
for (const x of ["0", "5-2", "1.2", "6", "1,", "a", "2-999999999"])
  check("Reject page selection " + x, () =>
    assert.throws(() => slideNumbers(x, 5)),
  );
check("Layer forwards and backwards", () => {
  const a = [shape(), timer(), shape()];
  assert.deepEqual(reorder(a, new Set([a[0].id]), "forward"), [
    a[1],
    a[0],
    a[2],
  ]);
  assert.deepEqual(reorder(a, new Set([a[2].id]), "backward"), [
    a[0],
    a[2],
    a[1],
  ]);
});
check("Layer front/back preserve multiselection relative order", () => {
  const a = Array.from({ length: 5 }, shape),
    ids = new Set([a[0].id, a[2].id]);
  assert.deepEqual(reorder(a, ids, "front"), [a[1], a[3], a[4], a[0], a[2]]);
  assert.deepEqual(reorder(a, ids, "back"), [a[0], a[2], a[1], a[3], a[4]]);
});
check("Locked selected element cannot move", () => {
  const a = [shape(), timer()];
  a[0].locked = true;
  assert.deepEqual(reorder(a, new Set([a[0].id]), "front"), a);
});
check("Global timer and local slide order", () => {
  const d = blank();
  let t = timer(),
    s = shape();
  t.global = true;
  d.slides[0].items.push(t);
  let n = slide();
  n.items.push(s);
  d.slides.push(n);
  assert.deepEqual(stackItems(d, n), [t, s]);
  setLayer(d, n, new Set([t.id]), "front");
  assert.deepEqual(stackItems(d, n), [s, t]);
  assert.deepEqual(stackItems(d, d.slides[0]), [t]);
  assert.ok(readDoc(d));
});
check("Copy group identities and positions", () => {
  const a = [shape(), timer()];
  a.forEach((x) => (x.group = "group"));
  const b = copyItems(a, 24);
  assert.equal(b[0].group, b[1].group);
  assert.notEqual(b[0].group, "group");
  assert.notEqual(b[0].id, a[0].id);
  assert.equal(b[0].x, a[0].x + 24);
});
check("Live isolation and discard", () => {
  let w = workspace(fixture());
  let a = startLive(w, 0);
  a.live.doc.name = "Live";
  assert.equal(w.entries[0].doc.name, "Test");
  assert.equal(endLive(a, "discard").entries[0].doc.name, "Test");
});
check("Live apply same ID", () => {
  let w = workspace(fixture());
  let a = startLive(w, 0);
  a.live.doc.name = "Live";
  const e = endLive(a, "apply");
  assert.equal(e.entries[0].doc.name, "Live");
  assert.equal(e.entries[0].doc.id, w.active);
});
check("Live copy different ID and intact original", () => {
  let w = workspace(fixture());
  let a = startLive(w, 0);
  a.live.doc.name = "Live";
  const e = endLive(a, "copy", "Klasse A");
  assert.equal(e.entries.length, 2);
  assert.equal(e.entries[1].doc.name, "Klasse A");
  assert.notEqual(e.entries[1].doc.id, w.active);
  assert.equal(e.entries[0].doc.name, "Test");
});
check("Nested folders and duplication", () => {
  const d = fixture(),
    w = workspace(d);
  w.folders = [
    { id: "a", name: "A", parent: "" },
    { id: "b", name: "B", parent: "a" },
    { id: "c", name: "C", parent: "b" },
  ];
  w.entries[0].folder = "c";
  assert.deepEqual([...descendants(w.folders, "a")], ["a", "b", "c"]);
  const z = duplicateFolder(w, "a", "A2");
  assert.equal(z.entries.length, 2);
  assert.equal(z.folders.length, 6);
  assert.notEqual(z.entries[0].doc.id, z.entries[1].doc.id);
});
check("New element placed away from old shape", () => {
  const d = blank(),
    a = shape(),
    b = shape();
  d.slides[0].items.push(a);
  const r = placeItem(b, d.slides[0], d);
  assert.ok(
    r.x >= a.x + a.w ||
      r.y >= a.y + a.h ||
      r.x + r.w <= a.x ||
      r.y + r.h <= a.y,
  );
});
check("Version 1 migrates to v2 and stable IDs", () => {
  const d = fixture();
  d.version = 1;
  const v = readDoc(d);
  assert.equal(v.version, 2);
  assert.equal(v.id, d.id);
  assert.equal(v.slides[0].items[0].id, d.slides[0].items[0].id);
  assert.equal(d.version, 1);
});
const invalid = [
  ["unknown version", (d) => (d.version = 999)],
  ["empty slides", (d) => (d.slides = [])],
  ["huge document width", (d) => (d.width = 1e6)],
  ["negative doc height", (d) => (d.height = -1)],
  ["media array", (d) => (d.media = [])],
  ["opacity 2", (d) => (d.slides[0].items[0].opacity = 2)],
  ["opacity -1", (d) => (d.slides[0].items[0].opacity = -1)],
  ["negative object height", (d) => (d.slides[0].items[0].h = -1)],
  ["NaN position", (d) => (d.slides[0].items[0].x = NaN)],
  ["infinity rotation", (d) => (d.slides[0].items[0].rotation = Infinity)],
  ["unknown shape", (d) => (d.slides[0].items[0].shape = "invalid")],
  ["unknown kind", (d) => (d.slides[0].items[0].kind = "not-a-widget")],
  ["huge timer", (d) => (d.slides[0].items[1].seconds = 1e15)],
  ["zero timer", (d) => (d.slides[0].items[1].seconds = 0)],
  ["fractional timer", (d) => (d.slides[0].items[1].seconds = 1.5)],
  [
    "duplicate object ID",
    (d) => (d.slides[0].items[1].id = d.slides[0].items[0].id),
  ],
  ["group ID collision", (d) => (d.slides[0].items[1].group = d.id)],
  ["dangling layer order", (d) => (d.slides[0].order = ["absent"])],
  [
    "duplicate layer order",
    (d) =>
      (d.slides[0].order = [d.slides[0].items[0].id, d.slides[0].items[0].id]),
  ],
  ["missing background asset", (d) => (d.slides[0].bgAsset = "absent")],
  ["invalid base64", (d) => (d.media.x = "data:image/png;base64,%%==")],
  [
    "wrong image magic bytes",
    (d) => (d.media.x = "data:image/png;base64,Zm9v"),
  ],
  ["wrong image scheme", (d) => (d.media.x = "https://example.com/image.jpg")],
  ["invalid lock type", (d) => (d.slides[0].items[0].locked = "no")],
  ["invalid global type", (d) => (d.slides[0].items[0].global = "yes")],
  [
    "cross-slide local grouping",
    (d) => {
      d.slides[0].items[0].group = "same";
      const s = slide();
      const a = shape();
      a.group = "same";
      s.items = [a];
      d.slides.push(s);
    },
  ],
];
for (const [name, mutate] of invalid)
  check("Validation rejects " + name, () => {
    const d = fixture();
    mutate(d);
    assert.throws(() => readDoc(d));
  });
check(
  "Workspace isolates bad project, repairs cyclic and missing folders",
  async () => {
    const w = workspace(fixture());
    w.folders = [
      { id: "a", name: "A", parent: "b" },
      { id: "b", name: "B", parent: "a" },
      { id: "c", name: "C", parent: "missing" },
    ];
    w.entries[0].folder = "missing";
    w.entries.push({ doc: { version: 9 } });
    const issues = [];
    const a = await readWorkspace(w, issues);
    assert.equal(a.entries.length, 1);
    assert.equal(a.entries[0].folder, "");
    assert.equal(a.folders.filter((f) => !f.parent).length, 2);
    assert.ok(issues.length >= 4);
  },
);
check(
  "Workspace removes invalid timer clocks, restores missing original",
  async () => {
    const w = workspace(fixture());
    w.live = {
      doc: fixture(),
      index: 0,
      clocks: { bad: { left: 1, end: null, finished: false } },
    };
    const tid = w.live.doc.slides[0].items[1].id;
    w.live.clocks[tid] = { left: 500, end: null, finished: false };
    const issues = [];
    const a = await readWorkspace(w, issues);
    assert.equal(a.entries.length, 2);
    assert.equal(a.active, w.live.doc.id);
    assert.equal(Object.keys(a.live.clocks).length, 1);
    assert.ok(issues.some((i) => i.includes("Sitzung")));
  },
);
check("Stress model validation 250 slides with 12,500 objects", () => {
  const d = blank();
  d.slides = Array.from({ length: 250 }, () => ({
    ...slide(),
    items: Array.from({ length: 50 }, shape),
  }));
  const t = performance.now();
  const v = readDoc(d);
  console.log(
    "METRIC readDoc 12500 shapes:",
    (performance.now() - t).toFixed(0),
    "ms",
  );
  assert.equal(v.slides.length, 250);
  assert.equal(
    v.slides.reduce((n, s) => n + s.items.length, 0),
    12500,
  );
});
