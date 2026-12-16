import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, copyFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { createCanvas } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";
import { mysteryCrc32 } from "../src/mystery-format.ts";
import { item } from "../src/model.ts";
import { clickInsertTool } from "./insert-tool.mjs";
import { presentationFixture } from "./material-tools-ci.mjs";

export function cropFixture(doc) {
  const c = createCanvas(1400, 600),
    g = c.getContext("2d");
  g.fillStyle = "#b90068";
  g.fillRect(0, 0, 420, 600);
  g.fillStyle = "#e8f4ec";
  g.fillRect(420, 0, 980, 600);
  g.font = "bold 48px Arial";
  g.fillStyle = "white";
  g.fillText("PRIVAT 4815", 25, 300);
  g.fillStyle = "#163324";
  g.font = "bold 74px Arial";
  g.fillText("MESSUNG LICHT", 530, 310);
  doc.media.pruefbild = c.toDataURL("image/png");
  doc.slides[0].items = [100, 690].map((x, i) =>
    item("image", {
      id: "bild" + i,
      asset: "pruefbild",
      x,
      y: 160,
      w: 490,
      h: 300,
      fit: "fill",
      cropRect: { x: 0.3, y: 0, w: 0.7, h: 1 },
    }),
  );
}
async function pixels(locator) {
  return locator.evaluate(async (img) => {
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, c.width, c.height).data;
    let privatePixels = 0,
      visible = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 130 && data[i + 1] < 65 && data[i + 2] > 65)
        privatePixels++;
      if (data[i] === 232 && data[i + 1] === 244 && data[i + 2] === 236)
        visible++;
    }
    if (!visible) throw Error("Sichtbare Kontrollfläche fehlt");
    return privatePixels;
  });
}
export async function cropChecks({
  p,
  app,
  shot,
  live,
  action,
  itemMenu,
  obj,
  btn,
  dlg,
  lesson,
  temp,
}) {
  let menu = await itemMenu("bild0");
  await btn("Originalbild bewusst öffnen …", menu).click();
  await btn("Abbrechen", dlg("Originalbild öffnen?")).click();
  assert.equal(await dlg("Ausschnitt und Texterkennung").count(), 0);
  menu = await itemMenu("bild0");
  await btn("Originalbild bewusst öffnen …", menu).click();
  await btn("Original anzeigen", dlg("Originalbild öffnen?")).click();
  const clip = dlg("Ausschnitt und Texterkennung");
  assert.ok((await pixels(clip.locator(".clip-surface img"))) > 200000);
  await btn("Schließen", clip).click();
  await live();
  menu = await itemMenu("bild0");
  assert.equal(await btn("Originalbild bewusst öffnen …", menu).count(), 0);
  await btn("Ausschnitt / Text erkennen", menu).click();
  assert.equal(await pixels(clip.locator(".clip-surface img")), 0);
  // Observe the actual native Vision child while the dialog is open.
  const helpers=()=>{try{return execFileSync("/usr/bin/pgrep",["-P",String(app.process().pid),"-f","folio-mac-image ocr"],{encoding:"utf8"}).trim().split(/\s+/);}catch{return [];}};
  for(const close of [false,true]){
    await btn("Text lokal erkennen",clip).click();
    let pid;
    for(let i=0;i<60&&!pid;i++){pid=helpers()[0];if(!pid)await p.waitForTimeout(50);}
    assert.ok(pid,"Nativer OCR-Prozess gestartet");
    await btn(close?"Schließen":"Erkennung abbrechen",clip).click();
    for(let i=0;i<40&&helpers().includes(pid);i++)await p.waitForTimeout(50);
    assert.ok(!helpers().includes(pid),"Nativer OCR-Prozess beendet");
    if(close){menu=await itemMenu("bild0");await btn("Ausschnitt / Text erkennen",menu).click();}
    assert.equal(await clip.getByRole("textbox").count(),0);
  }
  await btn("Text lokal erkennen", clip).click();
  const text = clip.getByRole("textbox");
  await text.waitFor({ timeout: 155000 });
  assert.match(await text.inputValue(), /MESSUNG\s+LICHT/i);
  assert.doesNotMatch(await text.inputValue(), /PRIVAT|4815/i);
  await shot("Ausschnitt-OCR");
  await btn("Schließen", clip).click();
  await obj("bild0").click();
  await obj("bild1").click({ modifiers: ["Shift"] });
  menu = await itemMenu("bild1");
  await btn("Bildvergleich öffnen", menu).click();
  const compare = dlg("Bildvergleich");
  for (const image of await compare.locator(".image-compare img").all())
    assert.equal(await pixels(image), 0);
  assert.equal(await compare.locator(".image-compare img").count(), 2);
  await compare.getByRole("slider").fill("65");
  await shot("Ausschnitt-Bildvergleich");
  await btn("Schließen", compare).click();
  await p.locator(".paper").click({ position: { x: 12, y: 12 } });
  const path = join(temp, "Schueler.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, path);
  await action("Werkzeuge einblenden");
  await action("Dateiausgabe");
  await btn("PDF exportieren").click();
  const pdf = dlg("Als PDF exportieren");
  await pdf.getByLabel("Fassung").selectOption("student");
  await btn("Exportieren", pdf).click();
  for (let i = 0; i < 200 && !(await stat(path).catch(() => false)); i++)
    await p.waitForTimeout(100);
  execFileSync("python3", [
    "-c",
    `import pymupdf as fitz,sys
d=fitz.open(sys.argv[1]); count=0
for page in d:
 for ref in page.get_images():
  pix=fitz.Pixmap(d,ref[0]); assert pix.n in (3,4); data=pix.samples; rgb=zip(data[0::pix.n],data[1::pix.n],data[2::pix.n]); visible=False
  for r,g,b in rgb:
   assert not (r>130 and g<65 and b>65), "Originalpixel im PDF"
   if r>200 and g>220 and b>200: visible=True
  assert visible;count+=1
assert count>0`,
    path,
  ]);
  await p.evaluate(() => {
    const original = window.createImageBitmap;
    window.createImageBitmap = async (...args) => {
      window.createImageBitmap = original;
      throw Error("PRIVAT");
    };
  });
  menu = await itemMenu("bild0");
  await btn("Ausschnitt / Text erkennen", menu).click();
  const notice = dlg("Hinweis");
  await notice.waitFor();
  assert.doesNotMatch(await notice.innerText(), /PRIVAT/);
  assert.equal(await clip.count(), 0);
  console.log(
    "PASS Bestätigtes Original, Abbruch, echter Pixelvergleich beider Zuschnitte, Vision-OCR, eingebettete PDF-Bilddaten und geschlossener Fehlerpfad.",
  );
}
async function embeddedPNG(raw, png) {
  const header = Buffer.alloc(40);
  header.set([77, 66, 88, 3]);
  header.writeUInt32BE(raw.length, 4);
  header.set(createHash("sha256").update(raw).digest(), 8);
  const payload = Buffer.concat([header, deflateSync(raw)]),
    h = Buffer.alloc(8),
    crc = Buffer.alloc(4);
  h.writeUInt32BE(payload.length);
  h.write("mySt", 4);
  crc.writeUInt32BE(mysteryCrc32(Buffer.concat([h.subarray(4), payload])));
  return Buffer.concat([
    png.subarray(0, -12),
    h,
    payload,
    crc,
    png.subarray(-12),
  ]);
}
export async function importChecks({
  p,
  app,
  shot,
  live,
  action,
  btn,
  dlg,
  temp,
  doc,
}) {
  const path = (ext) => join(temp, "VERTRAULICH." + ext);
  if (process.env.FOLIO_OFFSCREEN === "1") {
    const png=join(temp,"Folio-Fenster.png");
    const data=await app.evaluate(async ({BrowserWindow})=>
      (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).toPNG().toString("base64"));
    await writeFile(png,Buffer.from(data,"base64"));
    execFileSync("/usr/bin/sips",["-s","format","heic",png,"--out",path("HEIC")]);
  } else {
  const windowID = await app.evaluate(
    ({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].getMediaSourceId().split(":")[1],
  );
  execFileSync("/usr/sbin/screencapture", [
    "-x",
    "-l",
    windowID,
    "-t",
    "heic",
    path("HEIC"),
  ]);
  }
  assert.match(
    (await readFile(path("HEIC"))).subarray(4, 32).toString("ascii"),
    /ftyp/,
  );
  const c = createCanvas(200, 110),
    g = c.getContext("2d");
  g.fillStyle = "#d0e4d7";
  g.fillRect(0, 0, 200, 110);
  const png = c.toBuffer("image/png");
  await writeFile(path("png"), png);
  await writeFile(path("jpg"), c.toBuffer("image/jpeg"));
  const file = await presentationFixture();
  await writeFile(path("pptx"), file.buffer);
  for (const [ext, source] of [
    ["docx", "tests/fixtures/worksheet-source.docx"],
    ["mysteryboard", "tests/fixtures/mysteryboard-source.mysteryboard"],
    ["mp4", "tests/medien/Bewegung.mp4"],
    ["wav", "tests/medien/Ton.wav"],
  ])
    await copyFile(source, path(ext));
  await writeFile(
    path("MBX3.png"),
    await embeddedPNG(await readFile(path("mysteryboard")), png),
  );
  const pdf = await PDFDocument.create();
  pdf.addPage([300, 200]).drawText("Messung A");
  await writeFile(path("pdf"), await pdf.save());
  execFileSync("/usr/bin/zip", ["-q", "-j", path("zip"), path("pdf")]);
  await writeFile(path("goodnotes"), "synthetisch");
  await live();
  await action("Werkzeuge einblenden");
  const board = dlg("Schülerergebnisse");
  await action("Schülerergebnisse zeigen");
  await board
    .getByLabel("Schülerdateien")
    .setInputFiles([path("docx"), path("pptx"), path("pdf")]);
  await board.locator("[data-material-result]").nth(2).waitFor();
  assert.match(await board.innerText(), /Word-Grundimport/);
  assert.match(await board.innerText(), /PowerPoint-Grundimport/);
  assert.doesNotMatch(await board.innerText(), /VERTRAULICH/);
  await shot("Ergebnisvorschau-Word-PowerPoint-PDF");
  await btn("Groß zeigen",board).click();
  const projection=dlg("Schülerergebnisse · Projektion");
  assert.equal(await projection.locator(".material-project-page").count(),3);
  await btn("Ergebnis 1",projection).click();
  await btn("Vergrößern",projection).click();
  assert.equal(await projection.locator(".material-project-fit").evaluate(el=>el.style.width),"150%");
  await shot("Materialprojektion-Zoom");
  await p.keyboard.press("Escape");
  assert.equal(await board.locator("[data-material-result]").count(),3);
  await btn("Schließen", board).click();
  const current = () =>
    p.evaluate(async () => {
      await window.folioFlushForClose();
      return (await window.folioDesktop.open()).workspace.live.doc;
    });
  async function insert(exts) {
    const chooser = p.waitForEvent("filechooser");
    await clickInsertTool(p.getByTitle("Datei einfügen", { exact: true }));
    await (await chooser).setFiles(exts.map(path));
  }
  for (const exts of [
    ["png"],
    ["jpg"],
    ["HEIC"],
    ["pdf"],
    ["docx"],
    ["pptx"],
    ["mysteryboard"],
    ["MBX3.png"],
    ["zip"],
    ["mp4"],
    ["wav"],
    ["HEIC", "jpg", "docx", "pptx", "pdf", "MBX3.png", "zip", "wav"],
  ]) {
    const before = await current();
    await insert(exts);
    if (exts.length === 1 && exts[0] === "pdf")
      await btn("Importieren", dlg("PDF importieren")).click();
    if (exts.length === 1 && exts[0] === "docx")
      await btn("Importieren", dlg("Word-Inhalte übernehmen")).click();
    if (exts.includes("pptx"))
      await btn("Importieren", dlg("PowerPoint-Grundimport")).click();
    let after;
    for (let i = 0; i < 100; i++) {
      after = await current();
      if (JSON.stringify(after) !== JSON.stringify(before)) break;
      await p.waitForTimeout(150);
    }
    assert.doesNotMatch(
      after.slides.map((s) => s.name).join(" "),
      /VERTRAULICH/,
    );
    const items = after.slides.flatMap((s) => s.items),
      source = before.slides.flatMap((s) => s.items);
    const delta = items.filter((it) => !source.some((v) => v.id === it.id));
    assert.ok(delta.length, "Einfügen " + exts);
    if (exts.length === 1 && ["HEIC", "png", "jpg"].includes(exts[0])) {
      assert.equal(delta[0].kind, "image");
      assert.match(after.media[delta[0].asset], /^data:image\/(png|jpeg);/);
    }
    if (exts.some((x) => x === "MBX3.png" || x === "mysteryboard"))
      assert.ok(
        delta.some((i) => i.kind === "shape" || i.kind === "text"),
        "Editierbare Karten",
      );
    if (exts.length > 1) {
      assert.ok(delta.some((i) => i.kind === "audio"));
      assert.ok(after.slides.length >= before.slides.length + 4);
    }
    console.log("Import bestanden:", exts.join(" + "));
    await action("Rückgängig");
    await p.waitForFunction(() => !document.querySelector(".busy"));
    assert.deepEqual((await current()).slides, before.slides);
  }
  await insert(["goodnotes", "png"]);
  const note = dlg("Hinweis");
  await note.waitFor();
  assert.match(await note.innerText(), /Goodnotes.*PDF/);
  assert.doesNotMatch(await note.innerText(), /VERTRAULICH/);
}
