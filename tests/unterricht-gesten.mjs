// Native pointer, presentation and storage regression. All material is synthetic.
// node --import tsx tests/unterricht-gesten.mjs /path/Folio.app <output directory>
import assert from "node:assert/strict";
import { _electron } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { mkdtemp, mkdir, writeFile, rm, realpath } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { blank, item, slide } from "../src/model.ts";
import { syncLines } from "../src/connectors.ts";
import {
  changeValueSquare,
  emptyTriangle,
  emptyAssessment,
  emptyValueSquare,
} from "../src/value-square.ts";
import { clickInsertTool } from "./insert-tool.mjs";
import { record } from "./record.mjs";
import { nativeScreenshot } from "./native-screenshot.mjs";

const [bundle, out] = process.argv.slice(2);
const document = blank("Beobachten und vergleichen");
document.slides = [];
const pdf = await PDFDocument.create();
pdf.addPage([300, 180]).drawText("Licht und Farbe");
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180"><rect width="300" height="180" fill="#708e78"/><circle cx="150" cy="90" r="52" fill="#f3edc6"/></svg>';
document.media = {
  bild: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
  pdf:
    "data:application/pdf;base64," +
    Buffer.from(await pdf.save()).toString("base64"),
};
const cases = [];
function add(id, kind, options = {}, others = []) {
  const n = cases.length + 1;
  cases.push({ id, kind, n });
  const items = kind
    ? [item(kind, { id, x: 335, y: 210, ...options }), ...others]
    : [];
  document.slides.push({ ...slide("Station " + n), items });
}
add("Form", "shape", { shape: "round", fill: "#a3ccaf", html: "Vermutung" }, [
  item("timer", {
    id: "Dauer",
    global: true,
    x: 1000,
    y: 52,
    w: 210,
    h: 220,
    seconds: 3600,
  }),
]);
add("Text", "text", { html: "Warum verändert sich das Licht?" });
add("Pfeil", "shape", {
  shape: "arrow",
  strokeWidth: 10,
  h: 72,
  stroke: "#a45038",
});
add("Karte", "shape", { relationNode: true, html: "Licht" }, [
  item("shape", {
    id: "Ziel",
    x: 800,
    y: 300,
    relationNode: true,
    html: "Wärme",
  }),
  item("shape", {
    id: "Verbindung",
    shape: "arrow",
    strokeWidth: 6,
    connection: {
      head: "end",
      route: "straight",
      ends: [
        { target: "Karte", anchor: { x: 1, y: 0.5 }, x: 0, y: 0.5 },
        { target: "Ziel", anchor: { x: 0, y: 0.5 }, x: 1, y: 0.5 },
      ],
    },
  }),
]);
add("Bild", "image", { asset: "bild", w: 360, h: 216 });
add("Ausschnitt", "image", {
  asset: "bild",
  pdfAsset: "pdf",
  pdfPage: 1,
  w: 360,
  h: 216,
  cropRect: { x: 0.1, y: 0.1, w: 0.75, h: 0.75 },
});
add("Uhr", "timer", { seconds: 900 });
add("Pause", "timer", { seconds: 900 });
add("Tabelle", "table");
add("Diagramm", "chart");
const square = changeValueSquare(emptyValueSquare(), {
  type: "add",
  x: 0.7,
  y: 0.75,
});
add(
  "Quadrat",
  "valueSquare",
  { w: 554, h: 440, y: 110, x: 240, valueSquare: square },
  [
    item("valueLegend", {
      id: "Schlüssel",
      x: 935,
      y: 425,
      w: 300,
      h: 176,
      valueSource: "Quadrat",
    }),
  ],
);
add(
  "Legende",
  "valueLegend",
  { w: 310, h: 195, valueSource: "Quelle", x: 580 },
  [
    item("valueSquare", {
      id: "Quelle",
      w: 450,
      h: 410,
      x: 32,
      y: 180,
      valueSquare: square,
    }),
  ],
);
add("Kamera", "camera");
for (const tool of ["pen", "marker"])
  add(tool, "ink", {
    w: 370,
    h: 120,
    ink: {
      tool,
      width: 370,
      height: 120,
      points: [
        [15, 60],
        [350, 60],
      ],
    },
    color: "#2864b5",
    strokeWidth: 22,
  });
add("Gruppe", "shape", { group: "g", html: "Modell" }, [
  item("shape", {
    id: "Teil",
    group: "g",
    x: 640,
    y: 245,
    w: 160,
    h: 100,
    fill: "#d8bc73",
  }),
]);
add("Global", "text", {
  global: true,
  x: 90,
  y: 535,
  w: 230,
  h: 90,
  html: "Merksatz",
});
add("Kurz", "timer", { temporary: true, seconds: 1200 });
for (const kind of ["app", "audio", "video"]) add(kind, null);
const stress = process.argv[4]?.startsWith("stabil");
if (stress) {
  add("Dreieck", "valueSquare", {
    w: 500,
    h: 420,
    y: 140,
    valueSquare: process.argv[4].includes("Alle")
      ? emptyAssessment()
      : emptyTriangle(),
  });
  if (process.argv[4].endsWith("43")) document.height = 960;
}
syncLines(document);

