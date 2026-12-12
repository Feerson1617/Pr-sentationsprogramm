import { createCanvas } from "@napi-rs/canvas";
import { _electron } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { blank, item, slide } from "../src/model.ts";
import { makeTable, pasteCells } from "../src/table.ts";
import { bind, emptyChart } from "../src/chart.ts";
import { recordWindow } from "./record-window.mjs";
import { execFileSync } from "node:child_process";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT??"evidence/runde091", phase),
  prof = await mkdtemp(join(tmpdir(), "folio-091-")),
  root = join(prof, "Material");
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(prof, "material.json"), JSON.stringify({ root }));
const d = blank("Messlabor"),
  s = d.slides[0],
  source = item("table", {
    id: "quelle",
    x: 25,
    y: 40,
    w: 450,
    h: 210,
    size: 18,
    table: pasteCells(
      makeTable(1, 1),
      0,
      0,
      "Zeit (min)\tA (°C)\tB (°C)\n0\t1\t2\n1,5\t0\t\n10\t9\t7",
    ),
  });
const data = emptyChart("column");
data.data = [
  ["Zeit (min)", "Weg (m)"],
  ["0", "1"],
  ["1,5", "2"],
  ["10", "3"],
];
s.items = [
  source,
  item("chart", {
    id: "gebunden",
    x: 610,
    y: 55,
    w: 510,
    h: 300,
    rotation: 18,
    chart: bind(source, "line", 0, [1, 2], 0, undefined, true),
  }),
  item("chart", { id: "direkt", x: 100, y: 380, w: 430, h: 245, chart: data }),
];
const second = slide("Zuordnung");
second.items = [
  item("table", {
    id: "luecke",
    x: 30,
    y: 20,
    w: 400,
    h: 170,
    size: 16,
    table: pasteCells(
      makeTable(1, 1),
      0,
      0,
      "Probe A\tfehlt\nProbe B\t2\nProbe C\t3",
    ),
  }),
  item("table", {
    id: "einheiten",
    x: 30,
    y: 310,
    w: 450,
    h: 190,
    size: 16,
    table: pasteCells(
      makeTable(1, 1),
      0,
      0,
      "Zeit (min)\tTemperatur (°C)\tMasse (g)\n0\t12\t3\n10\t16\t5",
    ),
  }),
];
const third = slide("Legende");
third.items = [
  item("chart", {
    id: "viele",
    x: 120,
    y: 150,
    w: 220,
    h: 160,
    chart: {
      type: "column",
      numeric: false,
      data: [
        ["Probe", ...Array.from({ length: 7 }, (_, i) => "Reihe " + (1 + i))],
        ["A", "0", "2", "3", "4", "5", "6", "7"],
        ["B", "", "2", "3", "4", "5", "6", "7"],
      ],
    },
  }),
  {
    ...item("chart", { id: "klein", x: 520, y: 130, chart: data }),
    w: 80,
    h: 50,
  },
];
const imgSlide = slide("Bild und Menüs"),
  canvas = createCanvas(400, 100),
  ctx = canvas.getContext("2d");
