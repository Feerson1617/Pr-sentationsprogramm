// Run the same UI actions on the archived 0.8.0 and the candidate native Mac bundle.
import assert from "node:assert/strict";
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { blank, item } from "../src/model.ts";
import { makeTable } from "../src/table.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";
const [bundle, phase = "nachher", only] = process.argv.slice(2);
if (!bundle) throw Error("Folio.app als erstes Argument angeben");
const before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE ?? join("evidence/runde081", phase));
await mkdir(out, { recursive: true });
for (const name of [
  "Griff",
  "Struktur",
  "Auswahl",
  "Verteilen",
  ...(before ? [] : ["Folienrand"]),
].filter((x) => !only || x === only)) {
  const temp = await mkdtemp(join(tmpdir(), "folio-081-")),
    root = join(temp, "Material"),
    profile = join(temp, "Profil");
  await mkdir(root);
  await mkdir(profile);
  const doc = blank("Tabellenprüfung · " + name);
  const it = item("table", {
    x: 140,
    y: 145,
    ...(name === "Struktur"
      ? { h: 120, table: makeTable(1, 3) }
      : name === "Verteilen"
        ? { table: makeTable(2, 6) }
        : {}),
  });
  if (name === "Folienrand")
    Object.assign(it, {
      x: 20,
      y: 25,
      w: 148,
      h: 94,
      rotation: 18,
      table: makeTable(2, 3),
    });
  if (name === "Verteilen") it.table.cols.fill(0.1);
  it.table.cells[0][0].text = "Unterricht";
  doc.slides[0].items = [it];
  await writeFile(join(root, "Prüfung.folio"), JSON.stringify(doc));
  await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
  const app = await _electron.launch({
    executablePath: join(resolve(bundle), "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  try {
    console.log(
      name,
      await app.evaluate(({ app }) => [app.getVersion(), app.getAppPath()]),
    );
    const p = await app.firstWindow(),
      paper = p.locator(".paper"),
      grid = paper.locator(".folio-table");
    p.setDefaultTimeout(7500);
    await paper.waitFor();
    await grid.waitFor();
    const cell = (y, x) => grid.locator('[data-cell="' + y + "-" + x + '"]'),
      btn = (n) => p.getByRole("button", { name: n, exact: true });
    const rect = async () =>
      grid.evaluate((el) => ({
        w: el.offsetWidth,
        h: el.offsetHeight,
        cols: getComputedStyle(el)
          .gridTemplateColumns.split(" ")
          .map(parseFloat),
        rows: getComputedStyle(el).gridTemplateRows.split(" ").map(parseFloat),
      }));
    const shot = () => nativeScreenshot(app, join(out, name + ".png"));
    const focus = () =>
      p.evaluate(() => document.activeElement?.getAttribute("data-cell"));
    const flush = () => p.evaluate(() => window.folioFlushForClose());
    await cell(0, 0).click();
    if (name === "Folienrand") {
      const n = () => grid.getByRole("cell").count(),
        k = await n();
      await btn("Spalte an Position 2 einfügen").click();
      assert.equal(await n(), k + 2);
      await btn("Spalte 2 auswählen").click();
      await btn("Löschen").click();
      assert.equal(await n(), k);
      await btn("Zeile an Position 2 einfügen").click();
      await btn("Zeile 2 auswählen").click();
      await btn("Löschen").click();
      assert.equal(await n(), k);
      await shot();
      console.log(
        "PASS Kleine, um 18° gedrehte Tabelle am oberen linken Rand. Einfügen je ein Klick, Löschen je zwei.",
      );
    } else if (name === "Griff") {
      const b = await paper.locator("[data-grip=e]").boundingBox(),
        outer = await grid.boundingBox();
      const x = b.x + b.width / 2,
        y = b.y + b.height / 2,
        cdp = await p.context().newCDPSession(p);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 9 }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - outer.width + 2, y, id: 9 }],
      });
      const preview = await rect();
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      const actual = await rect();
      console.log({ preview, actual });
      assert.deepEqual(actual, preview);
      await shot();
      assert.ok(
        before
          ? Math.min(...actual.cols) < 1
          : Math.min(...actual.cols) >= 27.98,
      );
    } else if (name === "Struktur") {
      // The top insertion point stays on the slide even when the table grows below it.
      await p.getByText("Tabellenmaße", { exact: true }).click();
      const add = btn("Zeile +");
      for (let i = 1; i < 64; i++) {
        await add.click();
        await cell(i, 0).waitFor({ state: "attached" });
      }
      const v = await rect();
      console.log(
        "64 Zeilen, Rahmenhöhe",
        v.h,
        "kleinste Zellhöhe",
        Math.min(...v.rows),
      );
      await shot();
      assert.ok(
        before ? Math.min(...v.rows) < 1 : Math.min(...v.rows) >= 19.98,
      );
      if (!before) {
        await cell(63, 0).click();
        assert.ok(
          await paper
            .locator(".scroll-table")
            .evaluate((el) => el.scrollTop > 0),
        );
      }
      assert.ok(await flush());
    } else if (name === "Auswahl") {
      await btn("Spalte an Position 4 einfügen").click();
      const first = await focus();
      await p.keyboard.press("Meta+z");
      const count = await grid.locator(".current").count(),
        undoFocus = await focus();
      await p.keyboard.press("Meta+Shift+z");
      console.log(
        "Fokus nach Einfügen/Undo/Redo",
        first,
        undoFocus,
        await focus(),
        "markierte Zellen nach Undo",
        count,
      );
      if (before) assert.equal(count, 0);
      else {
        assert.equal(first, "0-3");
        assert.ok(count > 0);
        assert.equal(undoFocus, "0-2");
        assert.ok(await focus());
      }
      await btn("Spalte 4 auswählen").click();
      await btn("Löschen").click();
      if (!before) {
        assert.equal(await focus(), "0-2");
        await p.keyboard.press("Meta+z");
        assert.ok(await focus());
        await p.keyboard.press("Meta+Shift+z");
        assert.ok(await focus());
      }
      await btn("Live präsentieren").click();
      await cell(0, 0).dblclick();
      await p.getByLabel("Zelltext", { exact: true }).fill("Spontane Antwort");
      await paper.click({ position: { x: 16, y: 16 } });
      await p.waitForTimeout(100);
      const tools = await paper.locator(".table-edges").count();
      console.log(
        "Live nach Außenklick",
        tools,
        "Werkzeugränder",
        await cell(0, 0).innerText(),
      );
      await shot();
      assert.equal(tools, before ? 1 : 0);
      assert.equal(await cell(0, 0).innerText(), "Spontane Antwort");
    } else {
      await btn("Spalte 1 auswählen").click();
      await p.keyboard.press("Escape");
      await btn("Spalte 6 auswählen").click({ modifiers: ["Shift"] });
      await btn("Gleichmäßig verteilen").click();
      const saved = await flush();
      console.log("Speichern nach Verteilen", saved);
      await shot();
      assert.equal(saved, !before);
      if (!before) {
        await p.getByTitle("Mehr", { exact: true }).click();
        assert.ok(await btn("Rückgängig").isDisabled());
      }
    }
  } finally {
    if (!app.process().killed) app.process().kill("SIGTERM");
    await app.close().catch(() => {});
    await rm(temp, { recursive: true, force: true });
  }
}
