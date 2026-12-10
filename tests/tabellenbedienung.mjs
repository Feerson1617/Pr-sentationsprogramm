import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { record } from "./record.mjs";
import { nativeScreenshot } from "./native-screenshot.mjs";
import assert from "node:assert/strict";
const home = await mkdtemp(join(tmpdir(), "folio-tabelle-")),
  root = join(home, "Material"),
  out = "evidence/runde08";
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(home, "material.json"), JSON.stringify({ root }));
await writeFile(
  join(root, "Unterricht.folio"),
  JSON.stringify({
    id: "messung",
    version: 2,
    name: "Messprotokoll",
    width: 1280,
    height: 720,
    media: {},
    slides: [
      { id: "start", name: "Messreihe", notes: "", bg: "#faf7ef", items: [] },
    ],
  }),
);
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: ["--user-data-dir=" + home, process.env.FOLIO_APP_PATH || "."],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(11000);
  await p.setViewportSize(
    await app.evaluate(({ BrowserWindow }) => {
      const { width, height } =
        BrowserWindow.getAllWindows()[0].getContentBounds();
      return { width, height };
    }),
  );
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true),
    );
  const paper = p.locator(".paper"),
    btn = (name) => p.getByRole("button", { name, exact: true }),
    cell = (r, c) => paper.locator('[data-cell="' + r + "-" + c + '"]'),
    cmd = process.platform === "darwin" ? "Meta" : "Control";
  await paper.waitFor();
  await p.evaluate(() => {
    window.inputProof = { clicks: 0, downs: 0, ups: 0 };
    for (const [evt, name] of [
      ["click", "clicks"],
      ["pointerdown", "downs"],
      ["pointerup", "ups"],
    ])
      document.addEventListener(
        evt,
        (e) => {
          if (e.isTrusted) window.inputProof[name]++;
        },
        true,
      );
  });
  const count = () => p.evaluate(() => ({ ...window.inputProof }));
  const measure = async (name, expected, fn) => {
    const a = await count();
    await fn();
    const b = await count();
    const clicks = b.clicks - a.clicks,
      downs = b.downs - a.downs,
      ups = b.ups - a.ups;
    console.log(name, JSON.stringify({ clicks, downs, ups }));
    if (expected !== "drag") assert.equal(clicks, expected, name);
    else {
      assert.equal(downs, 1);
      assert.equal(ups, 1);
    }
  };
  const data = () =>
    p.evaluate(async () => {
      if (!(await window.folioFlushForClose()))
        throw Error("Speichern fehlgeschlagen");
      const w = (await window.folioDesktop.open()).workspace;
      return (
        w.live?.doc ?? w.entries.find((e) => e.doc.id === w.active).doc
      ).slides[0].items.find((i) => i.kind === "table");
    });
  const snapshot = () =>
    paper
      .locator(".folio-table")
      .evaluate((el) => [
        el.style.gridTemplateColumns,
        el.style.gridTemplateRows,
        el.style.fontSize,
        el.offsetWidth,
        el.offsetHeight,
      ]);
  const cdp = await p.context().newCDPSession(p);
  const stop = await record(
    await p.context().newCDPSession(p),
    join(out, "Tabellenbedienung.webm"),
  );
  await measure("Standardtabelle anlegen", 1, () =>
    p.getByTitle("Tabelle hinzufügen").click(),
  );
  assert.equal((await data()).table.cells.length, 3);
  async function pull(axis, touch, delta) {
    // Isolate automated mouse capture from the Mac user's simultaneous physical pointer.
    if (!touch && process.platform === "darwin")
      await app.evaluate(({ BrowserWindow }) => {
        const win = BrowserWindow.getAllWindows()[0];
        win.webContents.setBackgroundThrottling(false);
        win.hide();
      });

    const loc = paper.locator(".table-divider." + axis).first();
    await loc.hover();
    const box = await loc.boundingBox(),
      x = box.x + box.width / 2,
      y = box.y + box.height / 2,
      dx = axis === "col" ? delta : 0,
      dy = axis === "row" ? delta : 0;
    const before = await snapshot(),
      model = await data();
    assert.equal(
      await loc.evaluate(
        (el, [x, y]) => el === document.elementFromPoint(x, y),
        [x, y],
      ),
      true,
      "Trennlinie ist verdeckt",
    );
    if (touch) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y, id: 9 }],
      });
      for (let i = 1; i <= 5; i++)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + (dx * i) / 5, y: y + (dy * i) / 5, id: 9 }],
        });
    } else {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx, y + dy, { steps: 5 });
    }
    await p.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(ok)),
        ),
    );
    const during = await snapshot();
    assert.notEqual(
      during[axis === "col" ? 0 : 1],
      before[axis === "col" ? 0 : 1],
    );
    assert.deepEqual(during.slice(2), before.slice(2));
    assert.deepEqual((await data()).table, model.table);
    if (touch)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    else await p.mouse.up();
    if (!touch && process.platform === "darwin")
      await app.evaluate(({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows()[0];
        w.showInactive();
      });
    assert.deepEqual(await snapshot(), during);
    const after = await data();
    assert.deepEqual(
      [after.w, after.h, after.size],
      [model.w, model.h, model.size],
    );
  }
  await measure("Spaltenbreite mit Maus", "drag", () => pull("col", false, 30));
  await measure("Zeilenhöhe mit Touch", "drag", () => pull("row", true, 19));
  await measure("Zeile zwischen bestehenden Zeilen einfügen", 1, () =>
    btn("Zeile an Position 2 einfügen").click(),
  );
  assert.equal((await data()).table.rows.length, 4);
  await measure("Spalte zwischen bestehenden Spalten einfügen", 1, () =>
    btn("Spalte an Position 2 einfügen").click(),
  );
  assert.equal((await data()).table.cols.length, 4);
  for (const [axis, label] of [
    ["rows", "Zeile"],
    ["cols", "Spalte"],
  ]) {
    await measure(label + " löschen", 2, async () => {
      await btn(label + " 2 auswählen").click();
      await p
        .getByRole("menu")
        .getByRole("button", { name: "Löschen", exact: true })
        .click();
    });
    assert.equal((await data()).table[axis].length, 3);
    await p.keyboard.press(cmd + "+z");
    assert.equal((await data()).table[axis].length, 4);
    await p.keyboard.press(cmd + "+Shift+z");
    assert.equal((await data()).table[axis].length, 3);
  }
  await cell(0, 0).click();
  await measure("Tippen in ausgewählter Zelle", 0, async () => {
    await p.keyboard.type("Messwert");
    await p.getByLabel("Zelltext", { exact: true }).press("Tab");
  });
  assert.equal((await data()).table.cells[0][0].text, "Messwert");
  assert.equal(
    await p.evaluate(() => document.activeElement.dataset.cell),
    "0-1",
  );
  await p.keyboard.press("Shift+Tab");
  await p.keyboard.press("ArrowDown");
  assert.equal(
    await p.evaluate(() => document.activeElement.dataset.cell),
    "1-0",
  );
  await measure("Zelltext per Doppelklick", 2, async () => {
    await cell(1, 0).dblclick();
    await p.getByLabel("Zelltext", { exact: true }).fill("Eisen");
    await p.keyboard.press("Enter");
  });
  await btn("Zeile 1 auswählen").click();
  await p.keyboard.press("Escape");
  await btn("Zeile 2 auswählen").click({ modifiers: ["Shift"] });
  await p.getByRole("menu").getByTitle("Zellhintergrund #d7e6d9").click();
  let t = (await data()).table;
  assert.ok(
    t.cells.slice(0, 2).every((row) => row.every((v) => v.fill === "#d7e6d9")),
  );
  assert.ok(!t.cells[2][0].fill);
  await btn("Zeile 1 auswählen").click();
  await p.keyboard.press("Escape");
  await btn("Zeile 2 auswählen").click({ modifiers: ["Shift"] });
  await btn("Gleichmäßig verteilen").click();
  t = (await data()).table;
  assert.equal(t.rows[0], t.rows[1]);
  await btn("Zeile 2 auswählen").click();
  await p
    .getByRole("menu")
    .getByRole("button", { name: "Duplizieren", exact: true })
    .click();
  t = (await data()).table;
  assert.deepEqual(t.cells[2], t.cells[1]);
  await cell(0, 0).click();
  await cell(2, 2).click({ modifiers: [cmd] });
  await p.getByLabel("Zelltext fett").check();
  t = (await data()).table;
  assert.equal(t.cells[0][0].bold, true);
  assert.equal(t.cells[2][2].bold, true);
  assert.ok(!t.cells[0][1].bold);
  await cell(0, 1).click();
  await p.waitForTimeout(500);
  await nativeScreenshot(app, join(out, "Tabelle-Direktbedienung.png"));
  assert.equal(await paper.locator("[data-grip]").count(), 8);
  for (const name of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
    const pre = await data(),
      handle = paper.locator('[data-grip="' + name + '"]'),
      q = await handle.boundingBox(),
      x = q.x + q.width / 2,
      y = q.y + q.height / 2;
    const dx = name.includes("e") ? 16 : name.includes("w") ? -16 : 0,
      dy = name.includes("s") ? 16 : name.includes("n") ? -16 : 0;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 8 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + dx, y: y + dy, id: 8 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    const post = await data();
    assert.ok(Math.abs(post.w - pre.w) + Math.abs(post.h - pre.h) > 1, name);
    assert.deepEqual(post.table, pre.table);
    await p.keyboard.press(cmd + "+z");
  }
  console.log(
    "PASS Alle acht äußeren Tabellengriffe ändern den Objektrahmen, die relativen Zellmaße bleiben erhalten.",
  );
  await p.getByText("Größe und Position", { exact: true }).click();
  const rot = p.getByLabel("Drehung (°)");
  await rot.fill("35");
  await rot.press("Enter");
  await pull("row", true, 16);
  assert.equal((await data()).rotation, 35);
  await p.keyboard.press(cmd + "+z");
  await p.keyboard.press(cmd + "+z");
  await stop();
  await btn("Live präsentieren").click();
  await cell(0, 0).dblclick();
  await p.getByLabel("Zelltext", { exact: true }).fill("Live-Messung");
  await p.keyboard.press("Enter");
  assert.equal((await data()).table.cells[0][0].text, "Live-Messung");
  await p.keyboard.press(cmd + "+z");
  assert.equal((await data()).table.cells[0][0].text, "Messwert");
  console.log(
    "PASS Klickziele mit echten Electron-Eingabeereignissen gemessen. Ausgewählte Bereiche formatiert, verteilt, dupliziert, Undo/Redo geprüft. Interne Teilung lässt äußeren Rahmen und Schrift unverändert. Spontane Live-Bearbeitung und Undo erfolgreich.",
  );
} finally {
  await app.close();
  await rm(home, { recursive: true, force: true });
}
