import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { record } from "./record.mjs";
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    "4141",
    "--strictPort",
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
let b;
try {
  await once(server.stdout, "data");
  await mkdir("evidence", { recursive: true });
  b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }),
    p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  const btn = (name) => p.getByRole("button", { name, exact: true }),
    click = (name) => btn(name).click();
  const paper = p.locator(".paper"),
    strip = p.locator(".filmstrip"),
    side = p.locator(".inspector");
  const size = async () => {
    await p.waitForTimeout(100);
    return await paper.boundingBox();
  };
  const order = () =>
    paper
      .locator(".element")
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.item));
  const hit = async (id, button = "left") =>
    paper
      .locator('[data-item="' + id + '"]')
      .click({ position: { x: 4, y: 4 }, button });
  await p.goto("http://127.0.0.1:4141");
  await paper.waitFor();
  await p.evaluate(() => document.fonts.ready);
  const original = await size();
  assert.equal(Math.round((await strip.boundingBox()).height), 76);
  assert.equal(Math.round((await side.boundingBox()).width), 218);
  assert.equal(await side.getByText("Ebenen", { exact: true }).count(), 0);
  await click("Eigenschaften ausblenden");
  assert.ok((await size()).width > original.width);
  await click("Foliennavigation ausblenden");
  assert.ok((await size()).width > original.width);
  await click("Seitenleiste einblenden");
  await click("Foliennavigation einblenden");
  assert.ok(Math.abs((await size()).width - original.width) < 1);
  await p.locator(".thumb").nth(1).dragTo(p.locator(".thumb").nth(3));
  assert.equal(
    await p.locator(".thumb.current").getAttribute("aria-label"),
    "Folie 4",
  );
  assert.match(await paper.innerText(), /Was siehst/);
  await p.locator(".thumb.current").click({ button: "right" });
  await click("Folie duplizieren");
  assert.equal(await p.locator(".thumb").count(), 6);
  await p.locator(".thumb.current").click({ button: "right" });
  await click("Folie löschen");
  await click("Löschen");
  assert.equal(await p.locator(".thumb").count(), 5);
  console.log(
    "PASS Filmstreifen, Drag-and-drop, Kontextmenü, beide Bereiche einklappbar",
  );
  const sample = JSON.parse(
      await readFile("public/examples/Licht-und-Schatten.folio", "utf8"),
    ),
    image = sample.media.arkaden;
  const red = {
    ...sample.slides[2].items.find((i) => i.kind === "shape"),
    id: "red",
    x: 60,
    y: 70,
    w: 450,
    h: 400,
    fill: "#bd4634",
    strokeWidth: 0,
  };
  const blue = { ...red, id: "blue", x: 175, y: 140, fill: "#2e7199" };
  const timer = {
    ...sample.slides[3].items.find((i) => i.kind === "timer"),
    id: "clock",
    x: 385,
    y: 280,
    w: 245,
    h: 245,
  };
  const one = {
    id: "one",
    name: "",
    bg: "#fffaf3",
    items: [red, blue, timer],
    notes: "",
  };
  const two = {
    ...one,
    id: "two",
    items: [
      { ...red, id: "red2" },
      { ...blue, id: "blue2" },
    ],
  };
  const deck = {
    ...sample,
    name: "Ebenenprüfung",
    width: 960,
    height: 720,
    media: {},
    slides: [
      one,
      two,
      ...Array.from({ length: 24 }, (_, n) => ({
        ...one,
        id: "p" + n,
        items: [],
      })),
    ],
  };
  await click("Materialbibliothek");
  await p
    .locator('input[accept=".folio,application/json"]')
    .setInputFiles({
      name: "4zu3.folio",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(deck)),
    });
  await click("Ebenenprüfung öffnen");
  const fixed = await size();
  assert.ok(Math.abs(fixed.width / fixed.height - 4 / 3) < 0.001);
  const scroll = p.locator(".film-frames");
  await p.keyboard.press("End");
  await p.waitForFunction(
    () => document.querySelector(".film-frames").scrollLeft > 0,
  );
  assert.ok(await scroll.evaluate((el) => el.scrollLeft > 0));
  assert.ok(await btn("Nächste Folie").isDisabled());
  await p.keyboard.press("Home");
  await p.waitForFunction(
    () => document.querySelector(".film-frames").scrollLeft < 10,
  );
  assert.ok(await scroll.evaluate((el) => el.scrollLeft < 10));
  const clip = await record(
    await ctx.newCDPSession(p),
    "evidence/Editor-und-Ebenen.webm",
  );
  await p.waitForTimeout(200);
  await click("Eigenschaften ausblenden");
  await p.waitForTimeout(350);
  await click("Seitenleiste einblenden");
  await p.waitForTimeout(350);
  await hit("red", "right");
  const cm = p.getByRole("menu", { name: "Kontextmenü" });
  await cm.getByText("Eine Ebene nach vorne", { exact: true }).click();
  assert.deepEqual(await order(), ["blue", "red", "clock"]);
  await side.getByText("Anordnen", { exact: true }).click();
  await side.getByText("Ganz nach vorne", { exact: true }).click();
  assert.deepEqual(await order(), ["blue", "clock", "red"]);
  await side.getByText("Eine Ebene nach hinten", { exact: true }).click();
  assert.deepEqual(await order(), ["blue", "red", "clock"]);
  await side.getByText("Ganz nach hinten", { exact: true }).click();
  assert.deepEqual(await order(), ["red", "blue", "clock"]);
  await side.getByText("Ganz nach vorne", { exact: true }).click();
  assert.ok(Math.abs((await size()).width - fixed.width) < 1);
  await p.screenshot({ path: "evidence/07-Kontext-Ebenen.png" });
  const ib = await side.boundingBox();
  assert.ok(ib.width <= 230);
  assert.ok(
    await side
      .locator(".inspector-scroll")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await p.setViewportSize({ width: 1280, height: 540 });
  await side.getByText("Größe und Position", { exact: true }).click();
  await side.getByText("Weitere Optionen", { exact: true }).click();
  assert.ok(
    await side
      .locator(".inspector-scroll")
      .evaluate((el) => el.scrollHeight > el.clientHeight),
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await clip();
  await p.reload();
  await paper.waitFor();
  assert.deepEqual(await order(), ["blue", "clock", "red"]);
  await click("Live präsentieren");
  assert.deepEqual(await order(), ["blue", "clock", "red"]);
  await click("Live-Präsentation beenden");
  await click("Änderungen verwerfen");
  await p.evaluate(() => {
    window.folioDesktop = {
      savePDF: () => new Promise((resolve) => (window.releasePDF = resolve)),
    };
  });
  await click("Mehr");
  await click("PDF exportieren");
  await p.getByLabel("Folien (leer für alle)").fill("1-2");
  await click("Exportieren");
  await p.waitForFunction(() => window.releasePDF);
  const path = "evidence/Ebenen-4zu3.pdf";
  await p.pdf({ path, preferCSSPageSize: true, printBackground: true });
  await p.evaluate(() => {
    window.releasePDF(true);
    delete window.releasePDF;
    delete window.folioDesktop;
  });
  const dir = await mkdtemp(join(tmpdir(), "folio-pdf-"));
  try {
    execFileSync("pdftoppm", ["-r", "96", "-png", path, join(dir, "page")]);
    const result = execFileSync("python3", [
      "-c",
      "from PIL import Image; import sys; a,b=[Image.open(p).convert('RGB') for p in sys.argv[1:]]; assert a.size==b.size==(960,720); assert a.getpixel((215,210))==(189,70,52); assert b.getpixel((215,210))==(46,113,153); print('Rot und Blau in erwarteter Stapelreihenfolge')",
      join(dir, "page-1.png"),
      join(dir, "page-2.png"),
    ]);
    console.log(String(result).trim());
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  await p.locator(".thumb").last().click();
  await p
    .locator('input[aria-label="Hintergrundbild wählen"]')
    .setInputFiles({
      name: "Hintergrund.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from(image.split(",")[1], "base64"),
    });
  await paper.locator(".slide-backdrop").waitFor();
  await p.getByRole("button", { name: "Farbe Salbei", exact: true }).click();
  assert.equal(await paper.locator(".slide-backdrop").count(), 0);
  assert.equal(
    await paper.locator(".slide-surface").evaluate((e) => e.style.background),
    "rgb(89, 125, 100)",
  );
  await click("Materialbibliothek");
  await click("Licht und Schatten öffnen");
  await p.emulateMedia({ colorScheme: "dark" });
  await p.screenshot({ path: "evidence/08-Dunkel.png" });
  console.log(
    "PASS Importformat 4:3, Hintergrundbild und Palette, stabile Fläche, vertikales Scrollen, alle vier Ebenenbefehle, Wiederöffnen, Live und PDF-Pixelprüfung",
  );
} finally {
  await b?.close();
  server.kill();
}