await mkdir(out, { recursive: true });
const home = await realpath(await mkdtemp(join(tmpdir(), "folio-gesten-"))),
  root = join(home, "Daten"),
  profile = join(home, "Profil");
const results = {
  tolerance: { css: 0.55, document: 0.02 },
  moves: [],
  rings: [],
  checks: [],
  errors: [],
};
let app,
  p,
  cdp,
  live = false;
const save = () => writeFile(join(out, "Gesten.json"), JSON.stringify(results));
const target = (id) => p.locator('.paper [data-item="' + id + '"]');
const plus = (id) => p.locator('.paper [data-quick-for="' + id + '"]');
const button = (name, base = p) =>
  base.getByRole("button", { name, exact: true });
const ring = () => p.locator(".action-ring");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const paint = () =>
  p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
      ),
  );
const shot = (name) => nativeScreenshot(app, join(out, name + ".png"));
async function start() {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile, "--use-fake-device-for-media-stream"],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: root,
    },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => results.errors.push(e.message));
  p.on("crash", () => results.errors.push("crash"));
  await p.locator(".paper").waitFor();
  assert.equal(
    await app.evaluate(({ app }) => app.getPath("userData")),
    profile,
  );
  assert.equal(
    await p.evaluate(async () => (await window.folioDesktop.open()).path),
    root,
  );
  cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 3,
  });
}
async function stored() {
  assert.equal(await p.evaluate(() => window.folioFlushForClose()), true);
  return p.evaluate(async () => {
    const w = (await window.folioDesktop.open()).workspace;
    const doc = w.live?.doc ?? w.entries.find((e) => e.doc.id === w.active).doc;
    return {
      live: !!w.live,
      clocks: w.live?.clocks,
      items: doc.slides.flatMap((s) =>
        s.items.map((o) => ({
          id: o.id,
          x: o.x,
          y: o.y,
          w: o.w,
          h: o.h,
          rotation: o.rotation,
          cover: o.cover,
          global: o.global,
          source: o.valueSource,
        })),
      ),
    };
  });
}
async function go(n) {
  if (live) {
    await p
      .locator(".live-navigation")
      .getByTitle("Nächste Folie", { exact: true })
      .click();
    await p
      .locator(".live-slide-number")
      .filter({ hasText: new RegExp("^" + n + " /") })
      .waitFor();
  } else
    await button(
      "Folie " + n,
      p.getByRole("navigation", { name: "Foliennavigation" }),
    ).click();
  await paint();
}
async function prepare() {
  await target("Form").waitFor();
  for (const entry of cases.filter((c) => !c.kind)) {
    await go(entry.n);
    const kind = (entry.kind = entry.id);
    if (kind === "app") {
      await clickInsertTool(p.getByTitle("Anwendung einfügen"));
      await app.evaluate(({ dialog }, f) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [f],
        });
      }, resolve("tests/anwendungen/kontrast.html"));
      await button("HTML-Datei").click();
      await p.getByLabel("Name", { exact: true }).fill("Farbvergleich");
      await button("Speichern").click();
      await button("Farbvergleich").click();
    } else
      await p
        .getByLabel("Mediendateien")
        .setInputFiles(
          resolve(
            "tests/medien/" + (kind === "audio" ? "Ton.wav" : "Bewegung.mp4"),
          ),
        );
    entry.id = await p
      .locator('.paper [data-kind="' + kind + '"]')
      .getAttribute("data-item");
  }
  await go(1);
  await stored();
}
async function touch(type, ...points) {
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touch" + type,
    touchPoints: points.map(({ x, y }, i) => ({
      x,
      y,
      id: i + 1,
      radiusX: 1,
      radiusY: 1,
    })),
  });
}
async function point(locator) {
  await locator.waitFor();
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    // At a viewport boundary only the inner half of a grip is visible.
    const clip = el.closest(".paper")?.getBoundingClientRect();
    const x =
        (Math.max(0, r.left, clip?.left ?? 0) +
          Math.min(innerWidth, r.right, clip?.right ?? innerWidth)) /
        2,
      y =
        (Math.max(0, r.top, clip?.top ?? 0) +
          Math.min(innerHeight, r.bottom, clip?.bottom ?? innerHeight)) /
        2;
    const hit = document.elementFromPoint(x, y);
    if (!el.contains(hit))
      throw Error(
        "Ziel verdeckt: " +
          el.className +
          " durch " +
          hit?.outerHTML.slice(0, 170),
      );
    return { x, y, w: r.width, h: r.height };
  });
}
async function press(locator, finger) {
  if (!finger) return locator.click();
  const pt = await point(locator);
  await touch("Start", pt);
  await wait(34);
  await touch("End");
  await paint();
}
async function handle(id) {
  const o = target(id),
    grip = o.locator(".app-grip");
  if (
    (await grip.count()) &&
    (id === "Tabelle" ||
      !(await o.evaluate((e) => e.classList.contains("selected"))))
  )
    return point(grip);
  if (
    (await o.evaluate((e) => e.classList.contains("selected"))) &&
    (await p.locator(".paper .frame-edge.top").count())
  ) {
    let b = await p.locator(".paper .frame-edge.top").boundingBox();
    const surface = await p
      .locator(".paper .slide-surface")
      .first()
      .boundingBox();
    if (b.y < surface.y)
      b = await p.locator(".paper .frame-edge.bottom").boundingBox();
    return { x: b.x + b.width * 0.29, y: b.y + b.height * 0.48 };
  }
  const b = await o.boundingBox();
  return { x: b.x + b.width * 0.36, y: b.y + b.height * 0.5 };
}
// The recording reads CSS pixels, CSSOM document values and frame position
// independently of the React state. Capture on the way into pointerup,
// before the component handles it, and on every following paint opportunity.
async function observe(id) {
  await p.evaluate((id) => {
    const q = (s) => document.querySelector(".paper " + s);
    const read = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect(),
        s = el.style;
      return {
        css: [r.x, r.y, r.width, r.height],
        doc: [s.left, s.top, s.width, s.height].map(parseFloat),
        transform: s.transform,
      };
    };
    const measure = () => ({
      t: performance.now(),
      object: read(q('[data-item="' + id + '"]')),
      frame: read(q(".transform-frame")),
      linked: id === "Karte" ? read(q("[data-item=Verbindung]")) : null,
    });
    const trace = { before: measure(), frames: [], events: [] };
    const ac = new AbortController();
    for (const name of [
      "pointerdown",
      "pointermove",
      "pointerup",
      "lostpointercapture",
      "pointercancel",
    ]) {
      window.addEventListener(
        name,
        (e) => {
          trace.events.push([
            name,
            e.pointerType,
            e.pointerId,
            e.clientX,
            e.clientY,
            performance.now(),
            e.target.getAttribute("class"),
            e.buttons,
          ]);
          if (name === "pointerdown") window.captureId = e.pointerId;
          if (name === "pointerup") trace.up = measure();
        },
        { capture: true, signal: ac.signal },
      );
    }
    let raf;
    function sample() {
      trace.frames.push(measure());
      raf = requestAnimationFrame(sample);
    }
    raf = requestAnimationFrame(sample);
    window.gestureEnd = () => {
      ac.abort();
      cancelAnimationFrame(raf);
      trace.after = measure();
      return trace;
    };
  }, id);
}
function near(a, b, tolerance, label) {
  assert.ok(
    a &&
      b &&
      a.length === b.length &&
      a.every((v, k) => Math.abs(v - b[k]) <= tolerance),
    label + " " + JSON.stringify([a, b]),
  );
}
function same(a, b) {
  near(a.css, b.css, results.tolerance.css, "Bildschirm");
  near(a.doc, b.doc, results.tolerance.document, "Dokument");
  assert.equal(a.transform, b.transform);
}
async function move(id, finger, index, dx, dy, steps, reverse = false) {
  const from = await handle(id);
  const at = (u) => ({ x: from.x + dx * u, y: from.y + dy * u });
  await observe(id);
  const free = !finger && index % 2 === 0;
  if (free) await p.keyboard.down("Alt");
  if (finger) await touch("Start", from);
  else {
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
  }
  for (let j = 1; j <= steps; j++) {
    const pt = at(reverse && j < steps / 2 ? -j / steps : j / steps);
    if (finger) await touch("Move", pt);
    else await p.mouse.move(pt.x, pt.y);
    if (steps >= 8) await wait(22);
  }
  if (index !== 2) await paint();
  if (free) await p.keyboard.up("Alt");
  if (finger) await touch("End");
  else await p.mouse.up();
  await paint();
  await wait(index === 0 ? 240 : 65);
  const trace = await p.evaluate(() => window.gestureEnd());
  const persisted = await stored();
  const saved = persisted.items.find((o) => o.id === id);
  const row = {
    id,
    live,
    finger,
    index,
    dx,
    dy,
    reverse,
    steps,
    free,
    trace,
    saved,
  };
  results.moves.push(row);
  const { up, before, after, frames } = trace;
  assert.ok(up?.object, "Kein pointerup");
  assert.ok(
    Math.hypot(
      after.object.css[0] - before.object.css[0],
      after.object.css[1] - before.object.css[1],
    ) > 3,
    "Keine Bewegung " + id + " " + index,
  );
  const post = frames.filter((f) => f.t > up.t);
  assert.ok(post.length >= 2);
  const preview = index === 2 ? post[0] : up;
  for (const f of [...post, after]) {
    same(f.object, preview.object);
    if (preview.frame) same(f.frame, preview.frame);
    if (preview.linked) same(f.linked, preview.linked);
  }
  if (index === 2 && Math.abs(up.object.css[0] - before.object.css[0]) > 3)
    same(up.object, after.object);
  if (free)
    near(
      after.object.css.slice(0, 2),
      [before.object.css[0] + dx, before.object.css[1] + dy],
      1.3,
      "Mausziel",
    );
  assert.equal(persisted.live, live);
  near(
    after.object.doc,
    [saved.x, saved.y, saved.w, saved.h],
    results.tolerance.document,
    "Speicherwert",
  );
  return row;
}
async function undo(redo = false) {
  await p.keyboard.press(redo ? "Meta+Shift+z" : "Meta+z");
  await paint();
}
async function actions({ id, kind }, finger) {
  const open = async () => {
    const q = plus(id);
    // Individual strokes only show their action control when selected.
    if (kind === "ink" && !(await q.count())) await press(target(id), finger);
    const a = await point(q);
    assert.ok(a.w >= 43.9 && a.h >= 43.9);
    const b = await target(id).boundingBox();
    await press(q, finger);
    await ring().waitFor();
    const after = await target(id).boundingBox();
    near([after.x, after.y], [b.x, b.y], 0.55, "Ringöffnung");
    const fields = await ring()
      .locator("button")
      .evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          assertTarget();
          function assertTarget() {
            if (
              r.x < 0 ||
              r.y < 0 ||
              r.right > innerWidth ||
              r.bottom > innerHeight ||
              r.width < 44 ||
              r.height < 44 ||
              !el.contains(
                document.elementFromPoint(
                  r.x + r.width / 2,
                  r.y + r.height / 2,
                ),
              )
            )
              throw Error(el.title + " nicht erreichbar");
          }
          return [el.title, r.x, r.y, r.width, r.height];
        }),
      );
    assert.ok(
      fields.length <= (fields.some((e) => e[0] === "Schriftgröße") ? 8 : 7) &&
        fields.some((e) => e[0] === "Löschen") &&
        fields.every((e) => e[0] !== "Fixieren"),
    );
    results.rings.push({ id, live, finger, a, fields });
  };
  const act = async (name) => {
    await press(button(name, ring()), finger);
    await paint();
  };
  await open();
  if (id === "Form") {
    await shot(live ? "Ring-Live" : "Ring-Editor");
    await act("Farbe");
    await shot(live ? "Farben-Live" : "Farben-Editor");
    await act("Farbe Blau");
    await open();
    await act("Ebene");
    await shot(live ? "Ebenen-Live" : "Ebenen-Editor");
    await p.keyboard.press("Escape");
    await ring().waitFor({ state: "detached" });
    await open();
    await p.mouse.click(10, 10);
    await ring().waitFor({ state: "detached" });
    await open();
    await act("Schließen");
    await open();
  }
  if (live) {
    for (let n = 0; n < 2; n++) {
      if (n) await open();
      await act("Verdecken");
      await target(id).waitFor({ state: "detached" });
      if (id === "Quadrat") assert.equal(await target("Schlüssel").count(), 0);
      if (id === "Gruppe") assert.equal(await target("Teil").count(), 0);
      if (kind === "app")
        assert.equal(await p.locator(".paper iframe").count(), 0);
      if (kind === "audio" || kind === "video")
        assert.equal(await p.locator(".paper " + kind).count(), 0);
      const eye = p.locator(".paper [data-concealed]");
      if (n === 0 && id === "Form") {
        await shot("Verdeckt");
        await undo();
        await target(id).waitFor();
        await undo(true);
      }
      await press(eye, finger);
      await target(id).waitFor();
      if (id === "Quadrat") await target("Schlüssel").waitFor();
      if (id === "Gruppe") await target("Teil").waitFor();
      if (id === "Form") await wait(300);
    }
    if (id === "Form" || id === "Quadrat") {
      await open();
      await act("Löschen");
      await target(id).waitFor({ state: "detached" });
      await wait(340);
      await undo();
      await target(id).waitFor();
    }
  } else {
    await act("Zu Beginn verdecken");
    assert.equal(await target(id).getAttribute("data-cover"), "true");
    await open();
    await act("Abdeckung entfernen");
    assert.equal(await target(id).getAttribute("data-cover"), null);
    if (id === "Form" || id === "Quadrat") {
      await open();
      await act("Duplizieren");
      if (id === "Quadrat") {
        const state = await stored();
        const copy = state.items.find(
          (i) => i.source && !["Quadrat", "Quelle"].includes(i.source),
        );
        assert.ok(copy && state.items.some((i) => i.id === copy.source));
      }
      await undo();
      await target(id).waitFor();
    }
  }
}
async function interruptionChecks() {
  // One known good edit followed by interruptions must still undo in ONE step.
  const id = "Form",
    o = target(id);
  const first = await move(id, false, 0, 66, 21, 5);
  for (const mode of [
    "tap",
    "touchTap",
    "cancel",
    "capture",
    "focus",
    "secondary",
  ]) {
    const from = await handle(id);
    const end = { x: from.x + 40, y: from.y + 30 };
    await observe(id);
    if (["touchTap", "cancel", "secondary"].includes(mode)) {
      await touch("Start", from);
      const pt = mode === "touchTap" ? { x: from.x + 2, y: from.y + 1 } : end;
      await touch("Move", pt);
      await paint();
      if (mode === "secondary") {
        await touch("Start", end, { x: from.x + 113, y: from.y + 57 });
        await paint();
      }
      await touch(mode === "cancel" ? "Cancel" : "End");
    } else {
      await p.mouse.move(from.x, from.y);
      await p.mouse.down();
      if (mode === "tap") await p.mouse.move(from.x + 2, from.y + 1);
      else {
        await p.mouse.move(end.x, end.y, { steps: 5 });
        await paint();
        if (mode === "capture") {
          await p.evaluate(() => {
            const holder = [...document.querySelectorAll(".paper *")].find(
              (el) => el.hasPointerCapture(window.captureId),
            );
            if (!holder) throw Error("Kein aktiver Zeiger");
            holder.releasePointerCapture(window.captureId);
          });
          await p.mouse.move(end.x + 5, end.y);
        } else {
          await cdp.send("Emulation.setFocusEmulationEnabled", {
            enabled: false,
          });
          await app.evaluate(({ BrowserWindow }) => {
            const w = BrowserWindow.getAllWindows()[0];
            w.focus();
            w.webContents.focus();
          });
          await p.waitForFunction(() => document.hasFocus());
          await p.evaluate(() => {
            window.blurred = false;
            window.addEventListener(
              "blur",
              () => {
                window.blurred = true;
              },
              { once: true },
            );
          });
          await app.evaluate(({ BrowserWindow }) => {
            const w = BrowserWindow.getAllWindows()[0];
            globalThis.testFocus = new BrowserWindow({
              parent: w,
              width: 200,
              height: 100,
              show: true,
            });
            globalThis.testFocus.focus();
            w.blurWebView();
          });
          await p.waitForFunction(() => window.blurred);
        }
      }
      await p.mouse.up();
      if (mode === "focus") {
        await app.evaluate(({ BrowserWindow }) => {
          globalThis.testFocus.destroy();
          delete globalThis.testFocus;
          BrowserWindow.getAllWindows()[0].focus();
          BrowserWindow.getAllWindows()[0].webContents.focus();
        });
        await p.waitForFunction(() => document.hasFocus());
      }
    }
    await paint();
    await wait(100);
    const trace = await p.evaluate(() => window.gestureEnd());
    results.checks.push({ live, mode, trace });
    assert.equal(await p.locator("[data-geometry-gesture]").count(), 0);
    if (!mode.toLowerCase().includes("tap"))
      assert.ok(
        trace.frames.some(
          (f) => Math.abs(f.object.css[0] - trace.before.object.css[0]) > 10,
        ),
        "Keine Vorschau " + mode,
      );
    if (mode === "secondary") {
      assert.equal(
        new Set(
          trace.events.filter((e) => e[0] === "pointerdown").map((e) => e[2]),
        ).size,
        2,
      );
      near(
        trace.after.object.css.slice(0, 2),
        [trace.before.object.css[0] + 40, trace.before.object.css[1] + 30],
        6.5,
        "Primärer Zeiger",
      );
      await undo();
    } else same(trace.before.object, trace.after.object);
  }
  const check = async (expected) => {
    const b = await o.boundingBox();
    near([b.x, b.y], expected.css.slice(0, 2), 0.55, "Undo nach Abbruch");
  };
  await check(first.trace.after.object);
  await undo();
  await check(first.trace.before.object);
  await undo(true);
  await check(first.trace.after.object);
  await undo();
}

