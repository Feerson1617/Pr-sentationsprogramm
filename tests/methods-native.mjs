import { entry } from "../src/workshop.ts";
import { lifeLines, addLifeLine } from "../src/life-lines.ts";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { createCanvas } from "@napi-rs/canvas";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { _electron } from "playwright-core";
import { blank, item, slide } from "../src/model.ts";
import { workshop, newCard } from "../src/workshop.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";

const mode = process.argv[2] ?? "Wippe",
  base = process.env.FOLIO_APP,
  dir = join(process.env.RUNNER_TEMP, "Methoden");
assert.ok(base?.endsWith("/Folio.app"));
const tmp = await realpath(await mkdtemp(join(tmpdir(), "folio-methoden-"))),
  home = join(tmp, "home"),
  profile = join(tmp, "Profil"),
  root = join(tmp, "Dokumente", "Folio-Materialbibliothek");
for (const folder of [
  dir,
  profile,
  root,
  join(home, "Library/Application Support"),
])
  await mkdir(folder, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const doc = blank("Gemeinsam abwägen");
doc.slides[0].name = "Ergebnisse";
if (mode === "Stapel" || mode === "Verlauf") {
  const b = workshop("balance");
  b.title = "Welche Gründe überzeugen uns?";
  b.cards = Array.from({ length: 50 }, (_, i) => ({
    ...newCard(
      "Argument " +
        (i + 1) +
        "\n" +
        [
          "Kurze Wege",
          "Platz zum Spielen und für Begegnung",
          "Lärm in den Nachbarstraßen",
          "Kosten",
          "Sicherheit auf dem Schulweg",
        ][i % 5],
    ),
    position: i % 3 === 0 ? -0.63 : i % 2 ? 0.63 : 0.631,
    color: i % 3 ? "#397658" : "#3769ac",
  }));
  doc.slides[0].items = [
    item("workshop", { x: 25, y: 18, w: 1230, h: 684, workshop: b }),
  ];
  doc.version = 3;
}
if (mode === "Lebendig") {
  for (let i = 0; i < 2; i++) {
    const c = createCanvas(800, 500),
      g = c.getContext("2d");
    g.fillStyle = "#e3edeb";
    g.fillRect(0, 0, 800, 500);
    g.fillStyle = "#62987b";
    g.beginPath();
    g.moveTo(0, 440);
    for (let x = 0; x <= 800; x += 10)
      g.lineTo(
        x,
        320 - 115 * Math.sin(x / 118 + i * 3) - 45 * Math.cos(x / 44),
      );
    g.lineTo(800, 500);
    g.lineTo(0, 500);
    g.fill();
    g.font = "bold 44px Arial";
    g.fillStyle = "#213c31";
    g.fillText(i ? "Profil B" : "Profil A", 38, 70);
    doc.media["profil" + i] = c.toDataURL("image/png");
    doc.slides[0].items.push(
      item("image", {
        asset: "profil" + i,
        id: "bild" + i,
        x: 390 + i * 430,
        y: 26,
        w: 392,
        h: 245,
      }),
    );
  }
  const pdf = await PDFDocument.create(),
    page = pdf.addPage([800, 500]);
  page.drawImage(await pdf.embedPng(doc.media.profil0), {
    x: 0,
    y: 0,
    width: 800,
    height: 500,
  });
  page.drawText("PDF-Profil", { x: 620, y: 450, size: 24 });
  doc.media.profilpdf = await pdf.saveAsBase64({ dataUri: true });
  Object.assign(doc.slides[0].items[0], { pdfAsset: "profilpdf", pdfPage: 1 });
  doc.slides[0].items.push(
    item("chart", {
      x: 510,
      y: 335,
      w: 590,
      h: 295,
      chart: {
        type: "line",
        numeric: false,
        xScale: "auto",
        data: [
          ["Station", "Temperatur (°C)"],
          ["A", "14"],
          ["B", "9"],
          ["C", "16"],
        ],
      },
    }),
  );
}
if (mode === "Überblick") {
  const b = workshop("balance");
  b.cards = Array.from({ length: 50 }, (_, i) => ({
    ...newCard(
      "Überlegung " +
        (i + 1) +
        "\n" +
        [
          "Weniger Verkehr am Morgen",
          "Sicherheit auf dem Schulweg",
          "Platz zum Spielen und für Begegnung",
          "Längere Lieferwege",
        ][i % 4],
    ),
    color: ["#38694d", "#3864a0", "#ab6230"][i % 3],
    position: i % 4 ? 0.735 : i % 6 ? -0.78 : -0.32,
  }));
  const board = workshop("sort");
  board.categories = Array.from({ length: 12 }, (_, i) =>
    entry("Bereich " + (i + 1), ["#38694d", "#3864a0", "#ab6230"][i % 3]),
  );
  board.cards = Array.from({ length: 75 }, (_, i) => ({
    ...newCard("Aussage " + (i + 1)),
    category: board.categories[i < 31 ? 0 : i % 12].id,
  }));
  const line = lifeLines();
  addLifeLine(line);
  line.data = [
    ["Ereignis", "Gruppe A", "Gruppe B"],
    ...Array.from({ length: 34 }, (_, i) => [
      "Phase " + (i + 1),
      i === 16 ? "" : String(0.7 * Math.sin(i / 4)),
      String(0.8 * Math.cos(i / 6)),
    ]),
  ];
  for (const [i, it] of [
    item("workshop", { workshop: b }),
    item("workshop", { workshop: board }),
    item("chart", { chart: line }),
  ].entries()) {
    if (i) doc.slides.push(slide("Ergebnisse " + (i + 1)));
    doc.slides[i].items = [{ ...it, x: 25, y: 24, w: 1230, h: 672 }];
  }
  doc.version = 3;
}

if (["Stände", "Vorlagen", "Augen"].includes(mode)) {
  const b = workshop("balance");
  b.title = "Den Schulweg neu gestalten?";
  b.cards = [
    { ...newCard("Sicherer Schulweg"), position: -0.83 },
    { ...newCard("Zusätzliche Wege"), color: "#3769ac", position: 0.95 },
  ];
  if (mode === "Stände") b.cards[1].cover = true;
  const board = item("workshop", {
    workshop: b,
    x: 25,
    y: 24,
    w: 1230,
    h: 672,
  });
  doc.slides[0].items = [board];
  doc.version = 4;
  if (mode === "Augen") {
    const sort = workshop("sort");
    sort.categories[1].cover = true;
    sort.categories[1].name = "Nur für Lehrkräfte";
    sort.cards = [
      { ...newCard("Nicht verraten"), category: sort.categories[1].id },
    ];
    const line = lifeLines();
    addLifeLine(line);
    line.data[0][2] = "Geheim";
    line.life.covers = [null, "zweite"];
    line.data[1] = ["Start", "0.1", "0.7"];
    for (const obj of [
      item("workshop", { workshop: sort }),
      item("chart", { chart: line }),
    ]) {
      const sl = slide();
      sl.items.push({ ...obj, x: 25, y: 24, w: 1230, h: 672 });
      doc.slides.push(sl);
    }
  }
}
doc.slides.push(slide("Ausblick"));
await writeFile(join(root, "Unterricht.folio"), JSON.stringify(doc));
let app,
  p,
  cast = false;
const errors = [];
const paper = () => p.locator(".paper");
const btn = (name, within = p) =>
  within.getByRole("button", { name, exact: true });
const title = (name, within = p) => within.getByTitle(name, { exact: true });
const wait = (ms) => p.waitForTimeout(ms);
async function shot(name) {
  await wait(250);
  await nativeScreenshot(app, join(dir, name + ".png"));
}
async function start() {
  app = await _electron.launch({
    executablePath: join(base, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile, "--use-fake-device-for-media-stream"],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: join(tmp, "Dokumente"),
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
}
async function live() {
  await btn("Live präsentieren").click();
  await p.locator(".live-navigation").waitFor();
  await wait(450);
}
async function insert(id, next = false) {
  const methods = p.locator(".method-koffer");
  if (!(await methods.isVisible()))
    await title("Seitenleiste einblenden").click();
  if ((await methods.getAttribute("open")) === null)
    await methods.locator("summary").click();
  const method = methods.locator('[data-method="' + id + '"]');
  await method.scrollIntoViewIfNeeded();
  if (id === "balance") await shot("Koffer");
  await method.locator("button").nth(+next).click();
}
async function read() {
  assert.ok(await p.evaluate(() => window.folioFlushForClose()));
  return p.evaluate(
    async (id) => (await window.folioDesktop.project(id)).doc,
    doc.id,
  );
}
async function drag(el, x, y, touch = false, steps = 22) {
  const r = await el.boundingBox(),
    sx = r.x + r.width / 2,
    sy = r.y + r.height / 2;
  if (touch) {
    const c = await p.context().newCDPSession(p);
    const send = (type, x, y) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
      });
    await send("touchStart", sx, sy);
    for (let i = 1; i <= steps; i++)
      await send(
        "touchMove",
        sx + ((x - sx) * i) / steps,
        sy + ((y - sy) * i) / steps,
      );
    await send("touchEnd");
    await c.detach();
  } else {
    await p.mouse.move(sx, sy);
    await p.mouse.down();
    await p.mouse.move(x, y, { steps });
    await p.mouse.up();
  }
  await wait(140);
}
async function add(text) {
  await paper().locator(".add-work-card").click();
  await p.getByLabel("Kartentext", { exact: true }).fill(text);
  await btn("Fertig", p.locator(".method-popup")).click();
}
async function checkCardText(board) {
  const clipped = await board.evaluate(async (root) => {
    await document.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    const problems = [];
    for (const card of root.querySelectorAll(".work-card")) {
      const range = document.createRange();
      range.selectNodeContents(card);
      const box = card.getBoundingClientRect();
      for (const line of range.getClientRects()) {
        if (line.right > box.right + 0.5 || line.bottom > box.bottom + 0.5)
          problems.push(card.textContent);
      }
    }
    const field = root.querySelector('[aria-label="Leitfrage"]');
    if (
      field &&
      (field.scrollWidth > field.clientWidth + 1 ||
        field.scrollHeight > field.clientHeight + 1)
    )
      problems.push(field.value);
    return problems;
  });
  assert.deepEqual(
    clipped,
    [],
    "Text außerhalb der sichtbaren Karten oder Leitfrage",
  );
}
async function balance() {
  let board = paper().locator(".card-board");
  let cards = board.locator(".work-card");
  if (mode === "Stapel") {
    await live();
    await checkCardText(board);
    await shot("Stapel-50");
    const page = board.locator(".method-pages span").first(),
      initial = await page.innerText();
    await title("Stapel weiter").click();
    assert.notEqual(initial, await page.innerText());
    await checkCardText(board);
    await shot("Stapel-weiter");
    const mid = cards.nth(2),
      r = await board.boundingBox();
    const start = performance.now();
    await drag(mid, r.x + r.width * 0.19, r.y + r.height * 0.5, true, 42);
    console.log(
      "50 Karten, 42 Touch-Schritte inkl. Wartezeit (ms)",
      Math.round(performance.now() - start),
    );
    await shot("Stapel-Entnahme");
    return;
  }
  await insert("balance");
  await board.getByLabel("Leitfrage").fill("Eine autofreie Schulstraße?");
  await add("Mehr Platz für Fußgänger");
  await add("Längere Lieferwege");
  const r = await board.boundingBox();
  assert.ok(
    await board.evaluate(
      (b) =>
        Math.abs(
          b.firstChild.getBoundingClientRect().width -
            b.getBoundingClientRect().width,
        ) < 1,
    ),
  );
  await drag(cards.first(), r.x + r.width * 0.15, r.y + r.height * 0.54);
  assert.ok(Number(await cards.first().getAttribute("data-position")) < 0);
  await shot("Wippe-Editor");
  const saved = await read();
  assert.equal(saved.slides[0].items[0].workshop.cards.length, 2);
  if (!cast) {
    await app.close();
    await start();
    await boardReady();
    board = paper().locator(".card-board");
    cards = board.locator(".work-card");
  }
  async function boardReady() {
    assert.equal(await paper().locator(".work-card").count(), 2);
  }
  await live();
  const a = await board.boundingBox();
  await drag(cards.nth(1), a.x + a.width * 0.71, a.y + a.height * 0.6, true);
  assert.ok(Number(await cards.nth(1).getAttribute("data-position")) > 0);
  await board.locator(".add-work-card").click();
  const keys = p.locator("[data-board-keyboard].expanded");
  await keys.waitFor();
  await btn("a", keys).click();
  await btn("b", keys).click();
  const field = p.getByLabel("Kartentext", { exact: true });
  assert.equal(await field.inputValue(), "ab");
  await field.fill("Weniger Lärm vor den Klassenräumen");
  await shot("Karten-Tastatur");
  await btn("Tastatur ausblenden", keys).click();
  await btn("Fertig", p.locator(".method-popup")).click();
  await drag(cards.last(), a.x + a.width * 0.15, a.y + a.height * 0.6);
  await shot("Wippe-Live");
  await drag(
    cards.last(),
    a.x + a.width * 0.64,
    a.y + a.height * 0.6,
    false,
    42,
  );
  await shot("Wippe-Neigung");
  await cards.last().click();
  await title("Fett", p.locator(".method-popup")).click();
  await btn("Duplizieren").click();
  assert.equal(await cards.count(), 4);
  await paper().focus();
  await p.keyboard.press("Meta+z");
  await wait(250);
  assert.equal(await cards.count(), 3);
  await p.keyboard.press("Meta+Shift+z");
  await wait(200);
  assert.equal(await cards.count(), 4);
}
async function living() {
  const pic = paper().locator('[data-item="bild0"]');
  const menu = async (el) => {
    await el.click({ button: "right", position: { x: 26, y: 28 } });
    return p.getByRole("menu", { name: "Kontextmenü" });
  };
  await paper().focus();
  await p.keyboard.press("Meta+a");
  await btn("In lebendige Methode umwandeln", await menu(pic)).click();
  const dock = paper().locator(".living-dock");
  await dock.waitFor();
  const state = (await read()).slides[0];
  assert.equal(state.items.filter((i) => i.living).length, 3);
  await btn("Aussage", dock).click();
  const field = paper().locator('[contenteditable="true"]');
  await field.fill("Hier steigt das Gelände an.");
  await p.keyboard.press("Escape");
  await wait(160);
  const card = paper().locator('[data-kind="shape"]:not([data-line])').first();
  await btn("Punkt oder Bereich zuordnen", await menu(card)).click();
  const r = await pic.boundingBox();
  await p.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.28);
  await p.mouse.down();
  await p.mouse.move(r.x + r.width * 0.78, r.y + r.height * 0.82, {
    steps: 10,
  });
  await p.mouse.up();
  const mark = paper().locator(".reference-mark>div>div");
  await mark.waitFor();
  await shot("Lebendig-Zuordnung");
  const before = await mark.boundingBox();
  await drag(pic, r.x + r.width / 2 + 45, r.y + r.height / 2 + 30);
  assert.ok((await mark.boundingBox()).x > before.x + 20);
  await title("Gesamte Methode auswählen", dock).click();
  const frame = paper().locator(".transform-frame");
  const old = await pic.boundingBox(),
    edge = frame.locator(".frame-edge.top"),
    top = await edge.boundingBox();
  await drag(
    edge,
    top.x + top.width / 2 + 15,
    top.y + top.height / 2 + 25,
    false,
  );
  const moved = await pic.boundingBox();
  assert.ok(moved.y > old.y + 10, "Gesamtverschiebung");
  const grip = frame.locator('[data-grip="se"]'),
    corner = await grip.boundingBox();
  await drag(
    grip,
    corner.x + corner.width / 2 - 92,
    corner.y + corner.height / 2 - 45,
    true,
  );
  const scaled = await pic.boundingBox();
  assert.ok(scaled.width < moved.width - 5, "Gesamtskalierung");
  assert.ok(
    Math.abs((await mark.boundingBox()).width / scaled.width - 0.28) < 0.025,
  );
  await shot("Lebendig-Gesamt");
  await paper().focus();
  await p.keyboard.press("Meta+d");
  await wait(350);
  const copies = (await read()).slides[0].items;
  assert.equal(copies.length, 12);
  const second = copies.slice(6);
  assert.ok(
    second
      .find((i) => i.connection)
      .connection.ends.every((e) => second.some((i) => i.id === e.target)),
  );
  await p.keyboard.press("Meta+z");
  await wait(200);
  await live();
  await shot("Lebendig-Live");
  const b = await pic.boundingBox();
  await drag(pic, b.x + b.width / 2 - 34, b.y + b.height / 2 + 48, true);
  await shot("Lebendig-Verschoben");
}
async function lines() {
  await insert("life", true);
  const plot = paper().locator(".life-plot");
  await plot.waitFor();
  const fill = async (y) => {
    const r = await plot.boundingBox();
    for (let i = 0; i < 5; i++)
      await p.mouse.click(
        r.x + (r.width * (i + 0.5)) / 5,
        r.y + y[i] * r.height,
      );
  };
  await fill([0.5, 0.76, 0.61, 0.32, 0.4]);
  assert.equal(await paper().locator("circle[data-row]").count(), 5);
  await title("Linien und Achsen", paper()).click();
  const popup = p.locator(".method-popup");
  await btn("Linie", popup).click();
  await popup.getByLabel("Linienname 2").fill("Perspektive B");
  await popup.getByLabel("Linienname 1").fill("Perspektive A");
  await btn("Fertig", popup).click();
  await live();
  await paper().getByLabel("Aktive Lebenslinie").selectOption("1");
  await fill([0.36, 0.27, 0.54, 0.67, 0.16]);
  await shot("Lebenslinien-Live");
  const pt = paper().locator('[data-series="1"] circle[data-row="2"]'),
    r = await pt.boundingBox();
  await drag(pt, r.x + r.width / 2, r.y + 78, true);
  assert.ok((await pt.boundingBox()).y > r.y + 40);
  await title("Ereignis 2 bearbeiten", paper()).click();
  await p.getByLabel("Ereignisname").fill("Umbruch");
  await btn("Fertig", popup).click();
  await title("Linien und Achsen", paper()).click();
  await title("Linie 1 ein- oder ausblenden").click();
  assert.equal(await paper().locator("circle[data-row]").count(), 5);
  await title("Linie 1 ein- oder ausblenden").click();
  await btn("Fertig", popup).click();
  await shot("Lebenslinien-Bearbeitet");
}
async function sorting() {
  await insert("sort");
  await add("Weniger Autoverkehr");
  await add("Ein neuer Radweg");
  await checkCardText(paper().locator(".card-board"));
  const cards = paper().locator(".work-card");
  const place = async (index, field, touch) => {
    const r = await paper().locator(".sort-zone").nth(field).boundingBox();
    await drag(
      cards.nth(index),
      r.x + r.width / 2,
      r.y + r.height * 0.54,
      touch,
    );
  };
  await place(0, 1, false);
  await shot("Sortierboard");
  await live();
  await title("Sortierboard einrichten", paper()).click();
  await p.getByLabel("Sortiervorlage").selectOption("Chancen und Risiken");
  await btn("Fertig", p.locator(".method-popup")).click();
  await place(1, 1, true);
  await place(0, 2, true);
  assert.ok(
    (await cards.filter({ hasText: "Radweg" }).boundingBox()).x <
      (await cards.filter({ hasText: "Autoverkehr" }).boundingBox()).x,
  );
  await shot("Chancen-Risiken");
  await title("Sortierboard einrichten", paper()).click();
  await p.getByLabel("Sortiervorlage").selectOption("Placemat");
  await btn("Fertig", p.locator(".method-popup")).click();
  await place(1, 5, false);
  await place(0, 3, true);
  await shot("Placemat");
  assert.equal(await paper().locator(".sort-zone").count(), 6);
}
async function matrix() {
  await insert("matrix");
  const vote = (r, c) =>
    paper().locator('[aria-label="Bewertung ' + r + " " + c + '"]');
  await vote(2, 2).click();
  await vote(2, 2).click();
  assert.equal(await vote(2, 2).innerText(), "○");
  await vote(1, 1).click();
  await title("Begründung 1 1", paper()).click();
  await p.getByLabel("Zelltext", { exact: true }).fill("kurzer Weg");
  await p.keyboard.press("Enter");
  await title("Bewertungslegende bearbeiten", paper()).click();
  await p.getByLabel("Zeichen 1").fill("✓");
  await btn("Fertig", p.locator(".method-popup")).click();
  assert.ok((await vote(1, 1).textContent()).includes("kurzer Weg"));
  await shot("Matrix-Editor");
  await live();
  await vote(1, 3).click();
  await vote(4, 2).click();
  assert.ok((await vote(1, 3).textContent()).includes("✓"));
  await shot("Matrix-Live");
}
async function relations() {
  await insert("relations");
  const line = paper().locator("[data-line]").first();
  const link = async (label) => {
    const box = await line.boundingBox();
    await p.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5, {
      button: "right",
    });
    await btn(label, p.getByRole("menu", { name: "Kontextmenü" })).click();
  };
  await link("Bogen");
  await link("+");
  await link("Farblegende hinzufügen");
  await shot("Wirkungsgefuege");
  await live();
  await shot("Wirkungsgefuege-Live");
}
async function overview() {
  const all = () => title("Gesamtübersicht", paper()).click();
  const board = paper().locator(".card-board");
  await all();
  assert.equal(await board.locator("[data-map-point]").count(), 50);
  const compare = await read();
  await shot("Wippe-Gesamt");
  await btn("Detailansicht").click();
  assert.deepEqual((await read()).slides[0], compare.slides[0]);
  await live();
  await all();
  await board.locator("[data-summary-card]").nth(26).click();
  const popup = p.locator(".method-popup");
  await btn("Fertig", popup).click();
  await shot("Wippe-Detail");
  await title("Nächste Folie", p.locator(".live-navigation")).click();
  await all();
  assert.equal(await board.locator("[data-summary-card]").count(), 75);
  await shot("Sortieren-Gesamt");
  await title("Bereich 1 vergrößern", board).click();
  assert.ok((await board.locator("[data-summary-card]").count()) >= 31);
  await shot("Sortieren-Einzel");
  await board.locator("[data-summary-card]").nth(12).click();
  await btn("Fertig", popup).click();
  await title("Nächste Folie", p.locator(".live-navigation")).click();
  await all();
  const lines = paper().locator(".life-lines");
  assert.equal(await lines.locator("circle[data-row]").count(), 67);
  assert.equal(
    await lines.locator('[data-series="0"] circle[data-row="16"]').count(),
    0,
  );
  assert.equal(
    (
      await lines.locator('[data-series="0"] path').first().getAttribute("d")
    ).split("M").length,
    2,
  );
  await shot("Linien-Gesamt");
  await lines.locator(".life-plot").click();
  assert.equal(await lines.locator("circle[data-row]").count(), 19);
  await shot("Linien-Detail");
  console.log(
    "PASS Übersichten, 50 Beiträge, 75 Karten, 12 Kategorien, zwei Linien, 34 Ereignisse und eine fehlende Bewertung",
  );
}

