import {clickInsertTool} from "./insert-tool.mjs";
import { _electron } from "playwright-core";
import { recordWindow } from "./record-window.mjs";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
const [bundle] = process.argv.slice(2),
  out = resolve("evidence/runde096/Material"),
  profile = await mkdtemp(join(tmpdir(), "folio-material096-")),
  root = join(profile, "Material");
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const d = blank("Zellen untersuchen");
d.slides.push(slide("Zweite Folie"));
const s = d.slides[0];
s.items.push(
  item("shape", {
    id: "blatt",
    x: 196,
    y: 100,
    w: 80,
    h: 110,
    shape: "rect",
    locked: true,
  }),
  item("shape", { id: "kurz", x: 75, y: 106, w: 40, h: 89, shape: "rect" }),
  item("text", {
    id: "liste",
    x: 350,
    y: 180,
    w: 360,
    h: 70,
    html: "Arbeitsmittel",
    size: 30,
  }),
  item("shape", { id: "g1", group: "gruppe", x: 322, y: 400, w: 82, h: 69 }),
  item("text", {
    id: "g2",
    group: "gruppe",
    x: 426,
    y: 400,
    w: 146,
    h: 72,
    html: "Material",
    size: 27,
  }),
);
await writeFile(join(root, "Altbestand.folio"), JSON.stringify(d));
let app, p, stop;
const launch = async () => {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await p.locator(".paper [data-item=blatt]").waitFor();
};
const obj = (id) => p.locator('.paper [data-item="' + id + '"]'),
  shelf = () => p.getByTitle("Zugefügte Bilder", { exact: true }),
  grid = () => p.locator(".picture-grid"),
  menu = () => p.getByRole("menu", { name: "Kontextmenü" }),
  shot = async (name) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: join(out, name + ".png") });
  };
const data = async () =>
  await p.evaluate(async () => {
    await window.folioFlushForClose();
    const w = (await window.folioDesktop.open()).workspace;
    return w.entries.find((i) => i.doc.id === w.active).doc;
  });
const col = () => p.evaluate(() => window.folioDesktop.collection("list"));
const model = async (id) =>
  (await data()).slides[0].items.find((i) => i.id === id);
