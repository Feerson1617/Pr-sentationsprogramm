import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    "4152",
    "--strictPort",
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
let browser;
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(5000);
  await p.goto("http://127.0.0.1:4152");
  await p.locator(".paper").waitFor();
  const base = JSON.parse(
    await readFile("public/examples/Licht-und-Schatten.folio", "utf8"),
  );
  const doc = {
    ...base,
    id: "lehrprobe",
    name: "Materialprüfung",
    media: {},
    slides: [
      {
        ...base.slides[3],
        items: [
          base.slides[3].items.find((i) => i.kind === "timer"),
          base.slides[0].items.find((i) => i.kind === "text"),
        ],
      },
    ],
  };
  delete doc.slides[0].bgAsset;
  const btn = (n) => p.getByRole("button", { name: n, exact: true });
  await btn("Materialbibliothek").click();
  const upload = (d) =>
    p
      .locator('input[accept=".folio,application/json"]')
      .setInputFiles({
        name: "Prüfung.folio",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(d)),
      });
  const bad = [
    ["Fremdversion", (d) => (d.version = 9)],
    ["negative Breite", (d) => (d.width = -4)],
    ["extreme Höhe", (d) => (d.height = 1e7)],
    ["unendliche Position", (d) => (d.slides[0].items[0].x = Infinity)],
    ["Objekt ohne Fläche", (d) => (d.slides[0].items[0].h = 0)],
    ["Deckkraft", (d) => (d.slides[0].items[0].opacity = 2)],
    ["Timerdauer", (d) => (d.slides[0].items[0].seconds = 1e7)],
    ["Elementtyp", (d) => (d.slides[0].items[0].kind = "unknown")],
    ["Ebenenreferenz", (d) => (d.slides[0].order = ["fehlt"])],
    [
      "Doppelte Ebenenreferenz",
      (d) => (d.slides[0].order = Array(2).fill(d.slides[0].items[0].id)),
    ],
    ["Gruppenkollision", (d) => (d.slides[0].items[0].group = d.id)],
    ["fehlendes Medium", (d) => (d.slides[0].bgAsset = "fehlt")],
    ["doppelte ID", (d) => (d.slides[0].items[0].id = d.id)],
    [
      "ungültiger Medieninhalt",
      (d) => (d.media.bild = "data:image/png;base64,Zm9v"),
    ],
    [
      "falsche PDF-Referenz",
      (d) =>
        d.slides[0].items.push({
          ...base.slides[0].items[0],
          pdfAsset: "quelle",
          pdfPage: 1,
        }),
    ],
    ["unklare Ordnerform im Projekt", (d) => (d.media = [])],
  ];
  for (const [name, mutate] of bad) {
    const d = structuredClone(doc);
    mutate(d);
    await upload(d);
    const hint = p.getByRole("dialog", { name: "Hinweis" });
    await hint.waitFor();
    await hint
      .getByRole("button", { name: "Schließen", exact: true })
      .first()
      .click();
    assert.equal(await p.locator(".library-list article").count(), 1);
    console.log("PASS Import abgewiesen · " + name);
  }
  const data = structuredClone(doc);
  data.slides[0].items[1].html = "<b>ÄÖÜ</b><aside>erhalten</aside>";
  data.slides[0].items[1].font = "Georgia";
  data.media.svg =
    "data:image/svg+xml;base64," +
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="#x"><rect width="20" height="10"/></a></svg>',
    ).toString("base64");
  await upload(data);
  await btn("Materialprüfung öffnen").click();
  await p.locator(".paper").waitFor();
  await p.reload();
  await p.locator(".paper").waitFor();
  const stored = await p.evaluate(async () => {
    const db = await new Promise((r) => {
      const q = indexedDB.open("folio-studio-v1");
      q.onsuccess = () => r(q.result);
    });
    const val = await new Promise((r) => {
      const q = db
        .transaction("workspace")
        .objectStore("workspace")
        .get("current");
      q.onsuccess = () => r(q.result);
    });
    db.close();
    return val;
  });
  const clean = stored.entries.find((e) => e.doc.id === "lehrprobe").doc;
  assert.ok(!clean.slides[0].items[1].html.includes("aside"));
  assert.ok(
    !Buffer.from(clean.media.svg.split(",")[1], "base64")
      .toString()
      .includes("href"),
  );
  assert.equal(clean.slides[0].items[1].font, "Georgia");
  const damaged = structuredClone(stored);
  damaged.folders = [
    { id: "a", parent: "b", name: "Biologie" },
    { id: "b", parent: "a", name: "Jahrgang" },
    { id: "c", parent: "absent", name: "Kunst" },
  ];
  damaged.entries.push({ doc: { name: "Beschädigte Kopie", version: 77 } });
  damaged.entries[0].folder = "fremd";
  await p.evaluate(async (raw) => {
    const db = await new Promise((r) => {
      const q = indexedDB.open("folio-studio-v1");
      q.onsuccess = () => r(q.result);
    });
    const tx = db.transaction("workspace", "readwrite");
    tx.objectStore("workspace").put(raw, "current");
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  }, damaged);
  await p.reload();
  const hint = p.getByRole("dialog", { name: "Hinweis" });
  await hint.waitFor();
  assert.match(await hint.innerText(), /Ordnerstruktur repariert/);
  await hint.getByRole("button", { name: "Schließen" }).first().click();
  await btn("Materialbibliothek").click();
  assert.equal(await p.locator(".library-list article").count(), 2);
  await btn("Schließen").click();
  console.log(
    "PASS Bereinigtes HTML und SVG nach dem Wiederöffnen, explizite Systemschrift erhalten, beschädigtes Einzelprojekt isoliert, Ordnerring und verwaiste Verweise repariert.",
  );
  const fonts = [
    "DM Sans",
    "DM Serif Display",
    "Atkinson Hyperlegible",
    "Source Serif 4",
    "Barlow Condensed",
    "IBM Plex Mono",
    "Nunito",
    "STIX Two Text",
  ];
  for (const family of fonts)
    for (const weight of [400, 700]) {
      assert.ok(
        await p.evaluate(
          async ([font, w]) =>
            (
              await document.fonts.load(
                w + ' 32px "' + font + '"',
                "ÄÖÜäöüß µ ±²",
              )
            ).some((f) => f.status === "loaded"),
          [family, weight],
        ),
      );
    }
  assert.ok(
    await p.evaluate(
      async () =>
        (await document.fonts.load('400 24px "STIX Two Text"', "αβΩ")).length >
        0,
    ),
  );
  console.log(
    "PASS Acht lokal gelieferte Familien, Normalschnitt und fette Darstellung, deutsche Zeichen und wissenschaftliche Zeichen einschließlich griechischer Schriftressource.",
  );
} finally {
  await browser?.close();
  server.kill();
}
