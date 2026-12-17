import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { blank, item, slide } from "../src/model.ts";
import { workshop, newCard } from "../src/workshop.ts";
import { visibleResult } from "../src/results.ts";
import { createCanvas } from "@napi-rs/canvas";
import resources from "../desktop/app-resources.cjs";

const dest = resolve(process.argv[2]),
  tmp = await mkdtemp(join(tmpdir(), "folio-probe-"));
await mkdir(dest, { recursive: true });
try {
  const doc = blank("Der Weg zur Schule");
  doc.version = 4;
  const board = workshop("balance");
  board.title = "Soll unsere Schulstraße autofrei werden?";
  board.cards = [
    { ...newCard("Mehr Platz für Fußwege"), position: -0.6 },
    {
      ...newCard("Weitere Wege für Lieferungen"),
      position: 0.55,
      color: "#365d96",
    },
  ];
  const sl = doc.slides[0];
  sl.name = "Abwägen";
  sl.items = [
    item("workshop", { x: 30, y: 20, w: 1220, h: 680, workshop: board }),
  ];
  sl.states = [visibleResult(doc, sl)];
  const page = slide("Beobachten");
  const canvas = createCanvas(760, 350),
    c = canvas.getContext("2d");
  c.fillStyle = "#deeadc";
  c.fillRect(0, 0, 760, 350);
  c.fillStyle = "#47555d";
  c.fillRect(0, 110, 760, 135);
  c.fillStyle = "#fff";
  for (let i = 0; i < 8; i++) c.fillRect(255 + i * 35, 116, 20, 123);
  c.fillStyle = "#29664c";
  for (let x = 45; x < 760; x += 95)
    for (const y of [48, 300]) {
      c.beginPath();
      c.arc(x, y, 30, 0, Math.PI * 2);
      c.fill();
    }
  doc.media.weg = canvas.toDataURL("image/png");
  page.items = [
    item("text", {
      x: 80,
      y: 45,
      w: 990,
      h: 90,
      html: "Wie lässt sich der Übergang sicherer gestalten?",
      size: 36,
    }),
    item("image", { asset: "weg", x: 110, y: 166, w: 1060, h: 480 }),
  ];
  doc.slides.push(page);
  await writeFile(join(dest, "01-Schulweg.folio"), JSON.stringify(doc));
  const media = slide("Medien vom Mac");
  const pool = join(tmp, "Ressourcen");
  for (const [kind, path, name, x, y, w, h] of [
    ["audio", "tests/medien/Ton.wav", "Hörprobe", 40, 460, 505, 110],
    ["video", "tests/medien/Bewegung.mp4", "Bewegung", 40, 55, 520, 340],
    [
      "app",
      "tests/anwendungen/kontrast.html",
      "Kontrast · interaktiv am Mac",
      630,
      55,
      560,
      530,
    ],
  ]) {
    const ref = await resources.prepareBuild(
      tmp,
      resolve(path),
      kind !== "app",
    );
    await resources.publish(pool, ref.stage, [ref.rev]);
    media.items.push(
      item(kind, {
        x,
        y,
        w,
        h,
        app: { id: kind, name, entry: ref.pages[0], rev: ref.rev },
      }),
    );
  }
  doc.name = "Schulweg mit Medien";
  doc.slides.push(media);
  await resources.portable(pool, doc, join(dest, "02-Schulweg-Medien.folio"));
} finally {
  await rm(tmp, { recursive: true, force: true });
}

// A small, media-free reference for comparing the same gestures on a Mac
// and in the LMS. Stable item ids let the test verify the exported geometry.
const geometry = blank("Formen auf der Tafel");
const page = geometry.slides[0];
page.name = "Verschieben und skalieren";
page.items = [
  item("text", {
    x: 84,
    y: 58,
    w: 1120,
    h: 64,
    size: 40,
    weight: 700,
    html: "Wie verändert sich die Anordnung?",
  }),
  item("text", {
    x: 84,
    y: 128,
    w: 1100,
    h: 68,
    size: 25,
    html: "Verschiebe die gelbe Karte. Vergrößere dann die grüne Gruppe an einer Ecke.",
  }),
  item("shape", {
    id: "karte",
    shape: "round",
    x: 160,
    y: 270,
    w: 290,
    h: 148,
    fill: "#f6d780",
    html: "Einzelkarte",
  }),
  item("shape", {
    id: "oben",
    group: "paar",
    shape: "round",
    x: 678,
    y: 256,
    w: 300,
    h: 120,
    fill: "#acd9c3",
    html: "Gruppe A",
    rotation: -7,
  }),
  item("shape", {
    id: "unten",
    group: "paar",
    shape: "round",
    x: 762,
    y: 417,
    w: 300,
    h: 120,
    fill: "#cce8d9",
    html: "Gruppe B",
  }),
  item("shape", {
    id: "antwort",
    shape: "round",
    x: 94,
    y: 566,
    w: 442,
    h: 96,
    fill: "#d6e5f7",
    html: "Hier doppelt tippen",
    size: 24,
  }),
];
await writeFile(join(dest, "03-Tafel.folio"), JSON.stringify(geometry));