const near = (x, y, n = 2) => assert.ok(Math.abs(x - y) <= n, `${x} ≠ ${y}`);
async function drag(el, dx, dy, alt = false, check) {
  const b = await el.boundingBox(),
    scale = await p
      .locator(".paper .slide-surface")
      .evaluate((e) => e.getBoundingClientRect().width / e.offsetWidth),
    x = b.x + b.width * 0.5,
    y = b.y + b.height * 0.5;
  await p.mouse.move(x, y);
  if (alt) await p.keyboard.down("Alt");
  await p.mouse.down();
  await p.mouse.move(x + dx * scale, y + dy * scale, { steps: 8 });
  if (check) await check();
  await p.mouse.up();
  if (alt) await p.keyboard.up("Alt");
}
const grip = (i) => p.locator('.paper [data-grip="' + i + '"]');
const svg = (name, color) => ({
  name,
  mimeType: "image/svg+xml",
  buffer: Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100"><path d="M0 50 L90 0 L180 50 L90 100Z" fill="' +
      color +
      '"/></svg>',
  ),
});
try {
  await launch();
  stop = await recordWindow(app, join(out, "Vorbereitung.webm"));
  await obj("kurz").click();
  await drag(obj("kurz"), 20, 0, false, async () => {
    await p.locator(".paper .space-guide.x").first().waitFor();
    await shot("Gleiche-Zwischenraeume");
  });
  near((await model("kurz")).x, 96);
  await drag(obj("kurz"), -59, 0);
  near((await model("kurz")).x, 36);
  await p.keyboard.press("Meta+z");
  near((await model("kurz")).x, 96);
  await obj("g2").click();
  const x1 = (await model("g1")).x,
    x2 = (await model("g2")).x;
  await drag(obj("g1"), 36 - x1 + 2, 0);
  near((await model("g1")).x, 36);
  near((await model("g2")).x - (await model("g1")).x, x2 - x1);
  await p.keyboard.press("Meta+z");
  console.log(
    "Mauszug an Innenrand, gleiche Zwischenräume mit Werten, gemischte Gruppe und Undo.",
  );
  await obj("blatt").click({ button: "right" });
  await menu().getByRole("button", { name: "Entsperren" }).waitFor();
  await p.keyboard.press("Escape");
  await obj("kurz").click({ modifiers: ["Control"] });
  await menu().waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".thumb").nth(1).click({ button: "right" });
  await menu().getByRole("button", { name: "Folie kopieren" }).waitFor();
  assert.equal(
    await p.locator(".thumb.current").getAttribute("data-slide"),
    "0",
  );
  await p.keyboard.press("Escape");
  await obj("kurz").click();
  const fill = p.getByLabel("Füllfarbe", { exact: true });
  await fill.fill("#588fb1");
  await fill.fill("#ab4235");
  await fill.fill("#588fb1");
  await p.waitForFunction(
    async () =>
      JSON.stringify((await window.folioDesktop.collection("list")).colors) ===
      JSON.stringify(["#588fb1", "#ab4235"]),
  );
  assert.equal(await p.getByLabel("Zielfolie").count(), 0);
  assert.equal(await p.getByLabel("Deckkraft", { exact: true }).count(), 0);
  await p.locator(".paper").click({ position: { x: 4, y: 5 } });
  await clickInsertTool(shelf());
  await p
    .locator(".picture-shelf input[type=file]")
    .setInputFiles([
      svg("Blatt.svg", "#9fc8b2"),
      svg("Boden.svg", "#ce8f55"),
      svg("Blatt-Kopie.svg", "#9fc8b2"),
    ]);
  await p.waitForFunction(
    () => document.querySelectorAll(".picture-grid button").length === 2,
  );
  await grid().getByRole("button", { name: "Boden.svg" }).click();
  await p.locator(".paper [data-kind=image] img").waitFor();
  const image = (await data()).slides[0].items.find((i) => i.kind === "image");
  await obj(image.id).click();
  await drag(grip("e"), -45, 0, true);
  let crop = await model(image.id);
  near(crop.w, 135);
  near(crop.cropRect.w, 0.75, 0.015);
  near(crop.x, image.x);
  await shot("Bild-Seitenzuschnitt");
  await drag(grip("e"), 45, 0, true);
  near((await model(image.id)).w, 180);
  await p.keyboard.press("Meta+z");
  await obj(image.id).click();
  await drag(grip("se"), 27, 15, true);
  let scaled = await model(image.id);
  near(scaled.w / scaled.h, crop.w / crop.h, 0.01);
  assert.deepEqual(scaled.cropRect, crop.cropRect);
  await p.keyboard.press("Meta+z");
  console.log(
    "Originalgröße und Zuschnitt in Quelle und Rahmen, Freilegen, proportionale Ecke, Undo.",
  );
  await p.locator(".paper").click({ position: { x: 5, y: 5 } });
  await clickInsertTool(shelf());
  assert.equal(
    await grid().locator("button").first().getAttribute("title"),
    "Boden.svg",
  );
  await grid().getByTitle("Blatt.svg").click({ button: "right" });
  await p.getByRole("button", { name: "Umbenennen", exact: true }).click();
  await p.getByLabel("Bildname").fill("Blattsymbol");
  await p.getByRole("button", { name: "Speichern", exact: true }).click();
  await grid().getByTitle("Blattsymbol").waitFor();
  await shot("Persoenliche-Bilder");
  await grid()
    .getByTitle("Blattsymbol")
    .dragTo(p.locator(".paper"), { targetPosition: { x: 180, y: 90 } });
  await p.locator(".paper [data-kind=image]").nth(1).waitFor();
  assert.equal(
    (await data()).slides[0].items.filter((i) => i.kind === "image").length,
    2,
  );
  await obj("liste").dblclick();
  const edit = p.getByRole("textbox", { name: "Text auf der Folie" });
  await edit.press("Meta+a");
  await edit.press("Backspace");
  await p.keyboard.type("-3");
  assert.equal(await edit.locator("ul").count(), 0);
  await edit.press("Enter");
  await p.keyboard.type("- ");
  await edit.locator("li").waitFor();
  await p.keyboard.insertText(
    "Wiederverwendbare Materialien auch bei langem Text mit Umbruch",
  );
  await edit.press("Enter");
  await p.keyboard.insertText("Licht");
  await edit.press("Escape");
  assert.match((await model("liste")).html, /<ul>/);
  const size = (await model("liste")).size;
  await obj("liste").click();
  await drag(grip("s"), 0, -90, true);
  let text = await model("liste");
  assert.equal(text.size, size);
  const dimensions = await obj("liste")
    .locator(".text-body")
    .evaluate((el) => ({ innen: el.clientHeight, text: el.scrollHeight }));
  console.log("Vollständiger Text am Grenzmaß", dimensions);
  assert.ok(dimensions.text <= dimensions.innen + 1);
  assert.equal(await obj("liste").locator(".label-overflow").count(), 0);
  await stop();
  stop = null;
  await data();
  await app.close();
  app = null;
  await launch();
  const stored = await col();
  assert.deepEqual(stored.colors, ["#588fb1", "#ab4235"]);
  assert.equal(stored.images[0].name, "Blattsymbol");
  await clickInsertTool(shelf());
  await grid().getByTitle("Boden.svg").click({ button: "right" });
  await p.getByText("Aus Sammlung entfernen", { exact: true }).click();
  await p.waitForFunction(
    () => document.querySelectorAll(".picture-grid button").length === 1,
  );
  await p.keyboard.press("Escape");
  assert.equal(
    (await data()).slides[0].items.filter((i) => i.kind === "image").length,
    2,
  );
  await obj("kurz").click();
  await p.getByLabel("Füllfarbe", { exact: true }).click({ button: "right" });
  await p
    .getByRole("button", { name: "#588fb1", exact: true })
    .click({ button: "right" });
  await p.waitForFunction(
    async () =>
      !(await window.folioDesktop.collection("list")).colors.includes(
        "#588fb1",
      ),
  );
  assert.equal((await model("kurz")).fill, "#588fb1");
  console.log(
    "Neustart mit Farbverlauf, deduplizierter Bildsammlung, Nutzungsreihenfolge, Drag-and-drop, Umbenennen und Entfernen. Eingefügte Bilder und Farben des Dokuments unverändert.",
  );
} finally {
  try {
    if (stop)
      await stop().catch((e) =>
        console.log("Abgebrochene Aufnahme", e.message),
      );
  } finally {
    if (app) await app.close();
    await rm(profile, { recursive: true, force: true });
  }
}
