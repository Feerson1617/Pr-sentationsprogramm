import { placeSelected } from "./direct-object.mjs";
import { _electron } from "playwright-core";
import { mkdir, mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { blank, item } from "../src/model.ts";
import { dragEnd, world } from "../src/connectors.ts";
import { record } from "./record.mjs";
import { nativeScreenshot } from "./native-screenshot.mjs";
const bundle = process.argv[2];
if (!bundle) throw Error("Folio.app angeben.");
const temp = await mkdtemp(join(tmpdir(), "folio-formtext-")),
  root = join(temp, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE ?? "evidence/runde081/nachher");
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(temp, "material.json"), JSON.stringify({ root }));
const doc = blank("Der Weg des Wassers"),
  s = doc.slides[0];
const names = ["rect", "round", "ellipse", "triangle", "line", "arrow"],
  labels = [
    "Verdunstung",
    "Atmosphäre",
    "Wolken",
    "Regen",
    "steigt auf",
    "fließt zurück",
  ];
const items = names.map((shape, i) =>
  item("shape", {
    id: "s" + i,
    shape,
    x: 90 + (i % 3) * 400,
    y: 95 + Math.floor(i / 3) * 280,
    w: 310,
    h: 160,
    fill: ["#e2efe6", "#ecdec8", "#d2e7ec"][i % 3],
    stroke: "#526f67",
    strokeWidth: 3,
    size: 28,
  }),
);
items[5] = dragEnd(items[5], 1, world(items[2], { x: 0.5, y: 1 }), [items[2]]);
s.items = items;
await writeFile(join(root, "Wasser.folio"), JSON.stringify(doc));
const app = await _electron.launch({
  executablePath: join(resolve(bundle), "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + temp],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(9500);
  const paper = p.locator(".paper"),
    shape = (i) => paper.locator('[data-item="s' + i + '"]'),
    edit = p.getByRole("textbox", { name: "Formbeschriftung" }),
    btn = (name) => p.getByRole("button", { name, exact: true });
  await paper.waitFor();
  assert.equal(await paper.locator(".shape-label").count(), 0);
  const movie = await record(
    await p.context().newCDPSession(p),
    join(out, "Formbeschriftungen.webm"),
  );
  const blankClick = () => paper.click({ position: { x: 12, y: 12 } });
  for (let i = 0; i < 6; i++) {
    await shape(i).click({ position: { x: 18, y: 18 } });
    await p.keyboard.type(labels[i][0]);
    assert.equal(await edit.innerText(), labels[i][0]);
    await p.keyboard.insertText(labels[i].slice(1));
    await blankClick();
    assert.equal(await shape(i).locator(".text-body").innerText(), labels[i]);
  }
  await shape(0).dblclick();
  await edit.press("Meta+a");
  await edit.fill("Wasser verdunstet");
  await edit.press("Home");
  await edit.press("Shift+Alt+ArrowRight");
  await edit.press("Meta+b");
  await blankClick();
  assert.ok(
    await shape(0)
      .locator(".text-body b,.text-body strong,.text-body span[style*=bold]")
      .count(),
  );
  await shape(0).click();
  const cdp = await p.context().newCDPSession(p);
  for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
    const el = shape(0).locator(".text-body"),
      base = await el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
      g = await paper.locator('[data-grip="' + dir + '"]').boundingBox(),
      x = g.x + g.width / 2,
      y = g.y + g.height / 2;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 7 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: x + (dir.includes("w") ? -14 : dir.includes("e") ? 14 : 0),
          y: y + (dir.includes("n") ? -10 : dir.includes("s") ? 10 : 0),
          id: 7,
        },
      ],
    });
    const live = await el.evaluate((e) =>
      parseFloat(getComputedStyle(e).fontSize),
    );
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    assert.equal(
      await el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize)),
      live,
    );
    if (dir.length === 2) assert.ok(live > base);
    else assert.equal(live, base);
    await p.keyboard.press("Meta+z");
    await shape(0).click();
  }
  const get = () =>
    p.evaluate(async () => {
      if (!(await window.folioFlushForClose())) throw Error("Speicherung");
      const w = (await window.folioDesktop.open()).workspace;
      return (w.live?.doc ?? w.entries.find((e) => e.doc.id === w.active).doc)
        .slides[0].items;
    });
  assert.equal((await get()).length, 6);
  // A side resize reflows without changing the configured font. Measure text and actual SVG in the running app.
  await shape(0).click();
  const oldSize = (await get())[0].size;
  await placeSelected(p, undefined, undefined, 110);
  assert.equal((await get())[0].size, oldSize);
  await shape(0).dblclick();
  await edit.fill("Ein langer mehrzeiliger Arbeitsauftrag. ".repeat(18));
  await blankClick();
  assert.equal(await shape(0).locator(".label-overflow").count(), 1);
  await p.keyboard.press("Meta+z");
  assert.match(
    await shape(0).locator(".text-body").innerText(),
    /Wasser verdunstet/,
  );
  await p.keyboard.press("Meta+z");
  assert.equal((await get())[0].w, 310);
  const lineMid = () => shape(5).locator(".shape-label").boundingBox(),
    a = await lineMid();
  await shape(2).click({ position: { x: 24, y: 20 } });
  await placeSelected(p, 765);
  const b = await lineMid();
  assert.ok(Math.abs(a.x - b.x) > 10);
  assert.equal((await get())[5].connection.ends[1].target, "s2");
  await blankClick();
  await nativeScreenshot(app, join(out, "Formen-und-Verbindungen.png"));
  await movie();
  await btn("Materialbibliothek").click();
  const pdf = join(out, "Formbeschriftungen.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, pdf);
  await p
    .locator("article")
    .filter({ hasText: "Der Weg des Wassers" })
    .getByTitle("Als PDF exportieren")
    .click();
  await btn("Exportieren").click();
  await p.waitForFunction(
    () => !document.querySelector("dialog[open] [aria-busy=true]"),
  );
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
  const text = execFileSync(
    "python3",
    ["-c", "import fitz,sys; print(fitz.open(sys.argv[1])[0].get_text())", pdf],
    { encoding: "utf8" },
  );
  console.log(text);
  assert.ok(
    !text.includes("…"),
    "Kurze Beschriftungen im PDF ohne Überlaufmarke",
  );
  for (const l of ["Wasser", "verdunstet", ...labels.slice(1)])
    assert.ok(text.includes(l), l);
  if (await p.getByTitle("Schließen", { exact: true }).count())
    await p.getByTitle("Schließen", { exact: true }).first().click();
  await btn("Live präsentieren").click();
  await shape(1).dblclick();
  await edit.fill("Unterrichtsidee");
  await blankClick();
  assert.equal((await get())[1].html, "Unterrichtsidee");
  console.log(
    "PASS Alle sechs Formen durch Tippen beschriftet, kein zweites Objekt; Doppelklick, Mischformat, Umbruch, Überlaufhinweis, Undo, gebundenes Pfeilende, spontane Live-Bearbeitung und durchsuchbarer nativer PDF-Export.",
  );
} finally {
  await app.close();
  await rm(temp, { recursive: true, force: true });
}
