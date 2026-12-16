// The local 0.9.2 test uses a classroom document outside git. Exercise the
// same fullscreen assertions on CI with a neutral 12-slide PDF of similar size.
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { createCanvas } from "@napi-rs/canvas";
import { blank, slide, item } from "../src/model.ts";

const doc = blank("PDF-Versuch");
doc.slides = [];
const pdf = await PDFDocument.create();
const canvas = createCanvas(1200, 720),
  ctx = canvas.getContext("2d");
let seed = 197;
for (let i = 1; i <= 12; i++) {
  const img = ctx.createImageData(canvas.width, canvas.height);
  for (let j = 0; j < img.data.length; j += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    img.data[j] = (seed >> 24) & 255;
    img.data[j + 1] = (seed >> 16) & 255;
    img.data[j + 2] = (seed >> 8) & 255;
    img.data[j + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = "#183a32";
  ctx.fillRect(0, 0, 1200, 95);
  ctx.font = "40px sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillText("Folio · Farbflächen " + i, 40, 62);
  const bytes = canvas.toBuffer("image/jpeg", 85);
  const page = pdf.addPage([1200, 720]);
  page.drawImage(await pdf.embedJpg(bytes), {
    x: 0,
    y: 0,
    width: 1200,
    height: 720,
  });
  const asset = "bild" + i;
  doc.media[asset] = "data:image/jpeg;base64," + bytes.toString("base64");
  const sl = slide("Farbflächen " + i);
  sl.items = [
    item("image", {
      asset,
      pdfAsset: "original",
      pdfPage: i,
      x: 0,
      y: 0,
      w: 1200,
      h: 720,
    }),
  ];
  doc.slides.push(sl);
}
doc.media.original =
  "data:application/pdf;base64," +
  Buffer.from(await pdf.save()).toString("base64");
const data = JSON.stringify(doc);
assert.ok(data.length >= 16000000, String(data.length));
await writeFile(process.argv[2], data, { flag: "wx" });
console.log(
  "Neutraler PDF-Lastbestand",
  doc.slides.length,
  "Folien",
  data.length,
  "Zeichen",
);