async function matrix(entry) {
  const { id, n } = entry;
  console.log(live ? "Live" : "Editor", n, id);
  if (n > 1) await go(n);
  const o = target(id);
  await o.waitFor();
  await paint();
  const timer = id === "Uhr" || id === "Pause" || id === "Kurz";
  if (timer) {
    await button("Starten", o).click();
    if (id === "Pause") await button("Pausieren", o).click();
  }
  if (id === "Form") {
    await button("Starten", target("Dauer")).click();
    await interruptionChecks();
  }
  if (entry.kind === "video") {
    await o
      .getByRole("button", { name: /Bewegung.mp4/ })
      .first()
      .click();
    await p.waitForFunction(
      () => document.querySelector(".paper video")?.currentTime > 0.08,
    );
  }
  let stop;
  if (
    live &&
    (id === "Form" || ["video", "app"].includes(entry.kind)) &&
    process.env.FOLIO_DEMO === "1"
  )
    stop = await record(
      await p.context().newCDPSession(p),
      join(out, "Gesten-" + entry.kind + ".webm"),
    );
  try {
    for (const finger of [false, true]) {
      const paths = [
        [53, 27, 9],
        [-53, -27, 4],
        [22, 15, 1],
        [-22, -15, 2],
        [75, -41, 6, true],
        [-75, 41, 4],
      ];
      for (const [index, args] of paths.entries()) {
        const row = await move(id, finger, index, ...args);
        if (index === 0 && id === "Form") {
          await undo();
          const old = await o.boundingBox();
          near(
            [old.x, old.y],
            row.trace.before.object.css.slice(0, 2),
            0.55,
            "Undo",
          );
          await undo(true);
          const redone = await o.boundingBox();
          near(
            [redone.x, redone.y],
            row.trace.after.object.css.slice(0, 2),
            0.55,
            "Redo",
          );
          results.checks.push(["Undo/Redo", live, finger]);
        }
      }
    }
    if (entry.kind === "video")
      await shot(live ? "Video-Live" : "Video-Editor");
    await actions(entry, n % 2 === 0 || id === "Form");
    if (timer)
      await button(id === "Pause" ? "Starten" : "Pausieren", o).waitFor();
    await save();
  } finally {
    await stop?.();
  }
}
// Extended native acceptance: compare the pointer path with the preview, the
// next paint, the countdown tick and the independently reloaded document.
async function stability() {
  const mode = process.argv[4];
  const editor = mode.includes("Editor");
  const fullSet = mode.includes("Alle"),
    grips = ["se", "n", "sw", "e", "nw", "s", "ne", "w"];
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  if (!editor) {
    await button("Live präsentieren").click();
    await p.locator(".live-navigation").waitFor();
    live = true;
  }
  const rows = [];
  await p.evaluate(() => {
    window.focusTrace = [];
    for (const ev of ["focus", "blur", "visibilitychange"])
      window.addEventListener(ev, () =>
        window.focusTrace.push([
          ev,
          performance.now(),
          document.hasFocus(),
          !!document.querySelector("[data-geometry-gesture]"),
        ]),
      );
  });
  const surface = p.locator(".paper .slide-surface");
  if (!editor)
    await app.evaluate(({ BrowserWindow }, small) => {
      const w = BrowserWindow.getAllWindows()[0];
      w.setSimpleFullScreen(false);
      w.setContentSize(...(small ? [1040, 740] : [1320, 800]));
      w.center();
      w.focus();
    }, mode.endsWith("43"));
  await wait(600);
  for (const entry of cases) {
    const { id, n } = entry;
    if (n > 1) await go(n);
    const o = target(id);
    await o.waitFor();
    if (id === "Uhr") await button("Starten", o).click();
    const scale = (await surface.boundingBox()).width / document.width;
    const movie =
      id === "Uhr" && process.env.FOLIO_DEMO === "1"
        ? await record(
            await p.context().newCDPSession(p),
            join(out, "Uhr.webm"),
          )
        : null;
    console.log(editor ? "Editor" : "Live", n, id, "Maßstab", scale);
    for (let i = 0; i < (fullSet || id === "Uhr" ? 60 : 8); i++) {
      const resize = !!(i % 2),
        finger = fullSet && i >= 32 ? i % 8 < 4 : i % 8 >= 4,
        grip = fullSet ? grips[Math.floor(i / 4) % 8] : "se",
        // An uncropped photo cannot be extended beyond its source pixels.
        // Pull the four side handles in first, then restore the full frame.
        sign =
          (i % 4 < 2 ? 1 : -1) *
          (resize && id === "Bild" && grip.length === 1 ? -1 : 1);
      if (i % 4 === 0)
        await cdp.send("Emulation.setTouchEmulationEnabled", {
          enabled: finger,
          ...(finger ? { maxTouchPoints: 3 } : {}),
        });

      const from = resize
        ? await point(p.locator('.paper [data-grip="' + grip + '"]'))
        : await handle(id);
      if (resize && !fullSet && ["Form", "Ausschnitt", "Uhr"].includes(id)) {
        assert.ok(from.w >= 31.9 && from.h >= 31.9, "Trefferfläche");
        from.x += 12;
        from.y += 10;
      }
      const b = await o.boundingBox(),
        s = await surface.boundingBox();
      const seq = i % 8;
      const delta = resize ? [34, 23] : [39, 27];
      if (resize && seq >= 5 && ["Uhr", "Ausschnitt", "Form"].includes(id))
        delta.splice(0, 2, 8, 7);
      if (!resize && seq === 4 && !fullSet)
        delta.splice(0, 2, b.x - s.x - 1, b.y - s.y - 1);
      const edge = !resize && seq === 4 && !fullSet;
      const hx = grip.includes("w") ? -1 : grip.includes("e") ? 1 : 0;
      const hy = grip.includes("n") ? -1 : grip.includes("s") ? 1 : 0;
      const dx =
          fullSet && resize
            ? hx * sign * 18
            : edge
              ? -delta[0]
              : seq === 6 && !fullSet
                ? 335 * scale + s.x - b.x
                : sign * delta[0],
        dy =
          fullSet && resize
            ? hy * sign * 16
            : edge
              ? -delta[1]
              : seq === 6 && !fullSet
                ? 210 * scale + s.y - b.y
                : sign * delta[1];
      const origin = await o.evaluate((e) =>
        [e.style.left, e.style.top, e.style.width, e.style.height].map(
          parseFloat,
        ),
      );
      await observe(id);
      if (finger) await touch("Start", from);
      else {
        await p.mouse.move(from.x, from.y);
        await p.mouse.down();
      }
      const paths =
        i === 0 || (!fullSet && seq === 4)
          ? [0.2, 0.35, 0.15, 0.55, 0.8, 0.42, 1]
          : !fullSet && seq === 6
            ? [0.13, 0.25, 0.5, 1]
            : [1];
      const samples = [];
      for (const u of paths) {
        const at = { x: from.x + dx * u, y: from.y + dy * u };
        if (finger) await touch("Move", at);
        else await p.mouse.move(at.x, at.y);
        if (paths.length > 1) {
          await paint();
          const current = await o.boundingBox();
          const sample = [
            u,
            current.x - b.x - dx * u,
            current.y - b.y - dy * u,
          ];
          samples.push(sample);
          near(
            sample.slice(1),
            [0, 0],
            3.5,
            "Laufende Bewegung " + id + " " + i + " " + u,
          );
        }
      }
      await paint();
      if (i < 2)
        await app.evaluate(({ BrowserWindow }) => {
          const w = BrowserWindow.getAllWindows()[0];
          w.blurWebView();
          w.webContents.focus();
        });
      if (id === "Uhr" && i === 1) await wait(1100);
      if (finger) await touch("End");
      else await p.mouse.up();
      await paint();
      if (id === "Uhr" && i === 1) await wait(1100);
      const trace = await p.evaluate(() => window.gestureEnd());
      const saved = (await stored()).items.find((t) => t.id === id);
      const preview = trace.up?.object,
        final = trace.after.object;
      const row = {
        id,
        i,
        scale,
        finger,
        resize,
        grip: resize ? grip : null,
        origin,
        samples,
        dx,
        dy,
        preview: preview?.doc,
        final: final.doc,
        saved: [saved.x, saved.y, saved.w, saved.h],
      };
      rows.push(row);
      try {
        assert.ok(preview);
        same(preview, final);
        for (const t of trace.frames.filter((t) => t.t > trace.up.t))
          same(preview, t.object);
        near(final.doc, row.saved, 0.02, "Gespeicherte Maße");
        const diff = final.doc.map((v, k) => (v - origin[k]) * scale);
        if (resize && fullSet) {
          const a = trace.before.frame.doc,
            b = trace.after.frame.doc;
          for (const [k, direction] of [hx, hy].entries()) {
            const delta = (b[k + 2] - a[k + 2]) * scale;
            if (direction)
              assert.ok(
                delta * sign > 0.5,
                "Keine Skalierung " + grip + " " + id + " " + delta,
              );
            const anchor = direction < 0 ? 1 : 0;
            if (direction)
              near(
                [b[k] + anchor * b[k + 2]],
                [a[k] + anchor * a[k + 2]],
                0.2,
                "Fester Gegenanker " + grip,
              );
          }
        } else if (resize) {
          assert.ok(
            diff[2] * sign > 1 && diff[3] * sign > 0,
            "Größe unverändert",
          );
          near(diff.slice(0, 2), [0, 0], 0.1, "Gegenanker");
          const bounds = trace.before.frame.doc;
          const factor =
            (dx * bounds[2] + dy * bounds[3]) /
            (bounds[2] ** 2 + bounds[3] ** 2);
          near(
            diff.slice(2),
            [factor * origin[2], factor * origin[3]],
            3.5,
            "Proportionale Skalierung",
          );
        } else {
          near(diff, [dx, dy, 0, 0], 3.5, "Freie Position");
          if (edge) near([final.css[0], final.css[1]], [s.x, s.y], 1.2, "Rand");
        }
      } catch (err) {
        console.error(
          row,
          trace.events,
          await p.evaluate(() => window.focusTrace.slice(-8)),
          trace.frames
            .filter((f, i) => i % 8 === 0)
            .map((f) => [f.t, f.object.doc]),
        );
        throw err;
      }
    }
    await movie?.();
    if (id === "Uhr") {
      await button("Pausieren", o).waitFor();
      await shot("Countdown");
    }
    // Duplicate uses the regular insertion path without changing the Mac clipboard.
    const all = p.locator(".paper [data-item]");
    const ids = await all.evaluateAll((els) =>
      els.map((el) => el.dataset.item),
    );
    await p.keyboard.press("Meta+d");
    await paint();
    const copy = await all.evaluateAll(
      (els, ids) =>
        els.find((el) => !ids.includes(el.dataset.item))?.dataset.item,
      ids,
    );
    assert.ok(copy, "Kein neues Objekt " + id);
    // At the slide boundary the live controls can cover part of the frame.
    const grab = await p.locator(".paper .frame-edge").evaluateAll((edges) => {
      for (const edge of edges) {
        const r = edge.getBoundingClientRect();
        for (const t of [0.31, 0.69]) {
          const x = r.x + r.width * (r.width > r.height ? t : 0.5);
          const y = r.y + r.height * (r.width > r.height ? 0.5 : t);
          if (document.elementFromPoint(x, y) === edge) return { x, y };
        }
      }
    });
    assert.ok(grab, "Kein sichtbarer Rahmen am neuen Objekt " + id);
    const { x, y } = grab;
    const before = await target(copy).boundingBox();
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 24, y - 25, { steps: 4 });
    await p.mouse.up();
    await paint();
    const after = await target(copy).boundingBox();
    near(
      [after.x - before.x, after.y - before.y],
      [24, -25],
      3.5,
      "Erster Zug am neuen Objekt " + id,
    );
    results.checks.push({ id, inserted: true, before, after });
    await undo();
    await undo();
    await target(copy).waitFor({ state: "detached" });
    await o.waitFor();
    await writeFile(join(out, "Messwerte.json"), JSON.stringify(rows));
  }
  assert.deepEqual(results.errors, []);
  console.log(
    "PASS",
    mode,
    rows.length,
    "davon 60 direkt nacheinander an laufender Uhr, dazu",
    results.checks.length,
    "Erstzüge nach Duplizieren",
  );
  results.pass = true;
}

