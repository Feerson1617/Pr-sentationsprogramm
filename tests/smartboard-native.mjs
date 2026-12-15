// node --import tsx tests/smartboard-native.mjs <Folio.app> <evidence> [board]
import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  realpath,
  readFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
import { triangleLayout } from "../src/method-layout.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";
import { record } from "./record.mjs";
const [bundle, out, mode] = process.argv.slice(2);
const home = await realpath(await mkdtemp(join(tmpdir(), "folio-methods-"))),
  root = join(home, "Daten"),
  profile = join(home, "Profil");
await mkdir(out, { recursive: true });
await mkdir(root);
await mkdir(profile);
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const d = blank("Zukunft einer Anbauregion");
if (mode === "board") {
  d.width *= 2;
  d.height *= 2;
}
d.slides[0].items = [
  item("text", {
    id: "satz",
    x: 60,
    y: 40,
    w: 800,
    h: 110,
    html: "<b>Wachstum</b> und Vielfalt",
    size: 40,
  }),
  item("shape", {
    id: "karte",
    x: 70,
    y: 185,
    w: 345,
    h: 135,
    html: "Ertrag",
    fill: "#dceada",
    relationNode: true,
  }),
  item("shape", {
    id: "linie",
    shape: "arrow",
    x: 460,
    y: 210,
    w: 310,
    h: 68,
    strokeWidth: 6,
    html: "fördert",
  }),
  item("table", { id: "zellen", x: 50, y: 375, w: 565, h: 258 }),
  item("timer", { id: "uhr", x: 970, y: 45, w: 160, h: 160 }),
  item("chart", { id: "kurve", x: 730, y: 365, w: 470, h: 290 }),
];
d.slides.push(slide("Abschluss"));
await writeFile(join(root, "Projekt.folio"), JSON.stringify(d));
let app, p, cdp, stop;
const errors = [],
  wait = (ms) => new Promise((r) => setTimeout(r, ms)),
  paint = () =>
    p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
        ),
    );
const btn = (name, loc = p) => loc.getByRole("button", { name, exact: true });
const shot = async (n) => {
  await paint();
  await nativeScreenshot(app, join(out, n + ".png"));
};
const quick = (id) => p.locator('.paper [data-quick-for="' + id + '"]'),
  target = (id) => p.locator('.paper [data-item="' + id + '"]');
const paper = () => p.locator(".paper"),
  ring = () => p.locator(".action-ring"),
  nav = () => p.locator(".live-navigation");
const key = () => p.locator("[data-board-keyboard]"),
  field = (id) => paper().locator('[data-method-label="' + id + '"]');
