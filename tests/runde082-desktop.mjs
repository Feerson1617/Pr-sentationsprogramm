import { createCanvas, loadImage } from "@napi-rs/canvas";
import { _electron } from "playwright-core";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { blank, item, slide } from "../src/model.ts";
import { makeTable } from "../src/table.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";

const [bundle, phase = "nachher"] = process.argv.slice(2),
  before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE ?? join("evidence/runde082", phase));
const profile = await mkdtemp(join(tmpdir(), "folio-082-")),
  root = join(profile, "Material");
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const d = blank("Lernstationen"),
  s = d.slides[0],
  z = slide("Rückblick");
d.slides.push(z);
const grid = makeTable(2, 2);
grid.cells[0][0].text = "Erste Zeile\nZweite Zeile\nDritte Zeile";
grid.cells[1][0].text = "Ja";
s.items = [
  item("shape", {
    id: "titel",
    shape: "round",
    x: 100,
    y: 120,
    w: 330,
    h: 140,
    html: "Arbeitsauftrag",
  }),
  item("shape", {
    id: "zu-lang",
    shape: "rect",
    x: 570,
    y: 120,
    w: 180,
    h: 64,
    html: "Eine längere <b>Formbeschriftung</b> mit mehreren Zeilen bei unveränderter Schriftgröße.",
    size: 29,
  }),
  item("table", {
    id: "messung",
    x: 750,
    y: 400,
    w: 615,
    h: 106,
    size: 26,
    table: grid,
  }),
  item("shape", {
    id: "tipp",
    shape: "ellipse",
    x: 90,
    y: 470,
    w: 250,
    h: 125,
    cover: true,
    html: "Tipp",
    link: z.id,
  }),
];
s.items.push(
  item("shape", {
    id: "vorschau",
    x: 300,
    y: 335,
    w: 330,
    h: 240,
    shape: "rect",
    size: 40,
    html: "ERSTE<div>ZWEITE<br>DRITTE</div>",
    color: "#ff00ff",
    fill: "#ffffff",
  }),
  item("shape", {
    id: "pfeil",
    x: 710,
    y: 290,
    w: 240,
    h: 46,
    rotation: 78,
    shape: "arrow",
    html: "PFEILWEG",
    size: 31,
    color: "#0061ff",
    stroke: "#444444",
    strokeWidth: 2,
  }),
);
await writeFile(join(root, "Station.folio"), JSON.stringify(d));
const app = await _electron.launch({
  executablePath: resolve(bundle, "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + profile],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const paper = p.locator(".paper"),
    obj = (id) => paper.locator('[data-item="' + id + '"]'),
    btn = (n) => p.getByRole("button", { name: n, exact: true }),
    edit = p.getByRole("textbox", { name: "Formbeschriftung" });
  await obj("titel").waitFor();
  await obj("zu-lang").locator(".label-overflow").waitFor();
  const cell = obj("messung").locator('[data-cell="0-0"]');
  console.log(
    "Zellfläche",
    await cell.evaluate((e) => ({
      hoehe: e.clientHeight,
      text: e.scrollHeight,
      schrift: getComputedStyle(e).fontSize,
    })),
  );
  if (!before) {
    assert.ok((await cell.getAttribute("data-clipped")) !== null);
    assert.equal(
      await obj("messung")
        .locator('[data-cell="1-0"]')
        .getAttribute("data-clipped"),
      null,
    );
    assert.equal(
      await obj("messung").locator(".table-boundary-mark").count(),
      1,
    );
    await cell.click();
    const size = p.getByLabel("Schriftgröße", { exact: true });
    await size.fill("12");
    await size.press("Enter");
    await p.waitForFunction(
      () =>
        !document
          .querySelector('.paper [data-item=messung] [data-cell="0-0"]')
          .hasAttribute("data-clipped"),
    );
    await p.keyboard.press("Meta+z");
    await obj("messung").locator("[data-clipped]").waitFor();
    await obj("titel").click();
    const align = a=>p.getByTitle("Vertikal "+a,{exact:true});
    assert.match(await align("mittig").getAttribute("class"),/active/);
    const y = () =>
      obj("titel")
        .locator(".text-body")
        .evaluate((el) => el.offsetTop);
    const mid = await y();
    await align("oben").click();
    const top = await y();
    await align("unten").click();
    const bottom = await y();
    assert.ok(top < mid && mid < bottom);
    await p
      .locator(".inspector")
      .screenshot({ path: join(out, "Formtext-Seitenleiste.png") });
    await obj("titel").click();
    await p.keyboard.press("Meta+z");
    assert.equal(await y(), top);
    await p.keyboard.press("Meta+Shift+z");
    assert.equal(await y(), bottom);
    await obj("titel").click();
    await p.keyboard.press("B");
    await edit.waitFor();
    assert.equal(await edit.innerText(), "B");
    await edit.press("Escape");
    await p.keyboard.press("Meta+z");
    assert.equal(
      await obj("titel").locator(".text-body").innerText(),
      "Arbeitsauftrag",
    );
    await p.getByTitle("Mehr", { exact: true }).click();
    await btn("Unterrichtsbereitschaft prüfen").click();
    const notice = p.getByRole("dialog",{name:"Unterrichtsbereitschaft"});
    const msg = notice.locator(".quality-findings");
    assert.match(await msg.innerText(), /Zeile 1, Spalte 1/);
    assert.doesNotMatch(
      await msg.innerText(),
      /Arbeitsauftrag|„Tipp“|„PFEILWEG“/,
    );
    await notice.screenshot({ path: join(out, "Bereitschaft.png") });
    await notice.getByRole("button",{name:"Schließen",exact:true}).click();
    const path = join(profile, "Lesbarkeit.pdf");
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, path);
    await p.getByTitle("Mehr", { exact: true }).click();
    await btn("PDF exportieren").click();
    const dialog = p.getByRole("dialog", { name: "Als PDF exportieren" });
    assert.match(await dialog.innerText(), /Formbeschriftung abgeschnitten/);
    await dialog
      .getByRole("button", { name: "Exportieren", exact: true })
      .click();
    await p.waitForFunction(() => !document.querySelector(".busy"));
    for (let i = 0; i < 100; i++) {
      if (
        await readFile(path).then(
          () => true,
          () => false,
        )
      )
        break;
      await p.waitForTimeout(100);
    }
    await writeFile(join(out, "Lesbarkeit.pdf"), await readFile(path));
    const pdf = execFileSync(
      "python3",
      [
        "-c",
        "import pymupdf,sys; print(pymupdf.open(sys.argv[1])[0].get_text())",
        path,
      ],
      { encoding: "utf8" },
    );
    assert.ok(pdf.includes("Arbeitsauftrag"));
    assert.ok(!pdf.includes("…") && !pdf.includes("↗"));
    console.log(
      "PASS Echte Zellen mit passender/zu großer Schrift, alle vertikalen Positionen",
      { top, mid, bottom },
      "Editor-Direkteingabe, Bereitschaft und nativer PDF-Export.",
    );
    const thumb = await p.evaluate(async (id) => {
      if (!(await window.folioFlushForClose())) throw Error("Speicherung");
      return (await window.folioDesktop.summary(id)).deferred.preview;
    }, d.id);
    const stats = await p.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const data = g.getImageData(0, 0, c.width, c.height).data;
      const rows = new Set(),
        xs = [],
        ys = [];
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4,
            r = data[i],
            green = data[i + 1],
            b = data[i + 2];
          if (
            x >= 45 &&
            x < 95 &&
            y > 50 &&
            y < 87 &&
            r - green > 25 &&
            b - green > 25
          )
            rows.add(y);
          if (
            x > 95 &&
            x < 159 &&
            y > 24 &&
            y < 67 &&
            b - r > 45 &&
            b - green > 25
          ) {
            xs.push(x);
            ys.push(y);
          }
        }
      const bands = [...rows].filter((y) => !rows.has(y - 1)).length;
      return {
        bands,
        blueWidth: Math.max(...xs) - Math.min(...xs),
        blueHeight: Math.max(...ys) - Math.min(...ys),
      };
    }, thumb);
    await writeFile(
      join(out, "Bibliotheksvorschau.webp"),
      Buffer.from(thumb.split(",")[1], "base64"),
    );
    assert.equal(stats.bands, 3, JSON.stringify(stats));
    assert.ok(stats.blueWidth > 2 * stats.blueHeight, JSON.stringify(stats));
    console.log("PASS Echte Katalogminiatur", stats);
  }
  await nativeScreenshot(app, join(out, "Editor.png"));
  await btn("Live präsentieren").click();
  if (!before) {
    const warning = p.getByRole("dialog");
    await warning.waitFor();
    assert.doesNotMatch(await warning.innerText(), /Arbeitsauftrag|„Tipp“/);
    assert.match(await warning.innerText(), /Folie 1/);
    assert.match(await warning.innerText(), /Zelltext/);
    await warning
      .getByRole("button", { name: "Trotzdem präsentieren" })
      .waitFor();
    await btn("Trotzdem präsentieren").hover();
    // Wait for macOS to finish compositing its native full-screen transition.
    await p.waitForTimeout(700);
    await warning.screenshot({ path: join(out, "Vor-dem-Start.png") });
    // The full-screen layer could obscure the dialog while its DOM was still actionable.
    const buttonImage = await loadImage(
      await btn("Trotzdem präsentieren").screenshot(),
    );
    const pixels = createCanvas(
      buttonImage.width,
      buttonImage.height,
    ).getContext("2d");
    pixels.drawImage(buttonImage, 0, 0);
    const [red, green, blue] = pixels.getImageData(
      Math.round(buttonImage.width * 0.06),
      Math.round(buttonImage.height / 2),
      1,
      1,
    ).data;
    assert.ok(
      green - red > 20 && green - blue > 12 && green < 170,
      "Bestätigung im tatsächlichen Vollbild sichtbar",
    );
    assert.match(await warning.innerText(), /Folienrand/);
    assert.match(await warning.innerText(), /Formbeschriftung/);
    await btn("Trotzdem präsentieren").click();
  }
  await p.locator(".studio.live").waitFor();
  console.log(
    "Überlaufzeichen in Live",
    await paper.locator(".label-overflow").count(),
  );
  assert.equal(await paper.locator(".label-overflow").count(), before ? 1 : 0);
  await obj("titel").click();
  await p.keyboard.press("b");
  if (before) {
    await edit.waitFor();
    assert.equal(await edit.innerText(), "b");
    console.log(
      "REPRO B ersetzt Arbeitsauftrag und startet Formtext im sauberen Live-Modus.",
    );
    await nativeScreenshot(app, join(out, "Live-Taste-B.png"));
  } else {
    await p.getByLabel("Präsentation wieder einblenden").waitFor();
    await p.keyboard.press(".");
    assert.equal(
      await obj("titel").locator(".text-body").innerText(),
      "Arbeitsauftrag",
    );
    await p.keyboard.press("t");
    await p.getByTitle("Werkzeuge ausblenden").waitFor();
    await obj("titel").click();
    await p.keyboard.press("b");
    await p.getByLabel("Präsentation wieder einblenden").waitFor();
    await p.keyboard.press(".");
    await p.keyboard.press("t");
    await p.getByTitle("Werkzeuge einblenden").waitFor();
    assert.equal(
      await obj("titel").locator(".text-body").innerText(),
      "Arbeitsauftrag",
    );
    await obj("titel").dblclick();
    await edit.fill("b.t");
    await edit.press("End");
    await p.keyboard.press("Space");
    await p.keyboard.type("T");
    assert.equal(await edit.innerText(), "b.t T");
    await edit.press("Escape");
    for (const k of ["b", ".", "t", "t"]) {
      await p.keyboard.press(k);
      assert.equal(await edit.count(), 0);
    }
    assert.equal(await obj("titel").locator(".text-body").innerText(), "b.t T");
    for (const key of ["Space", "PageDown", "ArrowRight"]) {
      await obj("titel").click();
      await p.keyboard.press(key);
      await obj("titel").waitFor({ state: "detached" });
      await p.keyboard.press(key === "ArrowRight" ? "ArrowLeft" : "PageUp");
      await obj("titel").waitFor();
      assert.equal(
        await obj("titel").locator(".text-body").innerText(),
        "b.t T",
      );
    }
    assert.equal(
      await paper
        .locator(
          ".table-boundary-mark,[data-clipped],.label-overflow,.cover-mark",
        )
        .count(),
      0,
    );
    await cell.click();
    await p.keyboard.press("b");
    await p.getByLabel("Präsentation wieder einblenden").waitFor();
    await p.keyboard.press(".");
    assert.equal(await cell.innerText(), grid.cells[0][0].text);
    const eye=paper.locator("[data-concealed=tipp]");assert.equal(await obj("tipp").count(),0);await eye.click();
    await obj("tipp").waitFor();await p.keyboard.press("Meta+z");await eye.waitFor();assert.equal(await obj("tipp").count(),0);
    await nativeScreenshot(app, join(out, "Live.png"));
    console.log(
      "PASS Live-Tasten nach Auswahl und Texteingabe, Navigation per Space, PageUp/Down und Pfeiltasten, Cover mit hinterlegtem Link und Undo.",
    );
  }
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