try {
  await mkdir(root);
  await mkdir(profile);
  await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
  await writeFile(join(root, "Projekt.folio"), JSON.stringify(document));
  await start();
  if (stress)
    await app.evaluate(
      ({ BrowserWindow }, small) =>
        BrowserWindow.getAllWindows()[0].setContentSize(
          ...(small ? [1040, 740] : [1320, 800]),
        ),
      process.argv[4].endsWith("43"),
    );
  await prepare();
  if (stress) await stability();
  else {
    for (const entry of cases) await matrix(entry);
    await go(1);
    const edited = await stored();
    await button("Live präsentieren").click();
    await p.locator(".live-navigation").waitFor();
    live = true;
    for (const entry of cases) await matrix(entry);
    const end = await stored();
    assert.ok(end.clocks.Dauer.end > Date.now());
    await app.close();
    app = null;
    await start();
    await p.locator(".live-navigation").waitFor();
    const restored = await stored();
    assert.deepEqual(restored.items, end.items);
    await p
      .locator(".live-navigation")
      .getByTitle("Live-Präsentation beenden", { exact: true })
      .click();
    await button("Änderungen verwerfen").click();
    await button("Live präsentieren").waitFor();
    const discarded = await stored();
    assert.deepEqual(discarded.items, edited.items);
    assert.equal(results.moves.length, cases.length * 24 + 2);
    assert.deepEqual(results.errors, []);
    results.pass = true;
    console.log(
      "PASS",
      results.moves.length,
      "Bewegungen",
      results.rings.length,
      "Ringöffnungen",
    );
  }
} catch (e) {
  console.error(
    e.message.slice(0, 480),
    e.stack.split("\n").slice(-5).join("\n"),
  );
  if (p && !p.isClosed()) {
    await shot("Diagnose").catch(() => {});
    console.error((await p.locator("body").innerText()).slice(-180));
  }
  process.exitCode = 1;
} finally {
  await save();
  await app?.close();
  await rm(home, { recursive: true, force: true });
}
