import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { record } from "./record.mjs";
import assert from "node:assert/strict";
const profile = await mkdtemp(join(tmpdir(), "folio-vorbereitung-")),
  docs = join(profile, "Material");
await mkdir(docs);
await writeFile(join(profile, "material.json"), JSON.stringify({ root: docs }));
const box = (id, x, color, html) => ({
  id,
  kind: "text",
  x,
  y: 180,
  w: 360,
  h: 120,
  rotation: 0,
  locked: false,
  hidden: false,
  opacity: 1,
  html,
  color,
  fill: "transparent",
  size: 48,
  font: "DM Sans",
  weight: 500,
  leading: 1.15,
});
for (const [id, name, count] of [
  ["quelle", "Farben untersuchen", 4],
  ["ziel", "Unterrichtsfassung", 1],
]) {
  const slides = Array.from({ length: count }, (_, i) => ({
    id: id + "-" + i,
    bg: "#fcfaf2",
    name: "",
    notes: "Notiz " + i,
    items:
      i === 0 && id === "quelle"
        ? [
            box("eins", 100, "#365542", "Blattgrün"),
            box("zwei", 710, "#181818", "Moos"),
          ]
        : [
            {
              ...box(
                id + "-titel-" + i,
                92,
                "#365542",
                [
                  "Farben sammeln",
                  "Licht vergleichen",
                  "Grüntöne ordnen",
                  "Funde besprechen",
                ][i],
              ),
              w: 970,
              size: 66,
            },
            {
              ...box(
                id + "-frage-" + i,
                96,
                "#383d38",
                [
                  "Welche Farben findest du?",
                  "Was verändert sich im Schatten?",
                  "Sortiere von hell nach dunkel.",
                  "Vergleiche deine Ergebnisse.",
                ][i],
              ),
              y: 315,
              w: 980,
              size: 35,
            },
          ],
  }));
  await writeFile(
    join(docs, id + ".folio"),
    JSON.stringify({
      version: 2,
      id,
      name,
      width: 1280,
      height: 720,
      media: {},
      slides,
    }),
  );
}
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + profile,
    ...(process.env.FOLIO_CONTAINER_TEST === "1" ? ["--no-sandbox"] : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: docs },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const button = (name) => p.getByRole("button", { name, exact: true });
  const thumb = (n) => p.locator(".thumb").nth(n);
  async function open(name) {
    await button("Materialbibliothek").click();
    await p
      .locator(".lib-name")
      .getByRole("button", { name, exact: true })
      .click();
    await p.locator(".library-list").waitFor({ state: "detached" });
  }
  await p.locator(".paper").waitFor();
  await open("Farben untersuchen");
  const paper = p.locator(".paper"),
    obj = (id) => paper.locator('[data-item="' + id + '"]');
  const stop = await record(
    await p.context().newCDPSession(p),
    "evidence/Vorbereitung.webm",
  );
  await obj("eins").click({ button: "right" });
  await button("Format aufnehmen").click();
  await obj("zwei").click({ button: "right" });
  await button("Format anwenden").click();
  assert.equal(await obj("zwei").innerText(), "Moos");
  assert.equal(
    await obj("zwei")
      .locator(".element-body > :first-child")
      .evaluate((el) => getComputedStyle(el).color),
    "rgb(54, 85, 66)",
  );
  const image = await paper.screenshot();
  await app.evaluate(
    ({ clipboard, nativeImage }, s) =>
      clipboard.writeImage(
        nativeImage.createFromBuffer(Buffer.from(s, "base64")),
      ),
    image.toString("base64"),
  );
  const cmd = process.platform === "darwin" ? "Meta" : "Control";
  await p.keyboard.press(cmd + "+v");
  const pic = paper.locator("[data-kind=image]");
  await pic.waitFor();
  assert.equal(
    await pic.locator("img").evaluate((el) => el.naturalWidth > 100),
    true,
  );
  await pic.click();
  await p.keyboard.press(cmd + "+c");
  await p.keyboard.press(cmd + "+v");
  await p.waitForFunction(
    () => document.querySelectorAll(".paper [data-kind=image]").length === 2,
  );
  await p.keyboard.press(cmd + "+z");
  await thumb(0).click();
  await thumb(2).click({ modifiers: [cmd] });
  assert.equal(await p.locator(".thumb[aria-pressed=true]").count(), 2);
  await p.screenshot({ path: "evidence/Vorbereitung-Mehrfachauswahl.png" });
  await p.keyboard.press(cmd + "+c");
  await open("Unterrichtsfassung");
  await thumb(0).click();
  await p.keyboard.press(cmd + "+v");
  await p.waitForFunction(
    () => document.querySelectorAll(".thumb").length === 3,
  );
  assert.equal(await paper.locator("[data-kind=image]").count(), 1);
  assert.equal(await p.locator(".thumb[aria-pressed=true]").count(), 2);
  async function menu(n, action) {
    await thumb(n).click({ button: "right" });
    await button(action).click();
  }
  await menu(1, "Nach links");
  assert.equal(await p.locator(".thumb[aria-pressed=true]").count(), 2);
  await menu(0, "Folien duplizieren");
  assert.equal(await p.locator(".thumb").count(), 5);
  await thumb(1).click();
  await thumb(3).click({ modifiers: ["Shift"] });
  assert.equal(await p.locator(".thumb[aria-pressed=true]").count(), 3);
  await thumb(1).click({ button: "right" });
  await p.getByText("Auswahl exportieren", { exact: true }).click();
  const output = join(profile, "Auswahl.folio");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, output);
  await button("Als Folio-Projekt").click();
  let exported;
  for (let i = 0; i < 60 && !exported; i++) {
    try {
      exported = JSON.parse(await readFile(output, "utf8"));
    } catch {
      await p.waitForTimeout(100);
    }
  }
  assert.equal(exported.slides.length, 3);
  assert.ok(Object.keys(exported.media).length);
  await menu(1, "Folien löschen");
  await button("Löschen").click();
  assert.equal(await p.locator(".thumb").count(), 2);
  await open("Farben untersuchen");
  assert.equal(await p.locator(".thumb").count(), 4);
  await thumb(0).click();
  assert.equal(await paper.locator("[data-kind=image]").count(), 1);
  await p.screenshot({ path: "evidence/Vorbereitung-Editor.png" });
  await stop();
  console.log(
    "PASS Format übertragen, OS-Bildzwischenablage, Objekt kopieren/einfügen, Undo, Mehrfachauswahl per Strg/Cmd und Umschalt, Folien zwischen Projekten, gemeinsam bewegen, duplizieren, portabel exportieren und löschen, Quelldokument erhalten.",
  );
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
