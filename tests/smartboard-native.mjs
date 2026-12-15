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
import {
  emptyTriangle,
  emptyValueSquare,
  changeValueSquare,
} from "../src/value-square.ts";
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
if (mode === "format") {
  const plan = changeValueSquare(emptyValueSquare(), {
    type: "add",
    x: 0.7,
    y: 0.55,
  });
  d.slides[1].items = [
    item("valueSquare", {
      id: "quadrat",
      valueSquare: plan,
      x: 15,
      y: 80,
      w: 525,
      h: 460,
    }),
    item("valueLegend", {
      id: "legende",
      valueSource: "quadrat",
      x: 60,
      y: 566,
      w: 380,
      h: 134,
    }),
    item("valueSquare", {
      id: "dreieck",
      valueSquare: emptyTriangle(),
      x: 555,
      y: 80,
      w: 700,
      h: 485,
    }),
  ];
}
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
async function relativeMode() {
  await tap(btn("Dreieck gestalten", paper()));
  await p.getByLabel("Relative Anteile (100 %)").check();
  await p.keyboard.press("Escape");
  await paper().locator("[data-assessment]").waitFor({ state: "detached" });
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
  await relativeMode();
  const local = paper().locator("[data-triangle]");
  await p.mouse.click(...(await locate(local, 0.5, 0.5)));
  assert.equal(await local.locator("[data-triangle-point]").count(), 1);
  await p.keyboard.press("Meta+z");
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
  await relativeMode();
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
async function assessment() {
  await insert("Nachhaltigkeitsdreieck", true);
  const svg = paper().locator("[data-assessment]");
  await svg.waitFor();
  const id = await svg.getAttribute("data-triangle");
  const axis = async (i, v) =>
    svg.locator('[data-assessment-axis="' + i + '"]').evaluate((l, v) => {
      const x = l.x1.baseVal.value,
        y = l.y1.baseVal.value;
      const p = new DOMPoint(
        x + (l.x2.baseVal.value - x) * v,
        y + (l.y2.baseVal.value - y) * v,
      ).matrixTransform(l.getScreenCTM());
      return [p.x, p.y];
    }, v);
  const add = async (...values) => {
    for (const i of [1, 2, 0]) await touch(...(await axis(i, values[i])));
  };
  await film("Bewertung");
  await set("s1", "Einkommen");
  await set("s0", "Artenvielfalt");
  await set("s2", "Teilhabe");
  await touch(...(await axis(2, 0.5)));
  await btn("Abbrechen", paper()).click();
  assert.equal(await svg.locator("[data-pending]").count(), 0);
  await add(0.85, 0.47, 0.74);
  await configure(1, "Kakao", "Nummer und Name");
  await tap(btn("Dreieck gestalten", paper()));
  const m = p.locator(".triangle-options");
  await m.getByLabel("Farbfelder").uncheck();
  assert.equal(await svg.locator("[data-field]").count(), 0);
  await m.getByLabel("Farbfelder").check();
  await m.getByLabel("Feld oben").fill("#36ae74");
  await m.getByLabel("Farbintensität").press("ArrowRight");
  await m.getByLabel("Gruppenlinien").press("ArrowRight");
  await m.getByLabel("Hilfslinien", { exact: true }).check();
  await btn("Hilfslinie 2", m).click();
  assert.equal(await svg.locator("[data-level]").count(), 3);
  await m.getByLabel("Gestrichelt").uncheck();
  assert.equal(await svg.locator("[data-level][stroke-dasharray]").count(), 0);
  await btn("Hilfslinie 2", m).click();
  await m.getByLabel("Gestrichelt").check();
  await shot("Ebenen");
  await p.keyboard.press("Escape");
  await tap(paper().locator('[data-value-plus="1"]'));
  const opt = p.locator(".value-options");
  await opt.getByLabel("Flächenfüllung").check();
  await opt.getByLabel("Schraffierung").check();
  await opt.getByLabel("Ökonomie bewerten").press("ArrowRight");
  await p.keyboard.press("Escape");
  await add(0.43, 0.88, 0.65);
  await configure(2, "Kaffee", "Nummer und Name");
  await add(0.63, 0.6, 0.94);
  await configure(3, "Bananen", "Nummer und Name");
  assert.equal(await svg.locator("[data-result]").count(), 3);
  await shot("Bewertung-Editor");
  await end();
  const doc = await read(),
    board = doc.slides.flatMap((s) => s.items).find((o) => o.id === id);
  assert.equal(board.valueSquare.triangle.assessment.width, 6);
  assert.equal(board.valueSquare.triangle.assessment.opacity, 23);
  assert.equal(board.valueSquare.triangle.assessment.inks[0], "#36ae74");
  assert.equal(board.valueSquare.positions[0].y, 0.48);
  assert.equal(board.valueSquare.positions[0].x, 0.85);
  assert.equal(board.valueSquare.positions[0].z, 0.74);
  await target(id).locator(".app-grip").click();
  await p.keyboard.press("Meta+d");
  const copy = (await read()).slides
    .flatMap((s) => s.items)
    .find((o) => o.id !== id && o.valueSquare?.triangle?.assessment);
  assert.deepEqual(copy.valueSquare, board.valueSquare);
  await p.keyboard.press("Meta+z");
  await live();
  await action("Werkzeuge einblenden");
  await shot("Bewertung-Live");
  const [x, y] = await axis(0, 0.85),
    [, to] = await axis(0, 0.95);
  await touch(x, y, 0, to - y);
  const point = svg
    .locator('[data-triangle-point="1"][data-axis="0"] circle')
    .first();
  const b = await point.boundingBox();
  assert.ok(Math.abs(b.y + b.height / 2 - to) < 2);
  await action("Rückgängig");
  await p.keyboard.press("Meta+Shift+z");
  for (let i = 3; i < 12; i++) await add(0.63, 0.6, 0.94);
  assert.equal(await svg.locator("[data-result]").count(), 12);
  await tap(btn("Kakao hervorheben", paper()));
  await shot("Bewertung-12");
  await exit();
  const saved = (await read()).slides
    .flatMap((s) => s.items)
    .find((o) => o.id === id).valueSquare;
  assert.equal(saved.positions.length, 12);
  assert.equal(saved.positions[0].x, 0.95);
  for (const g of saved.positions.slice(2))
    assert.deepEqual([g.x, g.y, g.z], [0.63, 0.6, 0.94]);
  await app.close();
  await start();
  assert.deepEqual(
    (await read()).slides.flatMap((s) => s.items).find((o) => o.id === id)
      .valueSquare,
    saved,
  );
  console.log(
    "PASS drei unabhängige Werte, Editor, Live, Ebenen, 12 Gruppen, Kopie, Undo/Redo, Übernahme, Neustart",
  );
  await live();
  await action("Werkzeuge einblenden");
  await action("Dateiausgabe");
  await btn("PDF exportieren").click();
  const dialog = p.getByRole("dialog", { name: "Als PDF exportieren" }),
    pdf = join(out, "Bewertung.pdf");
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
  for (const word of ["Kakao", "Einkommen", "Teilhabe", "Artenvielfalt"])
    assert.ok(text.includes(word), word);
  assert.doesNotMatch(text, /antippen|Hilfslinien/);
  console.log("PASS PDF mit durchsuchbaren Skalen und Gruppen");
}

async function keyboardStyles() {
  const kbtn = (n) => btn(n, key());
  const setSize = async (n) => {
    await press("Schriftgröße");
    await press(n + " px");
  };
  const color = async () => {
    await press("Schriftfarbe");
    await press("Textfarbe #2864b5");
  };
  const focused = async (field) =>
    assert.ok(
      await field.evaluate((e) => document.activeElement === e),
      String(field),
    );
  const open = async () => {
    await press("Tastatur einblenden");
    await kbtn("Schriftgröße").waitFor();
  };
  const pos = async (id) =>
    target(id).evaluate((el) => [
      el.style.left,
      el.style.top,
      el.style.width,
      el.style.height,
    ]);
  const check = async (id, before) => assert.deepEqual(await pos(id), before);
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setContentSize(1320, 800),
  );
  await film("Schrift");
  const text = target("satz").locator(".text-body"),
    before = await pos("satz");
  await target("satz").dblclick();
  await text.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector("b"));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  });
  await open();
  assert.equal(await kbtn("Fett").getAttribute("aria-pressed"), "true");
  await press("Kursiv");
  await press("Unterstrichen");
  await color();
  await press("Schriftgröße");
  await shot("Schriftgrad");
  await press("Größe 3");
  await press("Größe 7");
  await press("Größe übernehmen");
  await focused(text);
  assert.equal(await p.evaluate(() => getSelection().toString()), "Wachstum");
  console.log("Format", await text.innerHTML());
  const run = await text.evaluate((el) => {
    const node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode();
    const st = getComputedStyle(node.parentElement);
    return [
      st.fontSize,
      st.fontStyle,
      st.color,
      !!node.parentElement.closest("u"),
      getComputedStyle(el).fontSize,
    ];
  });
  assert.deepEqual(run, ["37px", "italic", "rgb(40, 100, 181)", true, "40px"]);
  await shot("Textformatierung");
  await p.keyboard.press("Meta+End");
  await text.evaluate((el) =>
    getSelection().collapse(el, el.childNodes.length),
  );
  await press("Schriftgröße");
  await press("Kleiner");
  await press("Größer");
  await press("24 px");
  await press("Fett");
  await press("x");
  await p.keyboard.type("y");
  await press("z");
  console.log("Caret", await text.innerHTML());
  assert.match(await text.innerText(), /Vielfaltxyz/);
  assert.equal(
    await text.evaluate((el) => {
      const t = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node, last;
      while ((node = t.nextNode())) last = node;
      return getComputedStyle(last.parentElement).fontSize;
    }),
    "24px",
  );
  await press("Tastatur ausblenden");
  await open();
  await press("Tastatur ausblenden");
  await check("satz", before);
  const se = paper().locator('[data-grip="se"]');
  const grip = await se.boundingBox();
  assert.ok(grip);
  await p.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await p.mouse.down();
  await p.mouse.move(
    grip.x + grip.width / 2 + 32,
    grip.y + grip.height / 2 + 12,
    { steps: 6 },
  );
  await p.mouse.up();
  await paint();
  const larger = await pos("satz");
  assert.ok(parseFloat(larger[2]) > parseFloat(before[2]) + 15);
  assert.deepEqual(larger.slice(0, 2), before.slice(0, 2));
  assert.match(await text.innerText(), /Vielfaltxyz/);
  await p.keyboard.press("Meta+z");
  await paint();
  await check("satz", before);
  await end();
  await target("uhr").click({ position: { x: 12, y: 12 } });
  const num = p.getByLabel("Dauer (Sekunden)", { exact: true });
  await num.click();
  await num.selectText();
  await press("Tastatur einblenden");
  assert.equal(await kbtn("Fett").count(), 0);
  await press("9");
  await press("0");
  await press("Eingabetaste");
  assert.equal(await num.inputValue(), "90");
  console.log(
    "PASS Editor, Auswahl, kombinierte Formatierung, Eingabemarke, individuelle Größe, Ziffern",
  );
  await live();
  await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0];
    w.setSimpleFullScreen(false);
    w.setContentSize(1320, 800);
    w.center();
  });
  await wait(400);
  await film("Zellen");
  for (const id of ["karte", "linie"]) {
    const orig = await pos(id);
    if (id === "linie") {
      await tap(quick(id));
      await tap(btn("Pfeilbeschriftung bearbeiten", ring()));
    } else await target(id).dblclick();
    await press("Kursiv");
    await setSize(24);
    await color();
    await p.keyboard.press("Escape");
    await check(id, orig);
    assert.match(await target(id).locator(".text-body").innerHTML(), /24px/);
  }
  const cell = target("zellen").locator("[data-cell]").first();
  const origin = await pos("zellen");
  await cell.dblclick();
  await press("a");
  await press("Fett");
  await color();
  await setSize(28);
  await press("Unterstrichen");
  await press("Kursiv");
  await focused(cell.locator("textarea"));
  await p.keyboard.type("b");
  await press("c");
  await shot("Tabelleneingabe");
  await press("Eingabetaste");
  assert.equal(await cell.innerText(), "abc");
  await check("zellen", origin);
  await end();
  await tap(quick("uhr"));
  await tap(btn("Timer einstellen", ring()));
  const timer = p.getByLabel("Timername", { exact: true });
  await timer.click();
  await press("s");
  await press("1");
  await press("Kursiv");
  await setSize(16);
  await color();
  await focused(timer);
  await press("Tastatur ausblenden");
  await btn("Übernehmen", p.getByRole("dialog")).click();
  assert.equal(
    await target("uhr")
      .locator(".timer-caption text")
      .getAttribute("font-style"),
    "italic",
  );
  await tap(quick("kurve"));
  await tap(btn("Mehr", ring()));
  await btn("Diagrammdaten bearbeiten", p.getByRole("menu")).click();
  const chart = p.locator(".chart-panel");
  for (const [name, value] of [
    ["title", "Versuch"],
    ["xLabel", "Zeit"],
    ["yLabel", "Höhe"],
    ["legend0", "Erbse"],
  ]) {
    const input = chart.locator('input[name="' + name + '"]');
    await input.click();
    await input.fill(value);
    await press("Kursiv");
    await color();
    await setSize(name === "title" ? 24 : 12);
    await focused(input);
    if (name === "title") await shot("Diagrammtitel");
    await press("Tastatur ausblenden");
  }
  await p.keyboard.press("Escape");
  console.log(
    "PASS Live, Form, Pfeil, Tabelle, Timer, Diagramm und einzelne Legende",
  );
  await action("Nächste Folie");
  await film("Methodentext");
  for (const name of ["top", "x", "legend1", "d1", "s0"]) {
    const input = field(name);
    await input.click();
    await press("Kursiv");
    await press("Unterstrichen");
    await setSize(20);
    await color();
    await focused(input);
    await press("m");
    await p.keyboard.type("ix");
    if (name === "d1") await shot("Dreieck-Tastatur");
    await press("Eingabetaste");
  }
  await tap(paper().locator('[data-value-plus="1"]').first());
  const group = p.getByLabel("Gruppenname", { exact: true });
  await group.click();
  await press("Kursiv");
  await color();
  await press("g");
  await press("Eingabetaste");
  await p.keyboard.press("Escape");
  await end();
  await exit();
  const saved = await read();
  const find = (id) =>
    saved.slides.flatMap((s) => s.items).find((o) => o.id === id);
  assert.match(find("satz").html, /37px/);
  assert.match(find("satz").html, /24px/);
  assert.equal(find("uhr").seconds, 90);
  assert.equal(find("uhr").timerStyle.italic, true);
  assert.deepEqual(find("zellen").table.cells[0][0], {
    text: "abc",
    bold: true,
    italic: true,
    underline: true,
    color: "#2864b5",
    size: 28,
  });
  assert.deepEqual(find("zellen").table.cells[0][1], { text: "" });
  const chartStyles = find("kurve").chart.labels;
  assert.equal(chartStyles.title.size, 24);
  assert.equal(chartStyles.legend0.size, 12);
  assert.equal(chartStyles.xLabel.color, "#2864b5");
  assert.equal(chartStyles.yLabel.italic, true);
  for (const [id, names] of [
    ["quadrat", ["top", "x", "legend1", "tag1"]],
    ["dreieck", ["d1", "s0"]],
  ]) {
    const styles = find(id).valueSquare.styles;
    for (const name of names) assert.equal(styles[name].color, "#2864b5", name);
    assert.equal(styles.right, undefined);
    assert.equal(styles.d0, undefined);
  }
  await app.close();
  await start();
  const reopened = await read();
  assert.deepEqual(reopened.slides, saved.slides);
  console.log(
    "PASS Wertequadrat, Legende, Gruppenname, Nachhaltigkeitsdreieck, unabhängige Stile und Neustart",
  );
  assert.deepEqual(errors, []);
}

try {
  await start();
  if (mode === "assessment") await assessment();
  else if (mode === "format") await keyboardStyles();
  else {
    console.log(mode === "board" ? "Große Tafel" : "16:9");
    if (mode !== "board" && !process.env.FOLIO_METHODS_ONLY) await textTest();
    await square();
    await triangle();
    assert.deepEqual(errors, []);
    console.log("PASS Smartboard und Methoden");
  }
} catch (e) {
  console.error(errors, e.stack);
  await shot("Diagnose").catch(() => {});
  process.exitCode = 1;
} finally {
  await end().catch(() => {});
  await app?.close();
  await rm(home, { recursive: true, force: true });
}
