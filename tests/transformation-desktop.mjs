import { nativeScreenshot } from "./native-screenshot.mjs";
import { _electron } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { record } from "./record.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-griffe-")),
  root = join(dir, "Material");
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
const pdf = await PDFDocument.create();
pdf.addPage([300, 180]).drawText("Licht und Farbe");
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180"><rect width="300" height="180" fill="#708e78"/><circle cx="150" cy="90" r="52" fill="#f3edc6"/></svg>';
const media = {
  bild: "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64"),
  pdf:
    "data:application/pdf;base64," +
    Buffer.from(await pdf.save()).toString("base64"),
};
let serial = 0;
function obj(kind, fields = {}) {
  return {
    id: "obj-" + ++serial,
    kind,
    x: 364,
    y: 208,
    w: 370,
    h: 188,
    rotation: 0,
    locked: false,
    hidden: false,
    opacity: 1,
    fill: "transparent",
    color: "#203a2b",
    ...fields,
  };
}
const text = () =>
  obj("text", {
    html: "Licht und Farbe",
    size: 42,
    font: "DM Sans",
    weight: 600,
    leading: 1.15,
  });
const image = () => obj("image", { asset: "bild", fit: "contain" }),
  timer = () => obj("timer", { w: 242, h: 242, seconds: 140 });
const shape = () =>
  obj("shape", {
    rotation: 29,
    shape: "round",
    stroke: "#365542",
    fill: "#dfe9df",
    strokeWidth: 5,
  });
const ink = (tool) =>
  obj("ink", {
    ink: {
      tool,
      width: 370,
      height: 180,
      points: [
        [15, 90],
        [125, 60],
        [350, 75],
      ],
    },
    strokeWidth: 18,
    color: "#367142",
  });
