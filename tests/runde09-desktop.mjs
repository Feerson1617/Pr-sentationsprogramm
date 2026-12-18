import { recordWindow } from "./record-window.mjs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { blank, item, slide } from "../src/model.ts";
import { makeTable } from "../src/table.ts";

const [phase = "A", bundle] = process.argv.slice(2);
const top = await mkdtemp(join(tmpdir(), "folio-runde09-")),
  root = join(top, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde09", phase);
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(top, "material.json"), JSON.stringify({ root }));
const doc = blank("Versuch"),
  first = doc.slides[0],
  table = makeTable(4, 3);
[
  ["Zeit (min)", "Probe A (°C)", "Probe B (°C)"],
  ["0", "-2", "0"],
  ["1,5", "3", ""],
  ["10", "5", "7"],
].forEach((row, r) => row.forEach((v, c) => (table.cells[r][c].text = v)));
first.items = [
  item("shape", {
    id: "form",
    x: 40,
    y: 40,
    w: 260,
    h: 90,
    size: 20,
    html: "Arbeitsauftrag",
  }),
  item("table", {
    id: "quelle",
    x: 48,
    y: 210,
    w: 490,
    h: 230,
    size: 19,
    table,
  }),
];
if (phase === "A")
  first.items.push(
    item("text", {
      id: "lang",
      x: 680,
      y: 80,
      w: 110,
      h: 38,
      size: 28,
      html: "Mehrere längere Wörter auf vier Zeilen",
    }),
  );