for (const [i, color] of [
  "#963619",
  "#25794b",
  "#4466bc",
  "#be8537",
].entries()) {
  ctx.fillStyle = color;
  ctx.fillRect(100 * i, 0, 100, 100);
}
d.media.testbild = canvas.toDataURL("image/png");
imgSlide.items = [
  item("image", {
    asset: "testbild",
    id: "altbild",
    x: 100,
    y: 100,
    w: 300,
    h: 270,
    fit: "contain",
  }),
];
imgSlide.items.push(
  item("chart", {
    id: "gemischt",
    x: 560,
    y: 160,
    w: 400,
    h: 280,
    chart: {
      type: "line",
      numeric: true,
      data: [
        ["Zeit (min)", "Temperatur (°C)", "Masse (g)"],
        ["0", "12", "3"],
        ["10", "16", "5"],
      ],
    },
  }),
);
d.slides.push(second, third, imgSlide);
await writeFile(join(root, "Messlabor.folio"), JSON.stringify(d));
const app = await _electron.launch({
  executablePath: resolve(bundle, "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + prof],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const obj = (id) => p.locator('.paper [data-item="' + id + '"]'),
    btn = (name) => p.getByRole("button", { name, exact: true }),
    chart = obj("gebunden"),
    thumb = (n) => p.locator(".thumb").nth(n),
    panel = p.getByRole("menu", { name: "Diagrammdaten" }),
    map = p.getByRole("menu", { name: "Daten zuordnen" });
  const snap = async (n) => p.screenshot({ path: join(out, n + ".png") }),
    pause = () => p.waitForTimeout(140),
    xy = async (l) => {
      const b = await l.boundingBox();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    },
    sz = (l) =>
      l.evaluate((e) => [
        parseFloat(e.style.width),
        parseFloat(e.style.height),
      ]);
  const saved = () =>
    p.evaluate(async () => {
      if (!(await window.folioFlushForClose()))
        throw Error("Speicherung fehlgeschlagen");
      const w = (await window.folioDesktop.open()).workspace;
      return w.entries.find((e) => e.doc.id === w.active).doc;
    });
  await chart.waitFor();
  if (!before) {
    let last;
    for (const name of ["Mehr", "Text hinzufügen", "Form hinzufügen"]) {
      const target = p.getByTitle(name, { exact: true });
      await target.hover();
      assert.ok(
        await target.evaluate(
          (e) =>
            e.matches(":hover") &&
            document
              .elementFromPoint(
                e.getBoundingClientRect().x + e.clientWidth / 2,
                e.getBoundingClientRect().y + e.clientHeight / 2,
              )
              ?.closest("button") === e,
        ),
      );
      if (last)
        assert.equal(await last.evaluate((e) => e.matches(":hover")), false);
      last = target;
    }
    await p.mouse.move(1, 1);
    assert.equal(await last.evaluate((e) => e.matches(":hover")), false);
    console.log(
      "Mausposition, Button, Hilfetext und Verlassen an drei benachbarten Bedienelementen geprüft. Betriebssystem-Sprechblasen liegen außerhalb der Fensteraufnahme.",
    );
  }
  await thumb(2).click();
  const imported = await sz(obj("klein"));
  await thumb(0).click();
  await chart.click();
  const end = !before
    ? await recordWindow(app, join(out, "Stabilisierung.webm"))
    : null;
  const left = p.locator('.paper [data-grip="w"]'),
    right = p.locator('.paper [data-grip="e"]');
  const a = await xy(right),
    g = await xy(left);
  await p.mouse.move(g.x, g.y);
  await p.mouse.down();
  await p.mouse.move(g.x + 0.92 * (a.x - g.x), g.y + 0.92 * (a.y - g.y), {
    steps: 12,
  });
  await pause();
  const pre = await sz(chart);
  await snap("Ziehvorschau");
  await p.mouse.up();
  await pause();
  const post = await sz(chart),
    a2 = await xy(right);
  console.log("090-11 Griff West, Drehung 18°", {
    pre,
    post,
    Ankerabweichung: Math.hypot(a.x - a2.x, a.y - a2.y),
  });
  assert.equal(pre[0] < 220, before);
  if (!before) {
    assert.deepEqual(pre, post);
    assert.ok(Math.hypot(a.x - a2.x, a.y - a2.y) < 1);
  }
  await p.keyboard.press("Meta+z");
  if (!before) {
    const opposing = {
      n: "s",
      ne: "sw",
      e: "w",
      se: "nw",
      s: "n",
      sw: "ne",
      w: "e",
      nw: "se",
    };
    let worst = 0;
    for (const [grip, other] of Object.entries(opposing))
      for (const factor of [0.82, 1.08]) {
        await chart.click();
        const handles = (g) => p.locator('.paper [data-grip="' + g + '"]'),
          start = await xy(handles(grip)),
          anchor = await xy(handles(other));
        await p.mouse.move(start.x, start.y);
        await p.mouse.down();
        await p.mouse.move(
          anchor.x + (start.x - anchor.x) * factor,
          anchor.y + (start.y - anchor.y) * factor,
          { steps: 5 },
        );
        await p.waitForTimeout(45);
        const preview = await sz(chart);
        await p.mouse.up();
        await p.waitForTimeout(30);
        assert.deepEqual(await sz(chart), preview);
        const end = await xy(handles(other));
        const error = Math.hypot(anchor.x - end.x, anchor.y - end.y);
        worst = Math.max(worst, error);
        assert.ok(error < 0.2, grip + " " + error);
        await p.keyboard.press("Meta+z");
      }
    console.log(
      "Alle acht Griffe bei 18° im nativen Fenster vergrößert und verkleinert, Vorschau und Endmaße identisch. Größte Abweichung des Gegenankers in Fensterpunkten",
      worst,
    );
  }
  await obj("direkt").dblclick();
  await panel.getByLabel("Diagrammtyp").selectOption("line");
  const positions = () =>
    obj("direkt")
      .locator("[data-series] circle")
      .evaluateAll((els) => els.map((e) => +e.getAttribute("cx")));
  let xs = await positions();
  const ratio = () => (xs[1] - xs[0]) / (xs[2] - xs[0]);
  console.log("090-15 Relativer mittlerer X-Abstand", ratio());
  assert.ok(Math.abs(ratio() - (before ? 0.5 : 0.15)) < 1e-6);
  if (!before) {
    await panel.getByLabel("Numerische X-Abstände").uncheck();
    for (const t of ["scatter", "bar", "column", "line"])
      await panel.getByLabel("Diagrammtyp").selectOption(t);
    xs = await positions();
    assert.ok(Math.abs(ratio() - 0.5) < 1e-8);
    await panel.getByLabel("Numerische X-Abstände").check();
    xs = await positions();
    assert.ok(Math.abs(ratio() - 0.15) < 1e-8);
    console.log(
      "Bewusst gewählte Kategorien über alle vier Typen erhalten; numerische Abstände erneut aktiviert.",
    );
  }
  await panel.getByTitle("Datenbearbeitung schließen").click();
  const originalBinding=(await saved()).slides[0].items.find(o=>o.id==="gebunden").chart;
  await obj("quelle").locator('[data-cell="0-0"]').click();
  await btn("Zeile 1 auswählen").click();
  await p
    .getByRole("button", { name: /^Zeile.*löschen|^Löschen$/i })
    .last()
    .click();
  let c = (await saved()).slides[0].items.find(
    (o) => o.id === "gebunden",
  ).chart;
  console.log("090-13 Kopf nach Löschen", c.data[0], c.source.header);
  assert.equal(c.source.header, originalBinding.source.header);
  assert.ok(c.source.header);
  if (!before) {
    // Explicit header loss now keeps a recoverable binding and clears the
    // output. Never present former labels as editable fallback measurements.
    assert.equal(c.sourceMissing,true);
    assert.ok(c.data.flat().every(value=>value===""));
    await chart.dblclick();
    await panel.getByText(/Quelldaten fehlen/).waitFor();
    assert.equal(await panel.getByLabel("Überschrift, Spalte 2",{exact:true}).isEditable(),false);
    await snap("Fehlende-Kopfzeile");
    await panel.getByTitle("Datenbearbeitung schließen").click();
    await p.keyboard.press("Meta+z");
    c=(await saved()).slides[0].items.find(o=>o.id==="gebunden").chart;
    assert.deepEqual(c.source,originalBinding.source);
    assert.deepEqual(c.data,originalBinding.data);
    assert.equal(c.sourceMissing,undefined);
    assert.deepEqual(c.data[0], ["Zeit (min)", "A (°C)", "B (°C)"]);
    await chart.dblclick();
    await panel
      .getByLabel("Überschrift, Spalte 2", { exact: true })
      .fill("Probe (°C)");
    await panel.getByTitle("Datenbearbeitung schließen").click();
    c = (await saved()).slides[0].items.find((o) => o.id === "gebunden").chart;
    assert.equal(c.data[0][1], "Probe (°C)");
    await p.keyboard.press("Meta+z");
  }
  if(before)await p.keyboard.press("Meta+z");
  await thumb(1).click();
  const pick = async (id, type) => {
    await obj(id).locator('[data-cell="1-0"]').click();
    await btn("Diagramm aus Tabelle").click();
    await p.getByTitle(type, { exact: true }).click();
    await pause();
  };
  await pick("luecke", "Säulendiagramm");
  console.log("090-14 Zuordnung geöffnet", await map.count());
  assert.equal(await map.count(), before ? 0 : 1);
  if (!before) {
    assert.equal(
      await map.getByLabel("Erste Zeile als Überschrift").isChecked(),
      false,
    );
    await map.getByRole("button", { name: "Diagramm erstellen" }).click();
    await pick("einheiten", "Liniendiagramm");
    await map.waitFor();
    await snap("Einheitenauswahl");
    assert.equal(
      (await map.locator("input[type=checkbox]:checked").count()) >= 1,
      true,
    );
    await map.getByRole("button", { name: "Diagramm erstellen" }).click();
  }
  if (!before) {
    const original = (await saved()).slides[1].items.find(
      (o) => o.chart?.source?.table === "einheiten",
    );
    assert.equal(original.chart.data[0][1], "Temperatur (°C)");
    const ed = obj(original.id);
    await ed.click();
    await btn("Diagrammdaten bearbeiten").click();
    assert.equal(await p.getByLabel("Formtyp", { exact: true }).count(), 0);
    await panel.getByRole("button", { name: "Datenzuordnung ändern" }).click();
    await map.getByLabel("Masse (g)", { exact: true }).check();
    assert.equal(
      await map.getByLabel("Temperatur (°C)", { exact: true }).isChecked(),
      false,
    );
    await map.getByRole("button", { name: "Zuordnung übernehmen" }).click();
    await panel.getByTitle("Datenbearbeitung schließen").click();
    const after = (await saved()).slides[1].items.find(
      (o) => o.id === original.id,
    );
    assert.deepEqual(after.chart.data, [
      ["Zeit (min)", "Masse (g)"],
      ["0", "3"],
      ["10", "5"],
    ]);
    assert.equal(after.x, original.x);
    await p.keyboard.press("Meta+z");
    const restored = (await saved()).slides[1].items.find(
      (o) => o.id === original.id,
    );
    assert.deepEqual(restored.chart, original.chart);
    console.log(
      "Nachträglicher Wechsel von °C zu g am selben Objekt, Daten, Position und Undo geprüft.",
    );
  }
  await thumb(2).click();
  const many = obj("viele"),
    small = imported;
  const colors = await many
    .locator("[data-series]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("fill")));
  const labels = await many.locator("text title").allTextContents();
  console.log(
    "090-12 Eingelesene Maße",
    small,
    "090-16 Farben",
    new Set(colors).size,
    "Legende",
    labels,
  );
  assert.equal(small[0] < 220, before);
  assert.equal(new Set(colors).size === 7, !before);
  if (!before) {
    assert.ok(colors.every((_, i) => labels.includes("Reihe " + (i + 1))));
    assert.equal(await many.locator("[data-zero]").count(), 1);
  }
  await snap("Legende");
  if (!before) {
    for (const [w, h] of [
      [1024, 640],
      [1280, 718],
    ]) {
      await app.evaluate(
        ({ BrowserWindow }, s) =>
          BrowserWindow.getAllWindows()[0].setContentSize(...s),
        [w, h],
      );
      await p.waitForTimeout(180);
      assert.ok(
        await many.locator("svg[data-chart-type]").evaluate((svg) => {
          const frame = svg.getBoundingClientRect();
          return (
            [...svg.querySelectorAll("[data-legend] text")].length === 7 &&
            [...svg.querySelectorAll("[data-legend] text")].every((e) => {
              const b = e.getBoundingClientRect();
              return (
                b.width > 0 &&
                b.height > 0 &&
                b.right <= frame.right + 0.2 &&
                b.bottom <= frame.bottom + 0.2
              );
            })
          );
        }),
      );
      await snap("Legende-" + w);
    }
    console.log(
      "Sieben beschriftete Legendeneinträge vollständig im nativen SVG bei 1024 × 640 und 1280 × 718 Fensterpunkten.",
    );
  }
  if (end) await end();
  if (!before) {
    await p.evaluate(() => window.folioFlushForClose());
    await p.reload();
    await thumb(2).click();
    await many.waitFor();
    const pdf = join(prof, "Messlabor.pdf");
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, pdf);
    await p.getByTitle("Mehr", { exact: true }).click();
    await btn("PDF exportieren").click();
    await btn("Exportieren").click();
    for (let i = 0; i < 80; i++) {
      if (
        await readFile(pdf).then(
          () => true,
          () => false,
        )
      )
        break;
      await p.waitForTimeout(100);
    }
    await writeFile(join(out, "Messlabor.pdf"), await readFile(pdf));
    const txt = execFileSync(
      "python3",
      [
        "-c",
        "import sys,pymupdf;d=pymupdf.open(sys.argv[1]);p=d[2];s=p.get_text();print(s);assert all('Reihe '+str(i) in s for i in range(1,8)) and len(p.get_drawings())>7 and not p.get_images()",
        pdf,
      ],
      { encoding: "utf8" },
    );
    console.log("PDF mit sieben Textlegenden und Vektorpfaden", txt);
    await thumb(3).click();
    const photo = obj("altbild"),
      img = photo.locator("img");
    const persisted = async () => {
        const d = await saved();
        return [d.slides[3].items[0], d.media.testbild];
      },
      init = await persisted();
    const fit = () => img.evaluate((e) => e.style.objectFit);
    await photo.dblclick();
    assert.equal(await fit(), "contain");
    await p.getByTitle("Zuschnitt beenden").click();
    assert.equal(await fit(), "contain");
    assert.deepEqual(await persisted(), init);
    await photo.dblclick();
    const pt = await xy(photo);
    await p.mouse.move(pt.x, pt.y);
    await p.mouse.down();
    await p.mouse.move(pt.x + 30, pt.y, { steps: 6 });
    await p.mouse.up();
    assert.equal(await fit(), "cover");
    await p.getByTitle("Zuschnitt beenden").click();
    const crop = await persisted();
    assert.equal(crop[1], init[1]);
    await p.keyboard.press("Meta+z");
    assert.deepEqual(await persisted(), init);
    await p.keyboard.press("Meta+Shift+z");
    assert.deepEqual(await persisted(), crop);
    await snap("Bildzuschnitt");
    console.log(
      "Breites Bestandsbild: unveränderter Zuschnitt vor/während/nach Bearbeitung; Verschieben, Undo/Redo und identische Bilddaten.",
    );
    const mixed = obj("gemischt"),
      legend = mixed.locator("[data-legend] text title");
    assert.deepEqual(await legend.allTextContents(), ["Temperatur (°C)"]);
    await mixed.dblclick();
    await panel.getByLabel("Einheit der Wertachse").selectOption("g");
    await panel.getByTitle("Datenbearbeitung schließen").click();
    assert.deepEqual(await legend.allTextContents(), ["Masse (g)"]);
    assert.equal(await mixed.locator("[data-series]").count(), 1);
    await snap("Gefilterte-Legende");
    console.log(
      "Direkter gemischter Datensatz: Wechsel von °C zu g, eine dargestellte Reihe, ihr Name bleibt in der Legende sichtbar.",
    );
    const menu = async (name) => {
      const box = p.getByRole("menu", { name, exact: true });
      await box.waitFor();
      assert.ok(
        await box.evaluate((e) => {
          const b = e.getBoundingClientRect();
          return (
            b.x >= 0 &&
            b.y >= 0 &&
            b.right <= innerWidth + 1 &&
            b.bottom <= innerHeight + 1 &&
            e.contains(
              document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
            )
          );
        }),
      );
      await p.keyboard.press("Escape");
    };
    await btn("Materialbibliothek").click();
    await p.getByTitle("Projektaktionen").first().click();
    await menu("Projektaktionen");
    await p.keyboard.press("Escape");
    if ((await btn("Live präsentieren").count()) === 0)
      await p
        .getByRole("button", { name: /^Schließen|Bibliothek schließen/ })
        .first()
        .click();
    await btn("Live präsentieren").click();
    await p
      .locator(".studio.live")
      .or(p.getByRole("dialog", { name: "Lesbarkeit vor dem Start" }))
      .first()
      .waitFor();
    if (await btn("Trotzdem präsentieren").isVisible())
      await btn("Trotzdem präsentieren").click();
    await p.locator(".studio.live").waitFor();
    await p.keyboard.press("t");
    await p.getByTitle("Dateiausgabe", { exact: true }).waitFor();
    await p.getByTitle("Dateiausgabe", { exact: true }).click();
    await menu("Dateiausgabe");
    console.log(
      "Bibliotheks- und Live-Dateimenü vollständig im Fenster und mit Escape geschlossen.",
    );
  }
} finally {
  await app.close();
  await rm(prof, { recursive: true, force: true });
}
