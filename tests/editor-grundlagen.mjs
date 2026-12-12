import { gesture, objectMenu } from "./direct-object.mjs";
import { _electron } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import { mkdir, mkdtemp, rm, writeFile, readFile, cp } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { record } from "./record.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-drag-test-")),
  root = join(dir, "Material");
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
for (const [id, width] of [
  ["Quelle", 960],
  ["Ziel", 1280],
])
  await writeFile(
    join(root, id + ".folio"),
    JSON.stringify({
      version: 2,
      id,
      name: id,
      width,
      height: 720,
      media: {},
      slides: [
        { id: id + "-Seite", notes: "", bg: "#f9f8f2", name: "", items: [] },
      ],
    }),
  );
const pdf = await PDFDocument.create();
for (const t of ["Blutkreislauf", "Sauerstofftransport"])
  pdf.addPage([200, 120]).drawText(t, { x: 10, y: 65, size: 16 });
const pdfFile = join(dir, "Stofftransport.pdf"),
  html = join(dir, "Kontrast.html"),
  zip = join(dir, "Lernmodell.zip"),
  build = join(dir, "Bio");
await writeFile(pdfFile, await pdf.save());
await cp("tests/anwendungen/kontrast.html", html);
await mkdir(build);
await cp(html, join(build, "index.html"));
await writeFile(join(build, "beilage.txt"), "Lokal");
execFileSync("zip", ["-q", "-r", zip, "."], { cwd: build });
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + dir,
    ...(process.env.FOLIO_CONTAINER_TEST === "1" ? ["--no-sandbox"] : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) => {
      const w = BrowserWindow.getAllWindows()[0];
      w.webContents.setBackgroundThrottling(false);
      w.setIgnoreMouseEvents(true);
    });
  const real = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].getContentSize(),
  );
  await p.setViewportSize({ width: real[0], height: real[1] });
  await p.locator(".paper").waitFor();
  const cdp = await p.context().newCDPSession(p),
    title = (s) => p.getByTitle(s, { exact: true }),
    button = (s) => p.getByRole("button", { name: s, exact: true });
  const sel = p.locator(".paper .element.selected"),
    els = p.locator(".paper .element"),
    scope = p.locator(".paper .slide-surface");
  const cmd = process.platform === "darwin" ? "Meta" : "Control";
  async function open(n) {
    await button("Materialbibliothek").click();
    await p
      .locator(".lib-name")
      .getByRole("button", { name: n, exact: true })
      .click();
    await p
      .getByRole("dialog", { name: "Materialbibliothek" })
      .waitFor({ state: "detached" });
    await p.locator(".crumb-doc").filter({ hasText: n }).waitFor();
  }
  async function at(x, y) {
    const r = await scope.boundingBox();
    const [w, h] = await scope.evaluate((el) => [
      el.clientWidth,
      el.clientHeight,
    ]);
    return { x: r.x + (x * r.width) / w, y: r.y + (y * r.height) / h };
  }
  async function drag(from, to, alt = false) {
    const a = await at(...from),
      b = await at(...to);
    await gesture(p, a, b, alt ? 1 : 0);
  }
  async function drop(paths, x, y) {
    const point = await at(x, y);
    for (const type of ["dragEnter", "dragOver", "drop"])
      await cdp.send("Input.dispatchDragEvent", {
        type,
        ...point,
        data: { items: [], files: paths, dragOperationsMask: 1 },
      });
  }
  const pos = (el) =>
    el.evaluate((n) =>
      ["left", "top", "width", "height"].map((k) => parseFloat(n.style[k])),
    );
  const stableCount = (n) =>
    p.waitForFunction(
      (n) => document.querySelectorAll(".paper .element").length === n,
      n,
    );
  const near = (a, b, tol = 1.5) =>
    assert.ok(Math.abs(a - b) < tol, `${a} weicht von ${b} ab`);
  await open("Quelle");
  await p.evaluate(() =>
    window.addEventListener(
      "drop",
      (e) => {
        const el = document.querySelector(".paper .slide-surface"),
          r = el.getBoundingClientRect();
        window.dropAt = [
          ((e.clientX - r.left) * el.clientWidth) / r.width,
          ((e.clientY - r.top) * el.clientHeight) / r.height,
        ];
      },
      true,
    ),
  );
  const png = join(dir, "Blatt.png");
  await writeFile(png, await p.locator(".paper").screenshot());
  const stop = await record(cdp, "evidence/Editor-Dateiablage-Gruppen.webm");
  await drop([png, pdfFile], 96, 80);
  await button("Abbrechen").click();
  await stableCount(0);
  await drop([png, pdfFile], 96, 80);
  await p.getByLabel("Seiten (leer für alle)").fill("2");
  assert.equal(await p.getByLabel("Einfügen als").inputValue(), "items");
  await button("Importieren").click();
  await stableCount(2);
  const a = await pos(els.nth(0)),
    b = await pos(els.nth(1));
  near(a[0], 96);
  near(a[1], 80);
  near(b[0], 112);
  near(b[1], 96);
  assert.equal(await sel.count(), 2);
  await p.keyboard.press(cmd + "+z");
  await stableCount(0);
  await p.keyboard.press(cmd + "+Shift+z");
  await stableCount(2);
  // An unoccupied area defines the marquee even with a large PDF selected.
  await drag([75, 62], [146, 135]);
  assert.equal(await sel.count(), 2);
  await p.keyboard.press(cmd + "+g");
  await sel.first().waitFor();
  await p.screenshot({ path: "evidence/Editor-Gruppe.png" });
  const handle = scope.locator('[data-grip="se"]'),
    r = await handle.boundingBox();
  await gesture(
    p,
    { x: r.x + r.width / 2, y: r.y + r.height / 2 },
    { x: r.x - 70, y: r.y - 50 },
    0,
  );
  const a2 = await pos(els.nth(0)),
    b2 = await pos(els.nth(1)),
    ratio = a2[2] / a[2];
  assert.ok(ratio < 1);
  near(b2[2] / b[2], ratio, 0.01);
  near(b2[0] - a2[0], (b[0] - a[0]) * ratio);
  // Move the entire group towards the slide centre inside the six-pixel snap band.
  const gw = Math.max(a2[0] + a2[2], b2[0] + b2[2]) - a2[0],
    start = [a2[0] + a2[2] * 0.35, a2[1] + a2[3] * 0.43],
    r0 = await scope.boundingBox(),
    factor = r0.width / 960;
  const targetX = 480 - gw / 2,
    delta = targetX - a2[0] + 3 / factor,
    from = await at(...start),
    to = await at(start[0] + delta, start[1] + 20);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ ...from, id: 2 }],
  });
  for (let i = 1; i <= 8; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: from.x + ((to.x - from.x) * i) / 8,
          y: from.y + ((to.y - from.y) * i) / 8,
          id: 2,
        },
      ],
    });
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  console.log("Gruppenzug", {
    a2,
    b2,
    targetX,
    from,
    to,
    preview: await pos(els.first()),
    guides: await scope.locator(".guide").count(),
  });
  assert.equal(await scope.locator(".guide.vertical").count(), 1);
  await p.screenshot({ path: "evidence/Gruppe-Einrasten.png" });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  near((await pos(els.nth(0)))[0], targetX, 0.5);
  assert.equal(await scope.locator(".guide").count(), 0);
  await p.keyboard.press(cmd + "+z");
  await drag([60, 55], [150, 142]);
  const altBefore = await pos(els.nth(0));
  await drag(
    [altBefore[0] + a2[2] * 0.35, altBefore[1] + a2[3] * 0.43],
    [altBefore[0] + a2[2] * 0.35 + delta, altBefore[1] + a2[3] * 0.43 + 20],
    true,
  );
  near((await pos(els.nth(0)))[0], altBefore[0] + delta);
  await p.keyboard.press(cmd + "+z");
  await drag([60, 55], [150, 142]);
  await p.keyboard.press(cmd + "+d");
  await stableCount(4);
  assert.equal(await sel.count(), 2);
  await p.keyboard.press(cmd + "+z");
  await stableCount(2);
  await drag([60, 55], [150, 142]);
  assert.equal(await sel.count(), 2);
  const front = () =>
    app.evaluate(({ app, BrowserWindow }) => {
      app.focus({ steal: true });
      BrowserWindow.getAllWindows()[0].focus();
    });
  await front();
  await p.evaluate(() => {
    window.clipEvents = [];
    for (const type of ["copy", "paste"])
      window.addEventListener(type, (e) =>
        window.clipEvents.push([
          type,
          e.target.tagName,
          e.defaultPrevented,
          [...(e.clipboardData?.types ?? [])],
        ]),
      );
  });
  await p.keyboard.press(cmd + "+c");
  await open("Ziel");
  await front();
  await p.keyboard.press(cmd + "+v");
  console.log("Tastaturablage", await p.evaluate(() => window.clipEvents));
  await stableCount(2);
  await objectMenu(p);
  await button("Kopieren").click();
  await front();
  await p.keyboard.press(cmd + "+v");
  console.log("Menüablage", await p.evaluate(() => window.clipEvents));
  await stableCount(4);
  await p.keyboard.press(cmd + "+Shift+g");
  await p.keyboard.press(cmd + "+z");
  await open("Quelle");

  // The original group is still one selectable unit after reopening. Its PDF keeps the source page.
  await els.first().click({ position: { x: 3, y: 3 } });
  assert.equal(await sel.count(), 2);
  await title("Fixieren").click();
  const fixed = await pos(els.first());
  await p.keyboard.press("ArrowRight");
  assert.deepEqual(await pos(els.first()), fixed);
  await title("Entsperren").click();
  await button("Materialbibliothek").click();
  const pdfOut = join(dir, "Gruppe.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, pdfOut);
  await p
    .locator(".library-list article")
    .filter({ has: p.getByRole("button", { name: "Quelle", exact: true }) })
    .getByTitle("Als PDF exportieren")
    .click();
  await button("Exportieren").click();
  let proof;
  for (let i = 0; i < 100 && !proof; i++) {
    try {
      proof = await readFile(pdfOut);
    } catch {
      await p.waitForTimeout(100);
    }
  }
  assert.ok(proof?.length);
  assert.match(
    execFileSync("pdftotext", [pdfOut, "-"], { encoding: "utf8" }),
    /Sauerstofftransport/,
  );
  await writeFile("evidence/Gruppe-4zu3.pdf", proof);
  await p
    .locator(".lib-name")
    .getByRole("button", { name: "Quelle", exact: true })
    .click();
  // Use two real editor zoom levels; park the first import away from the others.
  const options = title("Vergrößern");
  if (!(await options.isVisible())) {
    await title("Mehr").first().click();
  }
  await options.click();
  if (await options.isVisible()) await options.click();
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  await drop([html], 320, 210);
  await stableCount(3);
  const appObj = scope.locator("[data-kind=app]");
  const expected = await p.evaluate(() => window.dropAt);
  const imported = await pos(appObj);
  near(imported[0], expected[0]);
  near(imported[1], expected[1]);
  console.log(
    "HTML-Ablage in Folienkoordinaten",
    expected,
    imported.slice(0, 2),
  );
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.locator(".studio.live").waitFor();
  await drop([zip], 140, 90);
  await stableCount(4);
  assert.equal(await sel.count(), 1);
  const iframe = scope.locator('iframe[title="Lokale Anwendung"]');
  await iframe.waitFor();
  const widget = p.frameLocator('iframe[title="Lokale Anwendung"]');
  const inFrame = await widget.locator("#wechsel").evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return [
      (r.x + r.width / 2) / innerWidth,
      (r.y + r.height / 2) / innerHeight,
    ];
  });
  const frameRect = await iframe.boundingBox();
  await p.mouse.click(
    frameRect.x + frameRect.width * inFrame[0],
    frameRect.y + frameRect.height * inFrame[1],
  );
  await widget.getByText("Dunkel", { exact: true }).waitFor();
  await p.getByTitle("Werkzeuge ausblenden").waitFor();
  await p.getByTitle("Auswählen oder verschieben · Lokale Anwendung").click({position:{x:32,y:32}});
  await p.keyboard.press(cmd + "+d");
  await stableCount(5);
  const copies = scope.locator('iframe[title="Lokale Anwendung"]');
  await copies.nth(1).waitFor();
  assert.notEqual(
    await copies.nth(0).getAttribute("src"),
    await copies.nth(1).getAttribute("src"),
  );
  await drop([build], 74, 60);
  await stableCount(6);
  const folderFrame = scope.locator(".element.selected iframe").contentFrame();
  await folderFrame.getByText("Hell", { exact: true }).waitFor();
  await rm(build, { recursive: true });
  assert.equal(
    await folderFrame
      .locator("body")
      .evaluate(async () => await (await fetch("./beilage.txt")).text()),
    "Lokal",
  );
  assert.equal(
    await readFile(html, "utf8"),
    await readFile("tests/anwendungen/kontrast.html", "utf8"),
  );
  // Finish the file reader after changing from a live copy back to the same document ID.
  await p.evaluate(() => {
    const original = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (blob) {
      FileReader.prototype.readAsDataURL = original;
      window.completeDroppedImage = () => original.call(this, blob);
    };
  });
  await scope.evaluate(
    (el, bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(bytes)], "Verspätet.png", {
          type: "image/png",
        }),
      );
      const r = el.getBoundingClientRect();
      el.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          dataTransfer: transfer,
          clientX: r.left + r.width / 2,
          clientY: r.top + r.height / 2,
        }),
      );
    },
    Array.from(await readFile(png)),
  );
  await p.waitForFunction(
    () => typeof window.completeDroppedImage === "function",
  );
  await title("Live-Präsentation beenden").click();
  await button("Änderungen verwerfen").click();
  await p.locator(".studio:not(.live) .paper").waitFor();
  const beforeDelayed = await els.count();
  await p.evaluate(() => window.completeDroppedImage());
  await p.waitForFunction(()=>!document.querySelector(".busy"));
  assert.ok(await p.evaluate(()=>window.folioFlushForClose()));
  assert.equal(await p.getByRole("dialog",{name:"Hinweis"}).count(),0);
  assert.equal(await els.count(), beforeDelayed);
  console.log(
    "PASS Verzögerter Dateiimport nach Sitzungswechsel im selben Projekt verworfen.",
  );
  await stop();
  console.log(
    "PASS Echte Chromium-Dateiablage in Electron: Bild und ausgewählte PDF-Seite, gemischte Auswahl, Undo/Redo als ein Vorgang, Auswahlrahmen, Gruppe proportional skaliert, Kopien zwischen 4:3 und 16:9, HTML in vergrößerter Ansicht, ZIP und Projektordner im Live-Betrieb, unabhängige Instanzen, lokale Beilage nach Entfernen des Quellordners, Gruppenfixierung und PDF nach erneutem Öffnen.",
  );
} finally {
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