const marker = () => ({
  ...ink("marker"),
  x: 356,
  y: 200,
  ink: {
    tool: "marker",
    width: 370,
    height: 188,
    points: [
      [15, 30],
      [350, 30],
    ],
  },
  strokeWidth: 24,
});
const decks = [
  [text()],
  [image()],
  [{ ...image(), pdfAsset: "pdf", pdfPage: 1 }],
  [shape()],
  [{ ...shape(), shape: "arrow" }],
  [{ ...shape(), cover: true }],
  [ink("pen")],
  [marker()],
  [timer()],
];
const group = [
  { ...shape(), x: 260, y: 158, w: 470, h: 210, rotation: 0 },
  { ...text(), x: 285, y: 180 },
  { ...image(), x: 360, y: 252, w: 150, h: 90 },
  { ...timer(), x: 550, y: 245, w: 160, h: 160 },
  { ...ink("pen"), x: 445, y: 181, w: 138, h: 81 },
  { ...image(), x: 725, y: 240, w: 125, h: 95, pdfAsset: "pdf", pdfPage: 1 },
].map((it) => ({ ...it, group: "g1" }));
decks.push(group, [text()], [text(), marker(), marker()]);
const pdfComparison = decks.slice(-2);
const partial = [
  { ...text(), group: "teil" },
  { ...shape(), group: "teil", hidden: true, x: 630 },
  { ...image(), group: "teil", x: 495, reveal: 1 },
];
decks.push(partial, [
  { ...text(), group: "schutz" },
  { ...shape(), group: "schutz", locked: true, hidden: true },
]);
await writeFile(
  join(root, "Griffe.folio"),
  JSON.stringify({
    version: 2,
    id: "griffe",
    name: "Objekte untersuchen",
    width: 1280,
    height: 720,
    media,
    slides: decks.map((items, i) => ({
      id: "s" + i,
      name: "",
      notes: "",
      bg: "#fafbf7",
      items,
    })),
  }),
);
await writeFile(
  join(root, "Z-Marker.folio"),
  JSON.stringify({
    version: 2,
    id: "markerprojekt",
    name: "Markierungen auf Text",
    width: 1280,
    height: 720,
    media: {},
    slides: pdfComparison.map((items, i) => ({
      id: "m" + i,
      name: "",
      notes: "",
      bg: "#fafbf7",
      items,
    })),
  }),
);
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + dir,
    ...(process.env.FOLIO_CONTAINER_TEST === "1" ? ["--no-sandbox"] : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  // The host Mac remains usable during this CDP test. Physical pointer motion must
  // not release Chromium's pointer capture in the middle of an automated drag.
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true);
    });
  p.setDefaultTimeout(6000);
  await p.setViewportSize({ width: 1420, height: 900 });
  const paper = p.locator(".paper"),
    surface = paper.locator(".slide-surface"),
    handles = paper.locator("[data-grip]"),
    cmd = process.platform === "darwin" ? "Meta" : "Control";
  await paper.waitFor();
  await p.getByRole("button", { name: "Materialbibliothek" }).click();
  await p
    .locator(".lib-name")
    .getByRole("button", { name: "Objekte untersuchen", exact: true })
    .click();
  const cdp = await p.context().newCDPSession(p);
  const stop = await record(cdp, "evidence/Acht-Griffe.webm");
  async function select() {
    await paper.click({ position: { x: 18, y: 18 } });
    await p.keyboard.press(cmd + "+a");
    assert.equal(await handles.count(), 8);
  }
  const snap = () =>
    surface
      .locator("[data-item]")
      .evaluateAll((els) =>
        els.map((el) => [
          el.style.left,
          el.style.top,
          el.style.width,
          el.style.height,
          el.querySelector(".text-body")?.style.fontSize,
          el
            .querySelector("rect,polygon,g[stroke]")
            ?.getAttribute("stroke-width"),
        ]),
      );
  const grips = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  // A separate touch pointer keeps the Mac user's physical mouse independent.
  // Both sources exercise the production PointerEvent handlers; the mouse route is
  // also used below to check capture cancellation and in the native media test.
  const touch =
    process.env.FOLIO_TEST_TOUCH === "1"
      ? await p.context().newCDPSession(p)
      : null;
  async function pull(grip, amount = 13, mid) {
    const handle = paper.locator('[data-grip="' + grip + '"]');
    await handle.hover();
    const geometry = await handle.evaluate(async (el) => {
      await new Promise((ok) =>
        requestAnimationFrame(() => requestAnimationFrame(ok)),
      );
      const r = el.getBoundingClientRect(),
        f = el.parentElement.getBoundingClientRect(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      if (document.elementFromPoint(x, y) !== el)
        throw Error("Transformationsgriff verdeckt.");
      return { x, y, cx: f.x + f.width / 2, cy: f.y + f.height / 2 };
    });
    const { x, y, cx, cy } = geometry,
      L = Math.hypot(x - cx, y - cy),
      tx = x + ((x - cx) * amount) / L,
      ty = y + ((y - cy) * amount) / L;
    if (touch) {
      const send = (type, x, y) =>
        touch.send("Input.dispatchTouchEvent", {
          type,
          modifiers: 1,
          touchPoints: [{ x, y, id: 7, radiusX: 1, radiusY: 1 }],
        });
      await send("touchStart", x, y);
      for (let n = 1; n <= 3; n++)
        await send("touchMove", x + ((tx - x) * n) / 3, y + ((ty - y) * n) / 3);
    } else {
      await p.keyboard.down("Alt");
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(tx, ty, { steps: 3 });
    }
    await p.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(ok)),
        ),
    );
    const preview = await snap();
    if (mid) await mid();
    if (touch)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
        modifiers: 1,
      });
    else {
      await p.mouse.up();
      await p.keyboard.up("Alt");
    }
    assert.deepEqual(await snap(), preview);
  }
  for (let i = 0; i < 10; i++) {
    await p.locator(".thumb").nth(i).click();
    await select();
    if (i === 8)
      await paper.getByRole("button", { name: "Starten", exact: true }).click();
    for (const g of grips) {
      const initial = await snap();
      await pull(g,i===1 && g.length===1?-13:13);
      const after = await snap();
      assert.notDeepEqual(after, initial, "Folie " + (i + 1) + ", Griff " + g);
      if (i === 0 && g.length === 2)
        assert.equal(initial[0][4], after[0][4]);
      if (i === 3 && g.length === 2)
        assert.notEqual(initial[0][5], after[0][5]);
    }
    if (i === 3) await nativeScreenshot(app, "evidence/Gedrehte-Form.png");
    if (i === 9) await nativeScreenshot(app, "evidence/Gemischte-Gruppe.png");
    if (i === 8) {
      await pull("e", 245);
      assert.equal(
        await paper.locator(".countdown").getAttribute("data-layout"),
        "wide",
      );
      await paper.getByTitle("Pausieren").waitFor();
      await pull("e", -195);
      assert.equal(
        await paper.locator(".countdown").getAttribute("data-layout"),
        "round",
      );
    }
  }
  await stop();
  const groupMovie = await record(
    await p.context().newCDPSession(p),
    "evidence/Gemischte-Gruppe.webm",
  );
  for (const g of ["nw", "e", "ne", "s"]) {
    await p.waitForTimeout(500);
    await pull(g, 14, () => p.waitForTimeout(450));
  }
  await p.waitForTimeout(600);
  await groupMovie();
  await p.locator(".thumb").nth(0).click();
  await select();
  const before = await snap(),
    grip = paper.locator('[data-grip="se"]'),
    r = await grip.boundingBox();
  await p.mouse.move(r.x + 5, r.y + 5);
  await p.mouse.down();
  await p.mouse.move(r.x + 52, r.y + 26);
  // A transient blur with pointer ownership intact keeps the preview.
  // An explicit pointercancel below still discards it.
  const pending = await snap();
  assert.notDeepEqual(pending, before);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await p.mouse.up();
  await p.waitForTimeout(300);
  assert.deepEqual(await snap(), pending);
  await p.keyboard.press(cmd + "+z");
  assert.deepEqual(await snap(), before);
  console.log("PASS Fokusimpuls bei erhaltener Zeigergeste, Loslassen und Undo");
  await p.mouse.move(r.x + 5, r.y + 5);
  await p.mouse.down();
  await p.mouse.move(r.x + 46, r.y + 25);
  await grip.dispatchEvent("pointercancel", { bubbles: true, pointerId: 1 });
  await p.mouse.up();
  assert.deepEqual(await snap(), before);
  const zoom = p.getByTitle("Vergrößern", { exact: true });
  if (!(await zoom.isVisible()))
    await p.getByTitle("Mehr", { exact: true }).first().click();
  const initialZoom = (await surface.boundingBox()).width;
  await zoom.click();
  await p.keyboard.press("Escape");
  await p.waitForFunction(
    (w) =>
      Math.abs(
        document.querySelector(".paper .slide-surface").getBoundingClientRect()
          .width - w,
      ) > 1,
    initialZoom,
  );
  await select();
  for (const g of grips) {
    await select();
    await pull(g, 6);
    await p.keyboard.press(cmd + "+z");
    assert.deepEqual(await snap(), before);
  }
  await select();
  await pull("ne");
  const edited = await snap();
  await p.keyboard.press(cmd + "+z");
  assert.deepEqual(await snap(), before);
  await p.keyboard.press(cmd + "+Shift+z");
  assert.deepEqual(await snap(), edited);
  await p.locator(".thumb").nth(8).click();
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.locator(".studio.live").waitFor();
  const clock = paper.locator(".countdown");
  await clock.getByTitle("Starten").click();
  await paper.locator("[data-kind=timer]").click({ position: { x: 8, y: 8 } });
  assert.equal(await handles.count(),8);
  await paper.click({ position: { x: 3, y: 3 } });
  assert.equal(await handles.count(), 0);
  await paper.focus();
  await p.keyboard.press(cmd + "+a");
  await p.keyboard.press("Delete");
  assert.equal(await paper.locator("[data-kind=timer]").count(), 1);

  await p.getByTitle("Werkzeuge einblenden").click();
  await select();
  const finish = await record(
    await p.context().newCDPSession(p),
    "evidence/Timer-Live-Griffe.webm",
  );
  await p.waitForTimeout(800);
  for (const g of grips) await pull(g, 11);
  await pull("w", 240);
  assert.equal(await clock.getAttribute("data-layout"), "wide");
  await p.waitForTimeout(1400);
  await nativeScreenshot(app, "evidence/Timer-Seitengriff.png");
  await pull("w", -180);
  assert.equal(await clock.getAttribute("data-layout"), "round");
  await clock.getByTitle("Pausieren").waitFor();
  await p.waitForTimeout(1000);
  await finish();
  await paper.focus();
  await p.keyboard.press("Home");
  for (let i = 0; i < 10; i++) {
    if(i===5)await paper.getByRole("button",{name:"Element aufdecken"}).click();
    await select();
    for (const g of grips) {
      const prior = await snap();
      await pull(g,i===1 && g.length===1?-12:12);
      assert.notDeepEqual(await snap(), prior,"Folie "+i+" Griff "+g);
    }
    await p.getByTitle("Nächste Folie").click();
  }
  // Reveal steps consume a navigation click even if the slide index is unchanged.
  const partialItem=paper.locator('[data-item="'+partial[0].id+'"]');
  for(let n=0;n<6 && !await partialItem.isVisible();n++)
    await p.getByTitle("Nächste Folie").click();
  await partialItem.waitFor();
  await partialItem.click();
  assert.equal(await handles.count(),0,"Ein verborgenes Gruppenmitglied schützt die Live-Geometrie");
  await paper.focus();
  await p.keyboard.press("End");
  await paper.click({ position: { x: 18, y: 18 } });
  await p.keyboard.press(cmd + "+a");
  assert.equal(await handles.count(), 0);
  console.log(
    "PASS Alle regulären Objekttypen in Live gezogen. Verdeckte oder fixierte Gruppenmitglieder schützen den Live-Rahmen.",
  );
  await p.getByTitle("Live-Präsentation beenden").click();
  await p
    .getByRole("button", { name: "Änderungen verwerfen", exact: true })
    .click();
  await p.locator(".thumb").nth(12).click();
  await select();
  await pull("se",30);
  const stored=await p.evaluate(async()=>{
    if(!await window.folioFlushForClose())throw Error("Präsentation nicht gesichert");
    const {workspace}=await window.folioDesktop.open();
    return (await window.folioDesktop.project(workspace.active)).doc.slides[12].items;
  });
  for(const obj of stored)assert.ok(obj.w>partial.find(old=>old.id===obj.id).w);
  console.log("PASS In der Vorbereitung skaliert der Gruppenzug auch unsichtbare und ausstehende Mitglieder. Alle drei Objektmaße aus der gespeicherten Datei geprüft.");
  await p.getByRole("button", { name: "Materialbibliothek" }).click();
  const dest = join(dir, "Marker.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, dest);
  await p
    .locator(".library-list article")
    .filter({ hasText: "Markierungen auf Text" })
    .getByTitle("Als PDF exportieren")
    .click();
  await p.getByLabel("Folien (leer für alle)").fill("1-2");
  await p.getByRole("button", { name: "Exportieren", exact: true }).click();
  let bytes;
  for (let i = 0; i < 120 && !bytes; i++) {
    try {
      bytes = await readFile(dest);
    } catch {
      await p.waitForTimeout(100);
    }
  }
  assert.ok(bytes?.length);
  await writeFile("evidence/Marker-ohne-PDF.pdf", bytes);
  console.log(
    execFileSync("python3", ["tests/marker-ohne-pdf.py", dest], {
      encoding: "utf8",
    }),
  );
  await p
    .locator(".lib-name")
    .getByRole("button", { name: "Objekte untersuchen", exact: true })
    .click();
  await p.locator(".thumb").nth(0).click();
  assert.deepEqual(await snap(), edited);
  console.log(
    "PASS Pointer-Cancel, zweite Editor-Zoomstufe und erneut geöffnetes Projekt.",
  );
  console.log(
    "PASS Acht Griffe an Text, Grafik, PDF, Form, Pfeil, Abdeckung, Stift, Marker, Timer und gemischter Gruppe. Vorschau und Endzustand einschließlich Schrift/Kontur identisch. Undo/Redo, Fokusverlust, Timer breit/schmal in Editor und Live geprüft.",
  );
} finally {
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
