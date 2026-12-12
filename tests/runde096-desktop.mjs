import { _electron } from "playwright-core";
import { recordWindow } from "./record-window.mjs";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { blank, item, slide } from "../src/model.ts";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  old = phase === "vorher",
  out = resolve("evidence/runde096", phase);
const profile = await mkdtemp(join(tmpdir(), "folio-unterricht-096-")),
  root = join(profile, "Material");
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const d = blank("Unterrichtserprobung"),
  s = d.slides[0],
  z = slide("Rückblick");
d.slides.push(z);
s.items = [
  item("shape", {
    id: "antwort",
    x: 170,
    y: 100,
    w: 320,
    h: 128,
    shape: "round",
    cover: true,
    html: "<b>Antwort</b> 42",
    size: 30,
    fill: "#c87846",
    link: z.id,
  }),
  item("shape", {
    id: "liste",
    x: 525,
    y: 180,
    w: 340,
    h: 100,
    size: 30,
    html: "Liste",
  }),
  item("text", {
    id: "hinweis",
    x: 20,
    y: 510,
    w: 230,
    h: 140,
    cover: true,
    html: "Weiterer Hinweis",
    size: 30,
  }),
];
const raw = JSON.stringify(d),
  file = join(root, "Unterricht.folio");
await writeFile(file, raw);
const app = await _electron.launch({
  executablePath: resolve(bundle, "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + profile],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
let stop;
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const obj = (id) => p.locator('.paper [data-item="' + id + '"]'),
    btn = (name) => p.getByRole("button", { name, exact: true }),
    snap = async (n) => {
      if (!old) await p.waitForTimeout(800);
      await p.screenshot({ path: join(out, n + ".png") });
    };
  await obj("antwort").waitFor();
  if (!old) stop = await recordWindow(app, join(out, "Unterricht.webm"));
  await obj("antwort").click({ button: "right" });
  await p.getByRole("menu", { name: "Kontextmenü" }).waitFor();
  await p.keyboard.press("Escape");
  await btn("Live präsentieren").click();
  await p.locator(".live-navigation").waitFor();
  if (old) {
    assert.ok(
      await obj("antwort").getByText("Antwort", { exact: true }).isVisible(),
    );
    await obj("antwort").click({ button: "right" });
    assert.equal(await p.getByRole("menu", { name: "Kontextmenü" }).count(), 0);
    await snap("Alter-Livestart");
    await obj("antwort").click();
    await obj("antwort").waitFor({ state: "hidden" });
    console.log(
      "0.9.5: Inhalt sofort sichtbar, Klick blendet aus. Rechtsklick im Editor erfolgreich, im sauberen Vortrag kein Objektmenü.",
    );
  } else {
    const eye = () => btn("Element aufdecken").first();
    await eye().waitFor();
    assert.equal(await obj("antwort").count(), 0);
    await snap("Live-verdeckt");
    const box = await eye().boundingBox();
    assert.ok(box.width >= 43 && box.height >= 43);
    await eye().click({ button: "right" });
    await p.getByRole("menu", { name: "Kontextmenü" }).waitFor();
    await p.keyboard.press("Escape");
    assert.equal(await obj("antwort").count(), 0);
    await eye().click();
    await obj("antwort").waitFor();
    assert.ok(
      await obj("antwort").getByText("Antwort", { exact: true }).isVisible(),
    );
    await snap("Live-aufgedeckt");
    await p.keyboard.press("Meta+z");
    await obj("antwort").waitFor({ state: "hidden" });
    await eye().click();
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowLeft");
    await obj("antwort").waitFor();
    await p.getByTitle("Live-Präsentation beenden").click();
    await p.locator(".studio.editor").waitFor();
    assert.equal(await btn("Änderungen verwerfen").count(),0);
    await btn("Live präsentieren").click();
    await eye().waitFor();
    assert.equal(await obj("antwort").count(), 0);
    await p.getByTitle("Live-Präsentation beenden").click();
    await p.locator(".studio.editor").waitFor();
    assert.equal(await btn("Änderungen verwerfen").count(),0);
    assert.deepEqual(
      JSON.parse(await readFile(file, "utf8")).slides[0].items[0].html,
      "<b>Antwort</b> 42",
    );
    await obj("liste").dblclick();
    const editor = p.getByRole("textbox", { name: "Formbeschriftung" });
    await editor.press("Meta+a");
    await editor.press("Backspace");
    await editor.press("-");
    await editor.press("Space");
    await editor.locator("ul li").waitFor();
    await p.keyboard.insertText(
      "Erster Eintrag mit einem längeren Text und einem automatischen Zeilenumbruch.",
    );
    await editor.press("Enter");
    await p.keyboard.insertText("Zweiter Punkt");
    await editor.press("Shift+Enter");
    await p.keyboard.insertText("Fortsetzung");
    assert.equal(await editor.locator("li").count(), 2);
    await editor.press("Enter");
    await editor.press("Enter");
    await p.keyboard.insertText("Absatz ohne Aufzählung");
    assert.equal(await editor.locator("li").count(), 2);
    assert.ok(
      await obj("liste").evaluate((el) => parseFloat(el.style.height) > 100),
    );
    assert.equal(
      await editor.evaluate((el) => getComputedStyle(el).fontSize),
      "30px",
    );
    const metrics = await editor
      .locator("li")
      .first()
      .evaluate((li) => {
        const style = getComputedStyle(li),
          block = li.parentElement.getBoundingClientRect(),
          r = li.getBoundingClientRect();
        return [
          style.textAlign,
          r.x - block.x,
          r.height,
          parseFloat(style.lineHeight),
        ];
      });
    assert.equal(metrics[0], "left");
    assert.ok(metrics[1] > 20 && metrics[2] > metrics[3] * 1.8);
    const view = await editor.evaluate((el) => ({
      innen: el.clientHeight,
      text: el.scrollHeight,
      versatz: el.scrollTop,
    }));
    console.log("Listenfläche beim Bearbeiten", view);
    assert.ok(view.text <= view.innen + 1);
    assert.ok(view.versatz<=1,"Kein Wegscrollen der ersten Listenzeile");
    await snap("Aufzaehlung");
    await editor.press("Escape");
    await snap("Liste-fertig");
    await btn("Materialbibliothek").click();
    const pdf = join(out, "Loesungen-und-Liste.pdf");
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, pdf);
    await p
      .locator("article")
      .filter({ hasText: "Unterrichtserprobung" })
      .getByTitle("Als PDF exportieren")
      .click();
  await p.getByLabel("Fassung",{exact:true}).selectOption("full");
    await btn("Exportieren").click();
    for (let i = 0; i < 100; i++) {
      if (
        await readFile(pdf).then(
          () => true,
          () => false,
        )
      )
        break;
      await p.waitForTimeout(100);
    }
    const extracted = execFileSync(
      "python3",
      [
        "-c",
        "import fitz,sys; print(fitz.open(sys.argv[1])[0].get_text())",
        pdf,
      ],
      { encoding: "utf8" },
    );
    assert.match(extracted, /Antwort/);
    assert.match(extracted, /Zweiter Punkt/);
    assert.doesNotMatch(extracted, /Element aufdecken/);
    console.log(
      "PDF mit durchsuchbarer Antwort und Listeninhalt, hängender Einzug im nativen Fenster",
      metrics,
    );
    console.log(
      "Live-Auge, Rechtsklick, Undo, Folienwechsel und Neustart bestanden. Echte Liste mit Absatzende, hängendem Einzug und mitwachsender Form bei 30 px.",
    );
  }
} finally {
  try {
    if (stop) await stop();
  } finally {
    await app.close();
    await rm(profile, { recursive: true, force: true });
  }
}