const action = (name) => nav().getByTitle(name, { exact: true }).click();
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
  p.setDefaultTimeout(4500);
  p.on("pageerror", (e) => errors.push(e.message));
  await paper().waitFor();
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
async function read() {
  assert.ok(await p.evaluate(() => window.folioFlushForClose()));
  return p.evaluate(
    async (id) => (await window.folioDesktop.project(id)).doc,
    d.id,
  );
}
async function touch(x, y, dx = 0, dy = 0) {
  const send = (type, a, b) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: a, y: b, id: 1 }],
    });
  await send("touchStart", x, y);
  if (dx || dy)
    for (let i = 1; i <= 8; i++)
      await send("touchMove", x + (dx * i) / 8, y + (dy * i) / 8);
  await send("touchEnd");
  await paint();
}
async function tap(el, dx = 0, dy = 0) {
  await el.waitFor();
  await el.scrollIntoViewIfNeeded();
  await paint();
  const b = await el.boundingBox(),
    x = b.x + b.width / 2,
    y = b.y + b.height / 2;
  assert.ok(
    await el.evaluate(
      (el, [x, y]) => el.contains(document.elementFromPoint(x, y)),
      [x, y],
    ),
    "Trefferfläche " + el,
  );
  await touch(x, y, dx, dy);
}
async function press(name) {
  await tap(btn(name, key()));
}
async function film(name) {
  if (process.env.FOLIO_DEMO)
    stop = await record(
      await p.context().newCDPSession(p),
      join(out, name + ".webm"),
    );
}
async function end() {
  if (stop) {
    await wait(300);
    const finish = stop;
    stop = null;
    await finish();
  }
}
async function set(id, text) {
  const f = field(id);
  await f.fill(text);
  await f.press("Enter");
  assert.equal(await f.inputValue(), text);
}
async function openMethods() {
  const group = p.locator(".method-koffer");
  if (!(await group.isVisible())) {
    if (await nav().isVisible()) await action("Werkzeuge einblenden");
    else await p.getByTitle("Seitenleiste einblenden", { exact: true }).click();
  }
  if ((await group.getAttribute("open")) === null)
    await group.locator("summary").click();
  return group;
}
async function insert(name, fresh) {
  const g = await openMethods();
  await tap(
    g.getByTitle(name + (fresh ? " auf neuer Folie" : "") + " einfügen", {
      exact: true,
    }),
  );
  await paper()
    .locator(name === "Wertequadrat" ? "[data-value-board]" : "[data-triangle]")
    .waitFor();
}
async function live() {
  await btn("Live präsentieren").click();
  await nav().waitFor();
  await wait(520);
}
async function exit() {
  await action("Live-Präsentation beenden");
  await btn("Änderungen übernehmen", p.getByRole("dialog")).click();
  await nav().waitFor({ state: "detached" });
  await wait(350);
}
async function locate(svg, u, v) {
  return svg.evaluate(
    (el, [u, v]) => {
      const b = el.viewBox.baseVal,
        q = new DOMPoint(b.width * u, b.height * v).matrixTransform(
          el.getScreenCTM(),
        );
      return [q.x, q.y];
    },
    [u, v],
  );
}
async function ringTest(id) {
  if (!(await nav().isVisible())) await target(id).click();
  await tap(quick(id));
  await tap(btn("Schriftgröße", ring()));
  const check = async () => {
    const flags = await ring().evaluate((el) =>
      [...el.querySelectorAll("button")].map((b) => {
        const t = b.getBoundingClientRect();
        return (
          t.width >= 44 &&
          t.height >= 44 &&
          b.contains(
            document.elementFromPoint(t.x + t.width / 2, t.y + t.height / 2),
          ) &&
          t.left >= 0 &&
          t.right <= innerWidth &&
          t.top >= 0 &&
          t.bottom <= innerHeight
        );
      }),
    );
    assert.ok(flags.length >= 18 && flags.every(Boolean));
  };
  await check();
  await tap(btn("Schriftgröße 36", ring()));
  await tap(btn("Schrift vergrößern", ring()));
  await tap(btn("Schrift vergrößern", ring()));
  await tap(btn("Schrift verkleinern", ring()));
  assert.match(await btn("Schriftgröße", ring()).innerText(), /38/);
  if (id === "satz") await shot("Schriftgroesse");
  await tap(btn("Farbe", ring()));
  assert.equal((await ring().locator("[data-ring=outer]").count()) >= 8, true);
  await tap(btn("Ebene", ring()));
  assert.equal(await ring().locator("[data-ring=outer]").count(), 4);
  await tap(ring().locator(".ring-center"));
  assert.equal(await ring().locator("[data-ring=outer]").count(), 0);
  await tap(ring().locator(".ring-center"));
  assert.equal(await ring().count(), 0);
}
async function textTest() {
  await film("Tastatur");
  await target("satz").dblclick();
  const edit = target("satz").locator(".text-body");
  await btn("Tastatur einblenden", key()).waitFor();
  assert.equal(await key().locator(".key-header").count(), 0);
  await edit.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el.querySelector("b"));
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await press("Tastatur einblenden");
  await press("Umschalt");
  await press("Ö");
  await p.keyboard.type("ko");
  await press("ß");
  await press("Rücktaste");
  await press("l");
  await p.keyboard.type("ogie");
  assert.match(await edit.innerText(), /Ökologie und Vielfalt/);
  assert.match(await edit.innerHTML(), /<b>Ökologie/);
  await press("Zeichen wechseln");
  await press("€");
  await press("Zeichen wechseln");
  await press("Rücktaste");
  await shot("Tastatur-Editor");
  const before = await key().boundingBox();
  await tap(key().locator(".key-header div"), 85, -60);
  assert.ok(Math.abs((await key().boundingBox()).x - before.x) > 45);
  await press("Tastatur ausblenden");
  await p.keyboard.press("Escape");
  await end();
  console.log(
    "PASS Editor, Richtext, Markierung, Umlaute, physische Eingabe, Sonderzeichen, Rücktaste und Verschieben",
  );
  await film("Aktionsring");
  await ringTest("satz");
  await end();
  await ringTest("karte");
  await ringTest("linie");
  assert.deepEqual(
    (await read()).slides[0].items.slice(0, 3).map((it) => it.size),
    [38, 38, 38],
  );
  console.log(
    "PASS Schriftgröße an Text, Karte und Pfeil, beide Ringe, Werkzeugwechsel",
  );
  await live();
  await film("Live-Eingabe");
  await target("karte").dblclick();
  await press("ä");
  await p.keyboard.type("bt.");
  await press("Leerzeichen");
  await press("9");
  assert.match(await target("karte").innerText(), /äbt\. 9/);
  await shot("Tastatur-Live");
  await p.keyboard.press("Escape");
  await end();
  await tap(quick("linie"));
  await tap(btn("Pfeilbeschriftung bearbeiten", ring()));
  await press("ü");
  await p.keyboard.press("Escape");
  await target("zellen").locator("[data-cell]").first().dblclick();
  await press("7");
  await press("Eingabetaste");
  assert.match(await target("zellen").innerText(), /7/);
  await tap(quick("uhr"));
  await tap(btn("Timer einstellen", ring()));
  const timer = p.getByLabel("Timername", { exact: true });
  await timer.click();
  await press("s");
  await press("1");
  assert.equal(await timer.inputValue(), "s1");
  await press("Tastatur ausblenden");
  await btn("Übernehmen", p.getByRole("dialog")).click();
  await tap(quick("kurve"));
  await tap(btn("Mehr", ring()));
  await btn("Diagrammdaten bearbeiten", p.getByRole("menu")).click();
  const title = p.locator("input[name=title]");
  await title.click();
  await press("ä");
  assert.ok((await title.inputValue()).includes("ä"));
  await press("Tastatur ausblenden");
  await p.keyboard.press("Escape");
  await exit();
  console.log(
    "PASS Live-Tastatur für Wirkungsgefüge, Pfeil, Tabellenzelle, Timer und Diagramm ohne Navigationswechsel",
  );
}
async function format(id) {
  await field(id).click();
  const m = p.locator(".method-format-popup");
  if (await btn("Tastatur ausblenden", key()).isVisible())
    await press("Tastatur ausblenden");
  await tap(btn("Kursiv", m));
  await tap(btn("Unterstrichen", m));
  await tap(btn("Fett", m));
  await m.getByLabel("Schriftart").selectOption("Nunito");
  await tap(btn("Schrift vergrößern", m));
  await tap(btn("Linksbündig", m));
  const color = m.getByLabel("Schriftfarbe");
  await color.fill("#2456a7");
  await color.blur();
  const b = await field(id).boundingBox();
  await tap(btn("Beschriftung verschieben", m), 12, 8);
  const after = await field(id).boundingBox();
  assert.ok(after.x > b.x + 5);
  await shot("Format-" + id);
  await p.mouse.click(10, 10);
  assert.equal(
    await field(id).evaluate((el) => getComputedStyle(el).fontStyle),
    "italic",
  );
}
async function square() {
  await openMethods();
  await shot("Methodenkoffer");
  await insert("Nachhaltigkeitsdreieck", false);
  const local = paper().locator("[data-triangle]");
  await p.mouse.click(...(await locate(local, 0.5, 0.5)));
  assert.equal(await local.locator("[data-triangle-point]").count(), 1);
  await p.keyboard.press("Meta+z");
  await p.keyboard.press("Meta+z");
  await local.waitFor({ state: "detached" });
  await insert("Wertequadrat", true);
  const svg = paper().locator("[data-value-board]");
  await p.keyboard.press("Meta+z");
  await svg.waitFor({ state: "detached" });
  assert.equal((await read()).slides.length, 2);
  await p.keyboard.press("Meta+Shift+z");
  await svg.waitFor();
  assert.equal((await read()).slides.length, 3);
  await film("Wertequadrat");
  for (const [k, v] of Object.entries({
    x: "Einkommen der Bauern",
    y: "Umweltschutz",
    left: "gering",
    right: "hoch",
    top: "hoch",
    bottom: "gering",
  }))
    await set(k, v);
  await set(
    "left",
    "Ein außergewöhnlich langes Achsenende mit mehreren Begriffen und Zahlen 1234567",
  );
  assert.ok(
    await field("left").evaluate(
      (el) =>
        el.clientHeight >= el.scrollHeight - 1 &&
        el.clientWidth >= el.scrollWidth - 1,
    ),
  );
  await set("left", "gering");
  await format("y");
  for (let i = 0; i < 3; i++) {
    await touch(...(await locate(svg, 0.69, 0.5)));
    await touch(...(await locate(svg, 0.5, 0.28)));
  }
  await configure(1, "Gusto Etna", "Nur Name");
  await configure(2, "Pistì", "Nummer und Name");
  await set("legend3", "Aroma Sicilia");
  await configure(3, "Aroma Sicilia", "Nur Name");
  const g = svg.locator("[data-value-group]").first(),
    before = await g.getAttribute("data-value-x");
  await tap(paper().locator('[data-value-plus="1"]'), 60, 50);
  assert.equal(await g.getAttribute("data-value-x"), before);
  await p.mouse.move(10, 10);
  await shot("Wertequadrat");
  await end();
  await format("legend1");
  console.log(
    "PASS Neue Folie atomar, sechs Texte, Formatierung, drei identische Positionen, Legende und verschiebbare Gruppennamen",
  );
}
async function configure(id, name, mode) {
  await tap(paper().locator('[data-value-plus="' + id + '"]'));
  const m = p.locator(".value-options"),
    n = m.getByLabel("Gruppenname", { exact: true });
  await n.fill(name);
  await n.press("Enter");
  await m.getByTitle(mode).click();
  if (id === 1) {
    await btn("Farbe Grün", m).click();
    await btn("Beschriftung formatieren", m).click();
    await btn("Kursiv", m).click();
  }
  await p.keyboard.press("Escape");
  await m.waitFor({ state: "detached" });
  assert.equal(await field("legend" + id).inputValue(), name);
}
async function triangle() {
  await live();
  await insert("Nachhaltigkeitsdreieck", false);
  await action("Rückgängig");
  await paper().locator("[data-triangle]").waitFor({ state: "detached" });
  await film("Dreieck");
  await insert("Nachhaltigkeitsdreieck", true);
  const svg = paper().locator("[data-triangle]");
  await action("Rückgängig");
  await svg.waitFor({ state: "detached" });
  await p.keyboard.press("Meta+Shift+z");
  await svg.waitFor();
  await field("d0").click();
  await press("Umschalt");
  await press("N");
  await p.keyboard.type("atur");
  await press("Eingabetaste");
  assert.equal(await field("d0").inputValue(), "Natur");
  for (const [k, v] of Object.entries({
    d1: "Wirtschaft",
    d2: "Soziales",
    s0: "Artenvielfalt",
    s1: "Einkommen",
    s2: "Teilhabe",
  }))
    await set(k, v);
  for (const xy of [
    [0.5, 0.4],
    [0.4, 0.64],
    [0.55, 0.65],
  ])
    await touch(...(await locate(svg, ...xy)));
  const points = svg.locator("[data-triangle-point]");
  assert.equal(await points.count(), 3);
  await tap(btn("Dreieck gestalten", paper()));
  const options = p.locator(".triangle-options");
  await options.getByLabel("Skalierungsraster").check();
  await options.getByLabel("Hilfslinien").check();
  const slider = options.getByLabel("Linienstärke");
  await slider.press("ArrowRight");
  for (const [label, c] of Object.entries({
    "Farbe oben": "#24763a",
    Hintergrund: "#fafcfb",
    Linienfarbe: "#3f5562",
  })) {
    const input = options.getByLabel(label);
    await input.fill(c);
    await input.blur();
  }
  await shot("Raster");
  await p.keyboard.press("Escape");
  await options.waitFor({ state: "detached" });
  assert.equal(await svg.locator("[data-triangle-grid] line").count(), 27);
  assert.equal(await svg.locator("[data-triangle-guides] line").count(), 3);
  const a = svg.locator('[data-triangle-point="1"]'),
    prior = await a.getAttribute("data-shares");
  await tap(a, 65, 58);
  const moved = await a.getAttribute("data-shares");
  assert.notEqual(moved, prior);
  await action("Rückgängig");
  assert.equal(await a.getAttribute("data-shares"), prior);
  await p.keyboard.press("Meta+Shift+z");
  assert.equal(await a.getAttribute("data-shares"), moved);
  await configure(1, "Kakao", "Nummer und Name");
  await configure(2, "Kaffee", "Nur Name");
  await configure(3, "Tee", "Nur Name");
  await tap(paper().locator(".value-legend-dot").first());
  await p.mouse.move(10, 10);
  await shot("Nachhaltigkeitsdreieck");
  await end();
  await tap(paper().locator('[data-value-plus="1"]'));
  await btn("Gleiche Position hinzufügen").click();
  assert.equal(await points.count(), 4);
  await tap(paper().locator('[data-value-plus="4"]'));
  await btn("Position entfernen").click();
  assert.equal(await points.count(), 3);
  const id = await svg.getAttribute("data-triangle");
  await tap(quick(id));
  await btn("Dreieck gestalten", ring()).click();
  await options.waitFor();
  await p.keyboard.press("Escape");
  await format("s2");
  await exit();
  const data = await read(),
    board = data.slides.flatMap((s) => s.items).find((o) => o.id === id);
  assert.equal(data.slides.length, 4);
  assert.equal(board.valueSquare.triangle.stroke, 4);
  assert.equal(board.valueSquare.triangle.background, "#fafcfb");
  assert.equal(board.valueSquare.positions[0].mode, "both");
  assert.equal(board.valueSquare.positions[0].name, "Kakao");
  for (const pos of board.valueSquare.positions) assert.ok(pos.x + pos.y <= 1);
  const geo = triangleLayout(board.w, board.h);
  assert.ok(Math.abs(geo.height / geo.side - Math.sqrt(3) / 2) < 1e-8);
  await target(id).locator(".app-grip").click();
  await p.keyboard.press("Meta+d");
  const items = (await read()).slides.flatMap((sl) => sl.items);
  const copy = items.find((it) => it.valueSquare?.triangle && it.id !== id);
  assert.deepEqual(copy.valueSquare, board.valueSquare);
  assert.ok(items.some((i) => i.valueSource === copy.id));
  await p.keyboard.press("Meta+z");
  await app.close();
  await start();
  const reopened = await read();
  assert.deepEqual(
    reopened.slides.flatMap((s) => s.items).find((o) => o.id === id)
      .valueSquare,
    board.valueSquare,
  );
  console.log(
    "PASS Dreieck live, Bildschirmtastatur, Skalen, Raster, Farben, Tippen, Verschieben, Löschen, Hervorheben, Duplikat, Neustart",
  );
  await live();
  await action("Werkzeuge einblenden");
  await action("Dateiausgabe");
  await btn("PDF exportieren").click();
  const dialog = p.getByRole("dialog", { name: "Als PDF exportieren" }),
    pdf = join(out, "Methoden.pdf");
  await dialog.getByLabel("Folien (leer für alle)").fill("1-4");
  await key().locator(".key-header").waitFor();
  await paint();
  const formBounds = await dialog.boundingBox();
  assert.ok(formBounds.y + formBounds.height <= (await key().boundingBox()).y);
  await shot("Tastatur-Export");
  await dialog.getByLabel("Fassung").selectOption("full");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, resolve(pdf));
  await btn("Exportieren", dialog).click();
  for (let i = 0; i < 100 && !(await readFile(pdf).catch(() => null)); i++)
    await wait(120);
  const text = execFileSync(process.env.PDFTOTEXT || "pdftotext", [pdf, "-"], {
    encoding: "utf8",
  }).replace(/\s+/g, "");
  for (const s of ["Kakao", "Teilhabe", "Natur", "GustoEtna", "Umweltschutz"])
    assert.ok(text.includes(s), s + " in PDF");
  assert.doesNotMatch(text, /antippen|Hilfslinien|Schraffur/);
  console.log("PASS PDF mit durchsuchbaren Methodenbeschriftungen");
}
try {
  await start();
  console.log(mode === "board" ? "Große Tafel" : "16:9");
  if (mode !== "board" && !process.env.FOLIO_METHODS_ONLY) await textTest();
  await square();
  await triangle();
  assert.deepEqual(errors, []);
  console.log("PASS Smartboard und Methoden");
} catch (e) {
  console.error(errors, e.stack);
  await shot("Diagnose").catch(() => {});
  process.exitCode = 1;
} finally {
  await end().catch(() => {});
  await app?.close();
  await rm(home, { recursive: true, force: true });
}
