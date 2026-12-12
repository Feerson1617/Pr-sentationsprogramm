import { _electron } from "playwright-core";
import { recordWindow } from "./record-window.mjs";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
import { makeTable, pasteCells } from "../src/table.ts";

const [bundle, phase = "nachher"] = process.argv.slice(2);
const before = phase === "vorher",
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde095", phase);
const profile = await mkdtemp(join(tmpdir(), "folio-fehlende-zeit-")),
  root = join(profile, "Material");
const times = ["0", "1,5", "10"],
  temps = ["15", "17", "18"];
const cases = [
  ["Punkte-Zeit-links", "Punktdiagramm", 0, ["", "", ""]],
  ["Linie-Zeit-rechts", "Liniendiagramm", 1, ["#NV", "fehlt", "–"]],
  ["Linie-Zeit-links", "Liniendiagramm", 0, ["", "", ""]],
  [
    "Punkte-Zeit-rechts",
    "Punktdiagramm",
    1,
    ["fehlt", "nicht gemessen", "#NV"],
  ],
  ["Vollständige-Zeitreihe", "Liniendiagramm", 1, times],
];
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const d = blank("Zeit nachmessen");
d.slides = cases.map(([name, , x, values], i) => {
  const s = slide(name),
    cols = [
      ["Zeit (min)", ...values],
      ["Temperatur (°C)", ...temps],
    ];
  if (x) cols.reverse();
  const tsv = cols[0]
    .map((_, r) => cols.map((c) => c[r]).join("\t"))
    .join("\n");
  s.items = [
    item("table", {
      id: "t" + i,
      x: 35,
      y: 70,
      w: 425,
      h: 180,
      size: 17,
      table: pasteCells(makeTable(1, 1), 0, 0, tsv),
    }),
  ];
  return s;
});
await writeFile(join(root, "Zeitversuch.folio"), JSON.stringify(d));
let app, stop;
try {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await p.locator(".paper").waitFor();
  const snap = async (name) => {
    // Keep each observed state readable in the classroom recording.
    if (stop) await p.waitForTimeout(700);
    await p.screenshot({ path: join(out, name + ".png") });
  };
  if (!before)
    stop = await recordWindow(app, join(out, "Zeit-nachtragen.webm"));
  for (const [i, [name, type, x]] of cases.entries()) {
    if (before && i >= 2) break;
    const complete = i === 4;
    await p.locator(".thumb").nth(i).click();
    const cell = (r, c) =>
      p.locator(
        '.paper [data-item="t' + i + '"] [data-cell="' + r + "-" + c + '"]',
      );
    await cell(1, 0).click();
    await p
      .getByRole("button", { name: "Diagramm aus Tabelle", exact: true })
      .click();
    await p.getByTitle(type, { exact: true }).click();
    const map = p.getByRole("menu", { name: "Daten zuordnen" }),
      svg = p.locator(".paper svg[data-chart-type]");
    await map.or(svg).first().waitFor();
    assert.equal(await map.isVisible(), !before && !complete, name);
    if (await map.isVisible()) {
      assert.equal(Number(await map.locator("select").inputValue()), x);
      assert.ok(
        await map.getByLabel("Temperatur (°C)", { exact: true }).isChecked(),
      );
      if (type === "Liniendiagramm")
        assert.ok(await map.getByLabel("Numerische X-Abstände").isChecked());
      await snap(name + "-Zuordnung");
      await map.getByRole("button", { name: "Diagramm erstellen" }).click();
    }
    await svg.waitFor();
    const read = () =>
      p.evaluate(async (i) => {
        if (!(await window.folioFlushForClose()))
          throw Error("Testprojekt nicht gespeichert");
        const w = (await window.folioDesktop.open()).workspace,
          s = w.entries.find((e) => e.doc.id === w.active).doc.slides[i];
        return s.items.find((o) => o.chart).chart;
      }, i);
    const chart = await read();
    console.log(
      name,
      before || complete
        ? "direkt in zwei Klicks"
        : "kompakte Zuordnung bestätigt",
      chart.data[0],
    );
    assert.deepEqual(
      chart.data[0],
      before
        ? ["Temperatur (°C)", "Zeit (min)"]
        : ["Zeit (min)", "Temperatur (°C)"],
    );
    if (!complete) {
      const dots = svg.locator("[data-series] circle");
      assert.equal(await dots.count(), 0);
      if (before) {
        await snap(name + "-Vertauscht");
        continue;
      }
      await snap(name + "-Ohne-Messpunkte");
      for (const [n, v] of times.entries()) {
        const c = cell(n + 1, x);
        await c.dblclick();
        await c.locator("textarea").fill(v);
        await p.keyboard.press("Enter");
        await dots.nth(n).waitFor();
        assert.equal(await dots.count(), n + 1);
        if (stop) await p.waitForTimeout(300);
      }
    }
    const saved = await read();
    assert.deepEqual(saved.source, chart.source);
    assert.deepEqual(
      saved.data.slice(1),
      times.map((t, r) => [t, temps[r]]),
    );
    const pos = await svg
      .locator("[data-series] circle")
      .evaluateAll((ds) => ds.map((d) => Number(d.getAttribute("cx"))));
    assert.equal(pos.length, 3);
    const ratio = (pos[1] - pos[0]) / (pos[2] - pos[0]);
    assert.ok(Math.abs(ratio - 0.15) < 1e-6);
    console.log(
      "Messpunkte",
      saved.data.slice(1),
      "relative mittlere X-Position",
      ratio,
      "Tabellenbindung unverändert",
    );
    await snap(name + "-Messpunkte");
  }
} finally {
  try {
    if (stop) await stop();
  } finally {
    try {
      await app?.close();
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
  }
}