async function methodButton(text) {
  const group = p.locator(".method-koffer");
  if (!(await group.isVisible()))
    await title("Seitenleiste einblenden").click();
  if ((await group.getAttribute("open")) === null)
    await group.locator("summary").click();
  await btn(text, group).click();
}
async function remember() {
  await paper().locator(".object-quick").first().click();
  const ring=p.locator(".action-ring");
  await ring.waitFor();
  assert.ok((await ring.locator("button").count())<=7);
  await title("Zwischenstand festhalten",ring).click();
  await p.locator(".result-toast").waitFor();
}
async function savePdf(name, button, edition) {
  const dest = join(dir, name + ".pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, dest);
  await button.click();
  const d = p.getByRole("dialog", { name: "Als PDF exportieren" });
  if (edition)
    assert.equal(await d.getByLabel("Fassung").inputValue(), edition);
  await btn("Exportieren", d).click();
  let bytes;
  for (let i = 0; i < 150 && !bytes?.length; i++) {
    bytes = await readFile(dest).catch(() => null);
    if (!bytes) await wait(100);
  }
  assert.ok(bytes?.length);
  return execFileSync(process.env.PDFTOTEXT || "pdftotext", [dest, "-"], {
    encoding: "utf8",
  }).replace(/\s+/gu, "");
}
async function states() {
  await methodButton("Zwischenstand festhalten");
  const saved = await read();
  assert.equal(saved.slides[0].states[0].items[0].workshop.cards.length, 1);
  if (!cast) {
    await app.close();
    await start();
  }
  await live();
  const cards = paper().locator(".work-card");
  assert.equal(await cards.count(), 1);
  const tilt = () =>
    paper()
      .locator("[data-beam]")
      .evaluate((x) => +x.getAttribute("y2") - Number(x.getAttribute("y1")));
  assert.ok((await tilt()) < 0);
  await shot("Verdeckt");
  await title("Karte 1 aufdecken").click();
  assert.ok((await tilt()) > 0);
  assert.equal(await cards.count(), 2);
  await shot("Aufgedeckt");
  await p.keyboard.press("Meta+z");
  await title("Karte 1 aufdecken").waitFor();
  assert.equal(await cards.count(), 1);
  assert.ok((await tilt()) < 0);
  await p.keyboard.press("Meta+Shift+z");
  await cards.nth(1).waitFor();
  await remember();
  await p.locator(".result-toast").click();
  const modal = p.locator(".result-modal");
  await modal.waitFor();
  await modal.getByLabel("Linker Stand").selectOption({ index: 0 });
  await modal.getByLabel("Rechter Stand").selectOption({ index: 1 });
  assert.equal(await modal.locator(".work-card").count(), 3);
  await title("Umbenennen", modal).first().click();
  const ask = p.getByRole("dialog", { name: "Zwischenstand benennen" });
  await ask.locator("input").fill("Vor der Diskussion");
  await btn("Übernehmen", ask).click();
  await shot("Vergleich");
  const text = await savePdf("Ergebnisse", btn("Beide als PDF", modal));
  assert.ok(text.includes("ZusätzlicheWege"));
  assert.equal(text.split("SichererSchulweg").length, 3);
  await title("Als eigene Folie übernehmen", modal).first().click();
  await modal.waitFor({ state: "hidden" });
  assert.equal(await cards.count(), 1);
  await shot("Eigene-Folie");
  await p.keyboard.press("Meta+z");
  await cards.nth(1).waitFor();
  console.log(
    "PASS Aufdecken, Wippenwechsel, Undo/Redo, zwei Stände, Umbenennen, Übernehmen und Vergleichs-PDF",
  );
}
async function personal() {
  let templates = p.getByRole("dialog", { name: "Eigene Methoden" });
  for (const [name, mode] of [
    ["Schulweg ohne Ergebnisse", "style"],
    ["Diskussion vorbereitet", "full"],
  ]) {
    await methodButton("Als Vorlage speichern");
    const d = p.getByRole("dialog", { name: "Methodenvorlage speichern" });
    await d.locator("input").fill(name);
    await d.locator("select").selectOption(mode);
    await btn("Speichern", d).click();
    await templates.waitFor();
    await title("Schließen", templates).click();
  }
  await read();
  if (!cast) {
    await app.close();
    await start();
  }
  const popup = p.locator(".method-popup");
  templates = p.getByRole("dialog", { name: "Eigene Methoden" });
  await methodButton("Eigene Methoden");
  await title("Bevorzugte Vorlage", templates).first().click();
  await shot("Vorlagen");
  const row = templates
    .locator(".template-entry")
    .filter({ hasText: "Schulweg ohne" });
  await row.locator("summary").click();
  await btn("Duplizieren", row).click();
  await templates.locator(".template-entry").nth(2).waitFor();
  await btn("Neue Folie", row.first()).click();
  await templates.waitFor({ state: "hidden" });
  const cards = paper().locator(".work-card");
  assert.equal(await cards.count(), 0);
  await btn("Argument", paper()).click();
  await popup.getByLabel("Kartentext").fill("Eigene Klasse");
  await btn("Fertig", popup).click();
  assert.equal((await read()).slides[0].items[0].workshop.cards.length, 2);
  await live();
  await title("Werkzeuge einblenden", p.locator(".live-navigation")).click();
  await methodButton("Eigene Methoden");
  await btn(
    "Neue Folie",
    templates
      .locator(".template-entry")
      .filter({ hasText: "Diskussion vorbereitet" }),
  ).click();
  await cards.nth(1).waitFor();
  await shot("Vorlage-Live");
  console.log(
    "PASS Eigene Methoden, zwei Varianten, Favorit, Kopie, unabhängige Instanzen, Live",
  );
}
async function eyes() {
  const cards = paper().locator(".work-card");
  await cards.nth(1).click();
  await title("Karte zu Beginn verdecken").click();
  await btn("Fertig", p.locator(".method-popup")).click();
  await live();
  assert.equal(await cards.count(), 1);
  const next = () =>
    title("Nächste Folie", p.locator(".live-navigation")).click();
  await next();
  assert.equal(await cards.count(), 0);
  assert.ok(!(await paper().innerText()).includes("Lehrkräfte"));
  await title("Kategorie 1 aufdecken").click();
  await cards.first().waitFor();
  await shot("Kategorie");
  await next();
  assert.ok(!(await paper().innerText()).includes("Geheim"));
  await title("Lebenslinie 1 aufdecken").click();
  assert.ok((await paper().innerText()).includes("Geheim"));
  await shot("Linie-aufgedeckt");
  const nav = p.locator(".live-navigation");
  if (!(await title("Dateiausgabe", nav).isVisible()))
    await title("Werkzeuge einblenden", nav).click();
  await title("Dateiausgabe", nav).click();
  const text = await savePdf("Schueler", btn("PDF exportieren"), "student");
  assert.ok(text.includes("SichererSchulweg"));
  assert.doesNotMatch(text, /Geheim|Zusätzliche|verraten|Lehrkräfte/);
  console.log(
    "PASS Karten, Kategorie, Lebenslinie und Schüler-PDF ohne Lösungen",
  );
}
async function patterns() {
  const isVenn = mode === "Venn";
  await insert("sort");
  const board = paper().locator(".card-board"),
    cards = board.locator(".work-card");
  await title("Sortierboard einrichten", board).click();
  const popup = p.locator(".method-popup");
  await popup
    .getByLabel("Sortiervorlage")
    .selectOption(isVenn ? "Venn-Diagramm" : "SWOT-Analyse");
  if (isVenn) {
    for (const [i, t] of ["Stadt", "Gemeinsam", "Land"].entries())
      await popup.getByLabel("Legendentext " + (i + 1)).fill(t);
    await popup.getByLabel("Transparenz").fill("76");
  } else {
    await popup.getByLabel("Englische Begriffe").check();
  }
  await btn("Fertig", popup).click();
  if (isVenn) {
    assert.equal(await board.locator("[data-set]").count(), 2);
    assert.equal(
      await board.locator("[data-set]").first().getAttribute("fill-opacity"),
      "0.24",
    );
  } else {
    assert.equal(await board.locator(".swot-label input").count(), 4);
    assert.match(await board.innerText(), /Opportunities/);
    await board.getByLabel("Obere Zeile").fill("Intern");
  }
  const texts = isVenn
    ? ["Dichtes Busnetz", "Orte der Begegnung", "Lange Wege"]
    : [
        "Engagiertes Team",
        "Begrenzte Zeit",
        "Förderprogramm",
        "Steigende Kosten",
      ];
  async function assign(i, z, touch) {
    const zone = board.locator(".sort-zone").nth(z + 1),
      r = await zone.boundingBox();
    const target = cards.filter({ hasText: texts[i] });
    await target.waitFor();
    if (!touch) await target.hover();
    await p.evaluate(() => {
      if (!window.trace)
        for (const ev of [
          "pointerdown",
          "pointermove",
          "lostpointercapture",
          "gotpointercapture",
          "pointerup",
          "pointercancel",
          "blur",
        ])
          window.addEventListener(
            ev,
            (e) => {
              if (e.type !== "pointermove" || e.buttons)
                window.trace.push([
                  e.type,
                  e.target.className,
                  e.pointerId,
                  Math.round(e.clientX),
                  Math.round(e.clientY),
                  e.buttons,
                ]);
            },
            true,
          );
      window.trace = [];
    });
    await drag(target, r.x + r.width * 0.5, r.y + r.height * 0.54, touch);
    const box = await cards.filter({ hasText: texts[i] }).boundingBox();

    if (!(box.x >= r.x - 1 && box.x + box.width <= r.x + r.width + 1))
      console.log(JSON.stringify(await p.evaluate(() => window.trace)));
    assert.ok(
      box.x >= r.x - 1 &&
        box.y >= r.y - 1 &&
        box.x + box.width <= r.x + r.width + 1 &&
        box.y + box.height <= r.y + r.height + 1,
    );
  }
  for (const [i, t] of texts.entries()) {
    await add(t);
    await assign(i, i, i === 1);
  }
  await checkCardText(board);
  await shot(mode + "-Editor");
  const saved = await read();
  assert.equal(saved.version, 4);
  const original = saved.slides[0].items[0].workshop;
  assert.ok(
    original.cards.every((c, i) => c.category === original.categories[i].id),
  );
  await live();
  await assign(0, 1, true);
  await assign(0, 0, false);
  if (isVenn) {
    const box = await cards.nth(1).boundingBox();
    for (const shape of await board.locator("[data-set]").all()) {
      const r = await shape.boundingBox();
      assert.ok(box.x > r.x && box.x + box.width < r.x + r.width);
    }
  }
  await shot(mode + "-Live");
  console.log(
    "PASS",
    mode,
    "alle Zielbereiche, Editor, direktes Neuzuordnen im Live-Modus, Maus und Touch",
  );
}
async function position() {
  await insert("position");
  const board = paper().locator(".card-board");
  await board.getByLabel("Leitfrage").fill("Wie sicher bist du dir?");
  await board.getByLabel("Linke Seite").fill("Unsicher");
  await board.getByLabel("Rechte Seite").fill("Sehr sicher");
  await board.getByLabel("Mitte (optional)").fill("Unentschieden");
  const bar = board.locator(".position-tap"),
    dots = board.locator("[data-dot]");
  const r = await bar.boundingBox();
  for (const x of [0.1, 0.24, 0.55, 0.55, 0.55, 0.55, 0.7, 0.87])
    await p.mouse.click(r.x + r.width * x, r.y + r.height * 0.54);
  assert.equal(await dots.count(), 8);
  await add("Team Grün");
  const card = board.locator(".work-card").last();
  await drag(card, r.x + r.width * 0.82, r.y, true);
  assert.equal(
    await board
      .locator("[data-beam]")
      .evaluate((e) => e.getAttribute("y1") === e.getAttribute("y2")),
    true,
  );
  await shot("Position-Editor");
  assert.equal((await read()).version, 4);
  await live();
  const dest = await bar.boundingBox();
  await drag(dots.first(), dest.x + dest.width * 0.6, dest.y, true);
  await shot("Position-Live");
  await title("Gesamtübersicht", board).click();
  assert.equal(await board.locator("[data-map-point]").count(), 9);
  await btn("Detailansicht").click();
  console.log(
    "PASS Positionslinie: acht Punkte, vier gleiche Positionen, Namenskarte, stufenloses Verschieben ohne Neigung",
  );
}
async function loadResults() {
  const group = p.locator(".method-koffer");
  await group.locator("summary").click();
  const button = btn("Zwischenstand festhalten", group);
  const times = [],
    samples = [];
  const metrics = async (n) => {
    const m = await app.evaluate(({ app }) =>
      app
        .getAppMetrics()
        .map((m) => [m.type, m.memory.workingSetSize, m.cpu.percentCPUUsage]),
    );
    samples.push({
      n,
      ms: Math.round(performance.now() - startTime),
      MiB: Math.round(m.reduce((s, v) => s + v[1], 0) / 1024),
      cpu: Math.round(m.reduce((s, v) => s + v[2], 0) * 10) / 10,
    });
  };
  const startTime = performance.now();
  await metrics(0);
  for (let i = 1; i <= 30; i++) {
    const t = performance.now();
    await button.click();
    await p
      .locator(".result-toast")
      .filter({ hasText: "Zwischenstand " + i + " gesichert" })
      .waitFor();
    times.push(Math.round(performance.now() - t));
    if (i % 5 === 0) await metrics(i);
  }
  const t = performance.now();
  const doc = await read();
  const saveMs = Math.round(performance.now() - t);
  const list = doc.slides[0].states;
  assert.equal(list.length, 30);
  assert.equal(new Set(list.map((s) => s.id)).size, 30);
  for (const state of list)
    assert.equal(state.items[0].workshop.cards.length, 50);
  await btn("Stände vergleichen", group).click();
  const dialog = p.locator(".result-modal");
  await dialog.waitFor();
  for (const index of [0, 5, 20, 29, 1, 7, 18, 4, 0]) {
    await dialog.getByLabel("Linker Stand").selectOption({ index });
    assert.equal(await dialog.locator(".card-board").count(), 2);
  }
  await shot("Vergleich-Last");
  await metrics("Vergleich");
  await title("Schließen", dialog).click();
  await app.close();
  await start();
  const reloaded = await read();
  assert.deepEqual(reloaded.slides[0].states, list);
  console.log(
    JSON.stringify({
      times,
      samples,
      saveMs,
      bytes: Buffer.byteLength(JSON.stringify(doc)),
    }),
  );
  console.log(
    "PASS 30 Stände mit je 50 Karten, 9 Vergleiche, Prüfspeicherung und erneutes Öffnen",
  );
}
async function pdf() {
  const dest = join(dir, mode + ".pdf");
  const nav = p.locator(".live-navigation");
  if (!(await title("Dateiausgabe", nav).isVisible()))
    await title("Werkzeuge einblenden", nav).click();
  await title("Dateiausgabe", nav).click();
  await btn("PDF exportieren").click();
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, dest);
  await btn(
    "Exportieren",
    p.getByRole("dialog", { name: "Als PDF exportieren" }),
  ).click();
  let bytes;
  for (let i = 0; i < 150 && !bytes?.length; i++) {
    bytes = await readFile(dest).catch(() => null);
    if (!bytes) await wait(100);
  }
  assert.ok(bytes?.length);
  const text = execFileSync(process.env.PDFTOTEXT || "pdftotext", [dest, "-"], {
    encoding: "utf8",
  }).replace(/\s+/gu, "");
  const expected = {
    SWOT: [
      "Intern",
      "Extern",
      "Förderlich",
      "Hinderlich",
      "Strengths",
      "Threats",
      "EngagiertesTeam",
      "Förderprogramm",
    ],
    Venn: ["DichtesBusnetz", "Gemeinsam", "Land", "Stadt", "LangeWege"],
    Position: ["Unentschieden", "TeamGrün", "Sehrsicher"],
    Wippe: ["Lieferwege", "Schulstraße"],
    Stapel: Array.from({ length: 50 }, (_, i) => "Argument" + (i + 1)),
    Lebendig: ["Gelände", "Temperatur", "PDF-Profil"],
    Sortieren: ["GemeinsamesErgebnis", "Radweg", "Autoverkehr"],
    Wirkung: ["Ursache", "Legende"],
    Matrix: ["kurzerWeg", "Kriterium"],
    Linien: ["PerspektiveA", "PerspektiveB", "Umbruch"],
  };
  if (mode === "Stapel")
    assert.equal(
      new Set([...text.matchAll(/Argument(\d+)/g)].map((m) => Number(m[1])))
        .size,
      50,
    );
  for (const label of expected[mode])
    assert.ok(text.includes(label), label + " fehlt in PDF");
  assert.ok(
    !text.includes("Farblegendebearbeiten") &&
      !text.includes("LinienundAchsen"),
  );
  console.log(
    "PDF",
    mode,
    bytes.length,
    "Bytes,",
    expected[mode].length,
    "Textprüfungen",
  );
}
try {
  await start();
  if (process.env.FOLIO_DEMO) {
    await p.screencast.start({
      path: join(dir, mode + ".webm"),
      size: { width: 1100, height: 710 },
    });
    cast = true;
  }
  await {
    Stände: states,
    Vorlagen: personal,
    Augen: eyes,
    SWOT: patterns,
    Venn: patterns,
    Position: position,
    Verlauf: loadResults,
    Überblick: overview,
    Lebendig: living,
    Linien: lines,
    Sortieren: sorting,
    Matrix: matrix,
    Wirkung: relations,
    Wippe: balance,
    Stapel: balance,
  }[mode]();
  if (process.env.FOLIO_METHOD_PDF) await pdf();
  assert.deepEqual(errors, []);
  console.log("PASS", mode);
} catch (e) {
  console.error(errors);
  if (p) await shot(mode + "-Fehler").catch(() => {});
  throw e;
} finally {
  if (cast) await p.screencast.stop().catch(() => {});
  await app?.close();
  await rm(tmp, { recursive: true, force: true });
}