if (phase === "Daten") {
  first.items[1].x = 780;
  first.items[1].y = 460;
}
if (phase === "B") {
  doc.media.bilddaten =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jN1kAAAAASUVORK5CYII=";
  first.items.push(
    item("image", {
      asset: "bilddaten",
      id: "foto",
      x: 600,
      y: 180,
      w: 460,
      h: 280,
      fit: "contain",
    }),
  );
}
doc.slides.push(slide("Weiter"));
await writeFile(join(root, "Versuch.folio"), JSON.stringify(doc));
const app = await _electron.launch({
  executablePath: bundle
    ? resolve(bundle, "Contents/MacOS/Folio")
    : resolve(
        "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron",
      ),
  args: ["--user-data-dir=" + top, ...(bundle ? [] : ["."])],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const obj = (id) => p.locator('.paper [data-item="' + id + '"]'),
    cell = (r, c) => obj("quelle").locator('[data-cell="' + r + "-" + c + '"]'),
    btn = (name) => p.getByRole("button", { name, exact: true });
  await obj("form").waitFor();
  if (phase === "A") {
    await obj("lang").getByLabel("Textfeld gekürzt").waitFor();
    await btn("Live präsentieren").click();
    const dialog = p.getByRole("dialog", { name: "Lesbarkeit vor dem Start" });
    assert.match(await dialog.innerText(), /Textfeld abgeschnitten/);
    await btn("Trotzdem präsentieren").click();
    await p.locator(".studio.live").waitFor();
    assert.equal(await obj("lang").locator(".label-overflow").count(), 0);
    await obj("form").click();
    await p.keyboard.press("ArrowRight");
    await obj("form").waitFor({ state: "detached" });
    await p.keyboard.press("PageUp");
    await obj("form").waitFor();
    await p.keyboard.press("t");
    await obj("form").click();
    const pos = () =>
      obj("form").evaluate((e) => [
        parseFloat(e.style.left),
        parseFloat(e.style.top),
      ]);
    const [x, y] = await pos();
    for (const [key, dx, dy] of [
      ["ArrowRight", 1, 0],
      ["ArrowDown", 1, 1],
      ["ArrowLeft", 0, 1],
      ["ArrowUp", 0, 0],
    ]) {
      await p.keyboard.press(key);
      assert.deepEqual(await pos(), [x + dx, y + dy]);
    }
    await p.keyboard.press("t");
    await cell(1, 1).click();
    for (const [key, r, c] of [
      ["ArrowRight", 1, 2],
      ["ArrowDown", 2, 2],
      ["ArrowLeft", 2, 1],
      ["ArrowUp", 1, 1],
    ]) {
      await p.keyboard.press(key);
      await p.waitForFunction(
        (k) => document.activeElement?.getAttribute("data-cell") === k,
        r + "-" + c,
      );
    }
    await p.keyboard.press("PageDown");
    await obj("form").waitFor({ state: "detached" });
    console.log(
      "PASS Textfeldüberlauf mit Vorwarnung und sauberem Live. Alle vier Pfeile an Objekt und Zelle. Bild-ab und saubere Pfeilnavigation.",
    );
  }
  if (phase === "Prototyp") {
    await btn("Live präsentieren").click();
    await cell(1, 1).click();
    await btn("Diagramm aus Tabelle").click();
    await p.getByTitle("Liniendiagramm").click();
    const art = p.locator(".paper [data-kind=chart] svg");
    await art.waitFor();
    const before = await art.evaluate(
      (e) =>
        e.querySelector("[data-series] path")?.getAttribute("d") ??
        e.querySelector("polyline")?.getAttribute("points"),
    );
    await cell(2, 1).dblclick();
    await cell(2, 1).locator("textarea").fill("-8");
    await p.keyboard.press("Enter");
    await p.waitForFunction((old) => {
      const svg = document.querySelector(".paper [data-kind=chart] svg"),
        d =
          svg?.querySelector("[data-series] path")?.getAttribute("d") ??
          svg?.querySelector("polyline")?.getAttribute("points");
      return !!d && d !== old;
    }, before);
    await p.screenshot({ path: join(out, "Tabellenverbindung.png") });
    console.log(
      "PASS Zwei Klicks ab aktiver Tabelle, ohne Live-Werkzeuge. Korrigierter Quellwert ändert Linienkoordinaten unmittelbar.",
    );
  }
  if (phase === "Daten") {
    await p.getByTitle("Diagramm hinzufügen").click();
    await p.getByTitle("Balkendiagramm", { exact: true }).click();
    const panel = p.getByRole("menu", { name: "Diagrammdaten" }),
      field = panel.getByLabel("Überschrift, Spalte 1", { exact: true });
    await field.waitFor();
    const plot = p.locator(".paper [data-kind=chart] svg[data-chart-type]");
    assert.equal(await plot.locator("[data-series] rect").count(), 0);
    await field.evaluate((el) => {
      const d = new DataTransfer();
      d.setData(
        "text/plain",
        "Versuchsbedingung\tLänge (mm)\nKategorie mit sehr langem Namen\t-3,5\nVergleich\t0\nProbe\t2.25",
      );
      el.dispatchEvent(
        new ClipboardEvent("paste", { bubbles: true, clipboardData: d }),
      );
    });
    assert.equal(await plot.locator("[data-series] rect").count(), 3);
    await panel.getByLabel("Messzeile 1, Spalte 2").fill("3x");
    await p.waitForFunction(() =>
      document.querySelector(".chart-grid [aria-invalid=true]"),
    );
    assert.equal(await plot.locator("[data-series] rect").count(), 2);
    await panel.getByLabel("Messzeile 1, Spalte 2").fill("-3,5");
    await panel.getByLabel("Diagrammtyp").selectOption("column");
    await panel.getByTitle("Messzeile hinzufügen").click();
    await panel.getByLabel("Messzeile 4, Spalte 2").fill("8");
    await panel.getByTitle("Messzeile entfernen").click();
    assert.equal(await plot.locator("[data-series] rect").count(), 3);
    await p.screenshot({ path: join(out, "Direkte-Dateneingabe.png") });
    await p.keyboard.press("Escape");
    await p.keyboard.press("Meta+z");
    await p.keyboard.press("Meta+Shift+z");
    // Use actual touch events on an edge table. Compare the available four target boxes with a radial layout of the same size.
    await btn("Live präsentieren").click();
    await p.locator(".studio.live").waitFor();
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 3,
    });
    const tap = async (l) => {
      const b = await l.boundingBox(),
        x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    };
    await tap(cell(1, 1));
    const trigger = btn("Diagramm aus Tabelle");
    await tap(trigger);
    const box = p.getByRole("menu", { name: "Diagrammtyp wählen" });
    await box.waitFor();
    console.log(
      "Touch-Trefferflächen und Testvergleich Raster / Kreis",
      await box.evaluate((el) => {
        const rect = el.getBoundingClientRect(),
          targets = [...el.querySelectorAll("button")].map((b) =>
            b.getBoundingClientRect(),
          );
        const w = Math.min(...targets.map((b) => b.width)),
          h = Math.min(...targets.map((b) => b.height));
        const radius = Math.max(w, h) / Math.sqrt(2);
        const radial = document.createElement("div");
        Object.assign(radial.style, {
          position: "fixed",
          background: "white",
          zIndex: 999,
          width: 2 * radius + w + "px",
          height: 2 * radius + h + "px",
          left:
            Math.max(3, Math.min(innerWidth - 2 * radius - w - 3, rect.x)) +
            "px",
          top:
            Math.max(3, Math.min(innerHeight - 2 * radius - h - 3, rect.y)) +
            "px",
        });
        const parent = document.fullscreenElement ?? document.body;
        parent.append(radial);
        const clones = Array.from(el.querySelectorAll("button"), (b, i) => {
          const copy = b.cloneNode(true),
            a = (i * Math.PI) / 2;
          Object.assign(copy.style, {
            position: "absolute",
            width: w + "px",
            height: h + "px",
            left: radius * (1 + Math.cos(a)) + "px",
            top: radius * (1 + Math.sin(a)) + "px",
          });
          radial.append(copy);
          return copy;
        });
        const round = radial.getBoundingClientRect();
        const hit = clones.every((button) => {
          const b = button.getBoundingClientRect();
          return button.contains(
            document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
          );
        });
        radial.remove();
        if (!hit) throw Error("Radialer Testaufbau verdeckt");
        return {
          raster: [Math.round(rect.width), Math.round(rect.height)],
          treffer: [Math.round(w), Math.round(h)],
          kreisMitGleichenZielen: [
            Math.round(round.width),
            Math.round(round.height),
          ],
          alleErreichbar: targets.every((b) =>
            el.contains(
              document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
            ),
          ),
        };
      }),
    );
    await tap(box.getByTitle("Punktdiagramm"));
    await p.locator(".paper [data-chart-type=scatter]").waitFor();
    console.log(
      "PASS Eigenständige Dateneingabe, Einfügen, Kategorien, leere und ungültige Werte, beide Balkenrichtungen, Hinzufügen/Entfernen und Zwei-Tipp-Erstellung.",
    );
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    await cdp.detach();
    await cell(0, 0).click();
    await p.keyboard.down("Shift");
    await cell(2, 2).click();
    await p.keyboard.up("Shift");
    await trigger.click();
    await p.getByTitle("Liniendiagramm", { exact: true }).click();
    await p.locator(".paper [data-chart-type=line]").waitFor();
    await cell(1, 0).click();
    await p.keyboard.down("Shift");
    await cell(3, 2).click();
    await p.keyboard.up("Shift");
    await trigger.click();
    await p.getByTitle("Punktdiagramm", { exact: true }).click();
    const mapping = p.getByRole("menu", { name: "Daten zuordnen" });
    await mapping.waitFor();
    await mapping.getByRole("button", { name: "Diagramm erstellen" }).click();
    console.log(
      "PASS Teilbereich mit Überschriften direkt erzeugt; bei drei numerischen Spalten ohne Überschrift kompakte Zuordnung im Live-Modus.",
    );
  }
  if (phase === "Quellen") {
    const state = async () =>
      p.evaluate(async () => {
        if (!(await window.folioFlushForClose())) throw Error("Speicherung");
        const w = (await window.folioDesktop.open()).workspace;
        return w.entries.find((e) => e.doc.id === w.active).doc.slides[0].items;
      });
    await cell(1, 1).click();
    await btn("Diagramm aus Tabelle").click();
    await p.getByTitle("Liniendiagramm", { exact: true }).click();
    const art = p.locator(".paper [data-kind=chart]").first();
    await art.waitFor();
    const before = (await state()).find((i) => i.kind === "chart");
    await cell(2, 1).click();
    await art.click({ modifiers: ["Shift"] });
    await p.keyboard.press("Meta+g");
    await p.keyboard.press("Meta+d");
    await p.waitForFunction(
      () => document.querySelectorAll(".paper [data-kind=chart]").length === 2,
    );
    const all = await state(),
      copy = all.find((i) => i.chart && i.id !== before.id),
      source = all.find((i) => i.id === copy.chart.source.table);
    assert.ok(
      source.kind === "table" &&
        source.id !== "quelle" &&
        source.group &&
        source.group === copy.group,
    );
    await p.keyboard.press("Meta+z");
    await p.keyboard.press("Meta+z");
    await obj("quelle").locator(".app-grip").click();
    await p.locator(".paper").focus();
    await p.keyboard.press("Delete");
    await obj("quelle").waitFor({ state: "detached" });
    const detached = (await state()).find((i) => i.chart);
    assert.equal(detached.chart.source.table, "quelle");
    assert.equal(detached.chart.sourceMissing,true);
    assert.ok(detached.chart.data.flat().every(cell=>cell===""));
    await p.keyboard.press("Meta+z");
    await obj("quelle").waitFor();
    assert.equal(
      (await state()).find((i) => i.chart).chart.source.table,
      "quelle",
    );
    await art.click({ button: "right" });
    await btn("Verbindung zur Tabelle lösen").click();
    await btn("Momentaufnahme erstellen").click();
    assert.deepEqual((await state()).find(i=>i.chart).chart.data,before.chart.data);
    assert.equal((await state()).find((i) => i.chart).chart.source, undefined);
    await p.keyboard.press("Meta+z");
    assert.equal(
      (await state()).find((i) => i.chart).chart.source.table,
      "quelle",
    );
    console.log(
      "PASS Gemeinsame Gruppe dupliziert und auf Quellkopie gebunden. Fehlende Quelle leert das Diagramm. Bewusste Momentaufnahme bewahrt alle Daten. Undo stellt Verknüpfungen wieder her.",
    );
  }
  if (phase === "C") {
    const art = () => p.locator(".paper [data-kind=chart]").first(),
      svg = () => art().locator("svg[data-chart-type]"),
      panel = p.getByRole("menu", { name: "Diagrammdaten" });
    const pause = () => p.waitForTimeout(780),
      val = async (r, c, v) => {
        await cell(r, c).dblclick();
        await cell(r, c).locator("textarea").fill(v);
        await p.keyboard.press("Enter");
        await pause();
      };
    const shot = async (n) => p.screenshot({ path: join(out, n + ".png") });
    const end = await recordWindow(app, join(out, "Unterricht.webm"));
    await pause();
    await btn("Live präsentieren").click();
    await p.locator(".studio.live").waitFor();
    await pause();
    await cell(2, 2).click();
    await val(2, 2, "1,5");
    await btn("Diagramm aus Tabelle").click();
    await shot("Schnellauswahl");
    await pause();
    await p.getByTitle("Liniendiagramm", { exact: true }).click();
    await svg().waitFor();
    await pause();
    assert.equal(await svg().locator("[data-series='1'] circle").count(), 3);
    const points = svg().locator("[data-series='0'] circle"),
      xs = await points.evaluateAll((els) =>
        els.map((e) => +e.getAttribute("cx")),
      );
    assert.ok(Math.abs((xs[1] - xs[0]) / (xs[2] - xs[0]) - 0.15) < 1e-8);
    await cell(3, 1).click();
    await btn("Zeile an Position 5 einfügen").click();
    await val(4, 0, "14");
    await val(4, 1, "8,5");
    await val(4, 2, "-1");
    assert.equal(await points.count(), 4);
    await shot("Live-Messwerte");
    await btn("Werkzeuge einblenden").click();
    await art().click();
    const drag = async (l, dx, dy) => {
      const b = await l.boundingBox(),
        x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx, y + dy, { steps: 10 });
      await p.mouse.up();
      await pause();
    };
    const geom = () =>
      art().evaluate((e) => [e.style.left, parseFloat(e.style.width)]);
    const g0 = await geom();
    // Keep the resize handle clear of the expanded live insert palette.
    await drag(art(), -72, -28);
    const grip = p.locator('.paper [data-grip="se"]');
    assert.ok(await grip.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), "Griff muss frei erreichbar sein");
    await drag(grip, 28, 12);
    const g1 = await geom();
    assert.notEqual(g0[0], g1[0]);
    assert.ok(g1[1] > g0[1]);
    await art().click({button:"right"});
    await btn("Diagrammdaten bearbeiten").click();
    await pause();
    await panel.getByLabel("Diagrammtyp").selectOption("scatter");
    await panel.getByLabel("Titel", { exact: true }).fill("Temperaturverlauf");
    await panel.getByTitle("Datenbearbeitung schließen").click();
    assert.equal(await svg().locator("[data-series] path").count(), 0);
    await btn("Werkzeuge ausblenden").click();
    await val(4, 1, "offen");
    assert.equal(await points.count(), 3);
    await val(4, 1, "9.5");
    assert.equal(await points.count(), 4);
    await p.keyboard.press("Meta+z");
    await pause();
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.paper [data-series="0"] circle').length ===
        3,
    );
    await p.keyboard.press("Meta+Shift+z");
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.paper [data-series="0"] circle').length ===
        4,
    );
    await shot("Punktdiagramm");
    await pause();
    await p.keyboard.press("PageDown");
    await pause();
    await obj("quelle").waitFor({ state: "detached" });
    await pause();
    await p.keyboard.press("Escape");
    await pause();
    await btn("Als Unterrichtsfassung speichern").click();
    await pause();
    await btn("Speichern").click();
    await p.locator(".studio.editor").waitFor();
    await pause();
    await end();
    console.log(
      "PASS Unterrichtsablauf aufgezeichnet, zwei Klicks, Live-Verknüpfung, neue Zeile, richtige X-Abstände, Verschieben, Vergrößern, Wechsel, Lücke und Korrektur, Undo/Redo, Weiterblättern und Unterrichtskopie.",
    );
    await p.evaluate(() => window.folioFlushForClose());
    const path = join(top, "Diagramm.pdf");
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, path);
    // Re-open the saved lesson from its isolated on-disk library after a renderer restart.
    await p.reload();
    await p.locator(".studio.editor").waitFor();
    await p
      .getByRole("button", { name: "Materialbibliothek", exact: true })
      .click();
    await p
      .getByRole("dialog", { name: "Materialbibliothek" })
      .getByRole("button", {
        name: /^Versuch – Unterrichtsfassung.* öffnen$/,
        exact: true,
      })
      .click();
    if (!(await art().count()))
      await p
        .getByTitle(/Folie 1 ·/)
        .first()
        .click();
    await svg().waitFor();
    assert.equal(await points.count(), 4);
    await p.getByTitle("Mehr", { exact: true }).click();
    await btn("PDF exportieren").click();
    await btn("Exportieren").click();
    for (let i = 0; i < 80; i++) {
      if (
        await readFile(path).then(
          () => true,
          () => false,
        )
      )
        break;
      await p.waitForTimeout(150);
    }
    await writeFile(join(out, "Diagramm.pdf"), await readFile(path));
    const inspect = execFileSync(
      "python3",
      [
        "-c",
        "import sys,pymupdf; d=pymupdf.open(sys.argv[1]); p=d[0]; print(p.get_text()); assert 'Temperaturverlauf' in p.get_text() and len(p.get_drawings())>6 and not p.get_images()",
        path,
      ],
      { encoding: "utf8" },
    );
    console.log(
      "PASS PDF mit Vektorpfaden und durchsuchbarem Titel",
      inspect.trim(),
    );
  }
  if (phase === "B") {
    const resize = async (w, h) => {
      await app.evaluate(
        ({ BrowserWindow }, s) =>
          BrowserWindow.getAllWindows()[0].setContentSize(...s),
        [w, h],
      );
      await p.waitForTimeout(100);
    };
    const inside = async () => {
      await p.waitForFunction(() => {
        const el = document.querySelector(".floating");
        if (!el) return false;
        const b = el.getBoundingClientRect();
        return (
          b.left >= 0 &&
          b.top >= 0 &&
          b.right <= innerWidth + 1 &&
          b.bottom <= innerHeight + 1 &&
          el.contains(
            document.elementFromPoint(
              b.left + b.width / 2,
              b.top + b.height / 2,
            ),
          )
        );
      });
    };
    await resize(1060, 670);
    await p.getByTitle("Form hinzufügen", { exact: true }).click();
    await inside();
    await resize(880, 580);
    if (!(await p.locator(".floating").count())) {
      await p.getByTitle("Seitenleiste einblenden").click();
      await p.getByTitle("Form hinzufügen", { exact: true }).click();
    }
    await inside();
    await p.screenshot({ path: join(out, "Formenmenü.png") });
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".floating").count(), 0);
    await p.getByTitle("Mehr", { exact: true }).click();
    await inside();
    const bg = await p.locator(".paper").boundingBox();
    await p.mouse.click(bg.x + bg.width * 0.45, bg.y + bg.height * 0.88);
    await p.locator(".main-menu").waitFor({ state: "detached" });
    await resize(1280, 790);
    await obj("form").click({ button: "right" });
    await inside();
    await p.keyboard.press("Escape");
    await resize(1280, 790);
    await obj("foto").dblclick();
    await p.getByTitle("Bildausschnitt vergrößern").click();
    const b = await obj("foto").boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width / 2 - 35, b.y + b.height / 2 + 12, {
      steps: 10,
    });
    await p.mouse.up();
    await p.screenshot({ path: join(out, "Bildzuschnitt.png") });
    await p.getByTitle("Zuschnitt beenden").click();
    const img = obj("foto").locator("img");
    assert.equal(await img.evaluate((e) => e.style.objectFit), "cover");
    assert.notEqual(
      await img.evaluate((e) => e.style.objectPosition),
      "50% 50%",
    );
    assert.equal(await img.evaluate((e) => e.style.width), "125%");
    await obj("foto").dblclick();
    await p.getByTitle("Ganzes Bild einpassen").click();
    assert.equal(await img.evaluate((e) => e.style.objectFit), "contain");
    assert.equal(await p.getByLabel("Horizontaler Bildausschnitt").count(), 0);
    console.log(
      "PASS Formenmenü, Größenwechsel, Außenklick, Kontextmenü, direkter Bildzoom, Zugbewegung und verlustfreies Einpassen.",
    );
  }
} finally {
  await app.close();
  await rm(top, { recursive: true, force: true });
}
