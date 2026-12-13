import { nativeScreenshot } from "./native-screenshot.mjs";
import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  copyFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { record } from "./record.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-fach-")),
  root = join(dir, "Material");
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
const box = (id, x, color) => ({
  id,
  kind: "shape",
  shape: "rect",
  x,
  y: 430,
  w: 230,
  h: 120,
  rotation: 0,
  locked: false,
  hidden: false,
  opacity: 1,
  color,
  fill: color,
  stroke: color,
  strokeWidth: 1,
});
await writeFile(
  join(root, "Vergleich.folio"),
  JSON.stringify({
    version: 2,
    id: "fach",
    name: "Vergleich",
    width: 1280,
    height: 720,
    media: {},
    slides: [
      {
        id: "s1",
        name: "Übung",
        bg: "#f7f6f0",
        notes: "",
        items: [box("probe", 125, "#a3c6b0"), box("resultat", 850, "#eab68f")],
      },
    ],
  }),
);
const start = () =>
  _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: ["--user-data-dir=" + dir, process.env.FOLIO_APP_PATH || "."],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
let app = await start();
try {
  let p = await app.firstWindow();
  // The host Mac remains usable during this CDP test. Physical pointer motion must
  // not release Chromium's pointer capture in the middle of an automated drag.
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true);
    });
  p.setDefaultTimeout(9000);
  await p.setViewportSize({ width: 1420, height: 900 });
  const paper = p.locator(".paper");
  await paper.waitFor();
  const cmd = process.platform === "darwin" ? "Meta" : "Control",
    button = (s) => p.getByRole("button", { name: s, exact: true });
  const saved = async () =>
    p.evaluate(async () => {
      await window.folioFlushForClose();
      const w = (await window.folioDesktop.open()).workspace;
      return (w.live?.doc ?? w.entries.find((e) => e.doc.id === w.active).doc)
        .slides[0].items;
    });
  const capture = await record(
    await p.context().newCDPSession(p),
    "evidence/Fachelemente-Runde07.webm",
  );
  await p.getByTitle("Tabelle hinzufügen").click({ button: "right" });
  await p.getByLabel("Zeilen", { exact: true }).fill("2");
  await p.getByLabel("Spalten", { exact: true }).fill("3");
  await button("Einfügen").click();
  const cells = paper.getByRole("cell");
  await cells.first().dblclick();
  await p.getByLabel("Zelltext", { exact: true }).fill("Probe");
  await p.getByLabel("Zelltext", { exact: true }).press("Enter");
  await cells.nth(1).click();
  await app.evaluate(({ clipboard }) =>
    clipboard.writeText("Messwert\tEinheit\n12\t°C"),
  );
  await p.keyboard.press(cmd + "+v");
  await cells.filter({ hasText: "Messwert" }).waitFor();
  await p
    .getByRole("button", { name: "Zeile an Position 2 einfügen", exact: true })
    .click();
  await p.getByTitle("Form hinzufügen").click();
  await button("Pfeil").click();
  const line = paper.locator("[data-kind=shape]").last(),
    target = (id) => paper.locator('[data-item="' + id + '"]');
  const center = async (loc) => {
    const b = await loc.boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const drag = async (loc, to) => {
    await loc.hover();
    const a = await center(loc);
    await p.mouse.move(a.x, a.y);
    await p.mouse.down();
    await p.mouse.move(to.x, to.y, { steps: 10 });
    await p.mouse.up();
  };
  for (const [n, id] of [
    [0, "probe"],
    [1, "resultat"],
  ])
    await drag(
      paper.locator('[data-endpoint="' + n + '"]'),
      await center(target(id)),
    );
  await p.getByLabel("Verlauf").selectOption("elbow");
  const bound = (await saved()).find((i) => i.connection);
  assert.deepEqual(
    bound.connection.ends.map((e) => e.target),
    ["probe", "resultat"],
  );
  const end = await center(target("resultat"));
  const action = paper.locator('[data-quick-for="' + bound.id + '"]');
  const hit = await action.boundingBox();
  assert.ok(hit && hit.width >= 43.9 && hit.height >= 43.9);
  for (const id of ["probe", "resultat"]) {
    const card = await target(id).boundingBox();
    assert.ok(
      hit.x + hit.width <= card.x || hit.x >= card.x + card.width ||
        hit.y + hit.height <= card.y || hit.y >= card.y + card.height,
      "Die Pfeilaktion muss die verbundene Karte freilassen",
    );
  }
  assert.equal(
    await p.evaluate(({ x, y }) =>
      document.elementFromPoint(x + 40, y + 18)?.closest("[data-item]")?.dataset.item, end),
    "resultat",
  );
  await p.mouse.move(end.x + 40, end.y + 18);
  await p.mouse.down();
  await p.mouse.move(end.x + 65, end.y + 35, { steps: 8 });
  const during = await line.evaluate(
    (el) =>
      el.querySelector("polyline").getAttribute("points") + ":" + el.style.top,
  );
  await p.mouse.up();
  assert.equal(
    await line.evaluate(
      (el) =>
        el.querySelector("polyline").getAttribute("points") +
        ":" +
        el.style.top,
    ),
    during,
  );
  const changed = (await saved()).find((i) => i.id === "resultat");
  assert.ok(Math.abs(changed.x - 850) > 10);
  await paper.click({ position: { x: 12, y: 12 } });
  await p.keyboard.press(cmd + "+a");
  await p.keyboard.press(cmd + "+g");
  await p.keyboard.press(cmd + "+c");
  await p.keyboard.press(cmd + "+v");
  const doubled = await saved(),
    lines = doubled.filter((i) => i.connection);
  assert.equal(doubled.length, 8);
  assert.equal(lines.length, 2);
  assert.ok(
    lines[1].connection.ends.every(
      (e) =>
        doubled.some((i) => i.id === e.target) &&
        !["probe", "resultat"].includes(e.target),
    ),
  );
  await p.keyboard.press(cmd + "+z");
  assert.equal((await saved()).length, 4);
  await p.keyboard.press(cmd + "+Shift+z");
  assert.equal((await saved()).length, 8);
  await p.keyboard.press(cmd + "+z");
  await paper.click({ position: { x: 10, y: 10 } });
  await nativeScreenshot(app, "evidence/Fachelemente-Runde07.png");
  await capture();
  await button("Live präsentieren").click();
  await cells.first().dblclick();
  await p.getByLabel("Zelltext", { exact: true }).fill("Ergebnis");
  await p.getByLabel("Zelltext", { exact: true }).press("Enter");
  await p.getByTitle("Werkzeuge einblenden").click();
  await p.getByTitle("Live-Präsentation beenden").click();
  await button("Als Unterrichtsfassung speichern").click();
  await p.getByLabel("Name der Unterrichtsfassung").fill("Versuchsprotokoll");
  await button("Speichern").click();
  await p.locator(".studio:not(.live)").waitFor();
  await p.evaluate(() => window.folioFlushForClose());
  await app.close();
  app = await start();
  p = await app.firstWindow();
  await p.locator(".paper").waitFor();
  assert.equal(
    await p.locator(".paper").getByRole("cell").first().innerText(),
    "Ergebnis",
  );
  await button("Materialbibliothek").click();
  const pdf = join(dir, "Tabelle.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, pdf);
  await p
    .locator("article")
    .filter({ hasText: "Versuchsprotokoll" })
    .getByTitle("Als PDF exportieren")
    .click();
  await button("Exportieren").click();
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
  assert.match(text, /Ergebnis/);
  assert.match(text, /Messwert/);
  await copyFile(pdf, "evidence/Fachelemente-Runde07.pdf");
  console.log(
    "PASS Tabelle über Dialog angelegt, Zellen in Editor und Live bearbeitet, TSV aus macOS-Zwischenablage, zusätzliche Zeile, rechtwinkliger Pfeil beidseitig gebunden. Ziel während des Ziehens und nach Loslassen identisch. Netz kopiert und Referenzen geprüft. Undo/Redo, Unterrichtsfassung, Neustart und durchsuchbarer PDF-Export.",
  );
} finally {
  await app.close().catch(() => {});
  await rm(dir, { recursive: true, force: true });
}
