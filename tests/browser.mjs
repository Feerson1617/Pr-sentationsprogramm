import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { mkdir, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
const evidence = "evidence";
await mkdir(evidence, { recursive: true });
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    "4137",
    "--strictPort",
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
let browser;
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Vorschauserver beendet");
    }),
  ]);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
    acceptDownloads: true,
  });
  const page = await ctx.newPage(),
    errors = [];
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => errors.push(String(e)));
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const click = async (name) => {
    const b = btn(name);
    if (await b.count()) await b.click();
    else await page.getByTitle(name, { exact: true }).click();
  };
  const expect = async (fn) => {
    for (let n = 0; n < 65; n++) {
      if (await fn()) return;
      await page.waitForTimeout(100);
    }
    assert.ok(await fn(), "Zustand nicht erreicht");
  };
  const state = () =>
    page.evaluate(async () => {
      const req = indexedDB.open("folio-studio-v1");
      const db = await new Promise(
        (r) => (req.onsuccess = () => r(req.result)),
      );
      try {
        const rd = db
          .transaction("workspace")
          .objectStore("workspace")
          .get("current");
        return await new Promise((r) => (rd.onsuccess = () => r(rd.result)));
      } finally {
        db.close();
      }
    });
  const live = async () => (await state()).live;
  const shot = async (n) =>
    page.screenshot({ path: evidence + "/" + n + ".png" });
  const waitMode = (name) =>
    page.locator('[data-mode="' + name + '"]').waitFor();
  const thumb = (n) => page.locator(".thumb").nth(n - 1);
  const paper = page.locator(".paper"),
    clock = paper.locator(".countdown");
  const field = async (label, value) => {
    const input = page.getByLabel(label, { exact: true });
    await input.fill(String(value));
    await input.press("Enter");
  };
  const savePDF = async (name) => {
    await page.evaluate(() => {
      window.folioDesktop = {
        savePDF: () =>
          new Promise((resolve) => (window.finishTestPrint = resolve)),
      };
    });
    await click("Als PDF exportieren");
    await click("Exportieren");
    await page.waitForFunction(() => window.finishTestPrint);
    await page.pdf({
      path: evidence + "/" + name + ".pdf",
      printBackground: true,
      preferCSSPageSize: true,
    });
    await page.evaluate(() => {
      window.finishTestPrint(true);
      delete window.finishTestPrint;
      delete window.folioDesktop;
    });
    await page.locator(".print-root").waitFor({ state: "detached" });
  };
  await page.goto("http://127.0.0.1:4137");
  await waitMode("editor");
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator(".thumb").count(), 5);
  await shot("01-Editor");
  await click("Materialbibliothek");
  await savePDF("Beispiel-Licht-und-Schatten");
  await shot("02-Materialbibliothek");
  await click("Schließen");
  console.log("PASS Beispiel und PDF-Export direkt aus der Bibliothek");
  await click("Live präsentieren");
  await waitMode("live");
  await shot("03-Live");
  assert.equal(await page.locator(".tool-dock").count(), 0);
  await click("Werkzeuge einblenden");
  await click("Neue Folie");
  await click("Text hinzufügen");
  const input = paper.getByRole("textbox");
  await input.fill("Spontane Unterrichtsnotiz");
  await input.press("Escape");
  await click("Countdown hinzufügen");
  const id = await clock.locator("..").locator("..").getAttribute("data-item");
  const deadline = async () => (await live()).clocks[id]?.end;
  await clock.getByRole("button", { name: "Starten", exact: true }).click();
  await expect(async () => Number.isFinite(await deadline()));
  const originalEnd = await deadline();
  const cdp = await ctx.newCDPSession(page);
  const stopTimerVideo = await record(cdp, evidence + "/Live-Countdown.webm");
  await page.waitForTimeout(400);
  assert.equal(await clock.getAttribute("data-layout"), "round");
  const handle = paper.locator('[data-item="' + id + '"] .resize'),
    h = await handle.boundingBox();
  const scale = (await paper.boundingBox()).width / 1280;
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 420 * scale, h.y + h.height / 2, {
    steps: 22,
  });
  await expect(
    async () => (await clock.getAttribute("data-layout")) === "wide",
  );
  await page.mouse.up();
  await expect(
    async () => (await clock.getAttribute("data-layout")) === "wide",
  );
  assert.equal(await deadline(), originalEnd);
  for (const label of [
    "Minuten erhöhen",
    "Sekunden erhöhen",
    "Minuten verringern",
    "Sekunden verringern",
  ]) {
    const box = await clock.getByRole("button", { name: label }).boundingBox();
    assert.ok(box.width >= 43.5 && box.height >= 43.5);
  }
  const minus = clock.getByRole("button", { name: "Minuten verringern" });
  await minus.click();
  await expect(async () => (await deadline()) === originalEnd - 60000);
  const inc = clock.getByRole("button", { name: "Sekunden erhöhen" }),
    bb = await inc.boundingBox();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: bb.x + bb.width / 2, y: bb.y + bb.height / 2 }],
  });
  await page.waitForTimeout(920);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForTimeout(200);
  const after = await deadline();
  assert.ok(after >= originalEnd - 57000);
  await page.waitForTimeout(430);
  assert.equal(await deadline(), after);
  const ring = await clock.boundingBox();
  for (const col of await clock.locator(".time-field").all()) {
    const [up, digits, down] = await Promise.all([
      col.locator("button").first().boundingBox(),
      col.locator(".time-value").boundingBox(),
      col.locator("button").last().boundingBox(),
    ]);
    assert.ok(
      up.y + up.height <= digits.y + 1 &&
        digits.y + digits.height <= down.y + 1,
    );
    assert.ok(
      up.x >= ring.x && down.y + down.height <= ring.y + ring.height + 1,
    );
  }
  await shot("04-Countdown-breit");
  await click("Werkzeuge ausblenden");
  assert.equal(await deadline(), after);
  await inc.click();
  await expect(async () => (await deadline()) === after + 1000);
  await click("Werkzeuge einblenden");
  await clock.locator('svg[role="img"]').click();
  await click("Eigenschaften");
  await field("Breite", 250);
  await expect(
    async () => (await clock.getAttribute("data-layout")) === "round",
  );
  assert.equal(await deadline(), after + 1000);
  await field("Breite", 660);
  await expect(
    async () => (await clock.getAttribute("data-layout")) === "wide",
  );
  assert.equal(await deadline(), after + 1000);
  await click("Eigenschaften ausblenden");
  await click("Werkzeuge ausblenden");
  await click("Vorherige Folie");
  await click("Nächste Folie");
  assert.equal(await deadline(), after + 1000);
  await page.reload();
  await waitMode("live");
  assert.equal(await deadline(), after + 1000);
  assert.equal(await clock.getAttribute("data-layout"), "wide");
  await click("Werkzeuge einblenden");
  const popupPromise = page.waitForEvent("popup");
  await click("Referentenansicht öffnen");
  const popup = await popupPromise;
  await popup.getByRole("heading", { name: "Referentenansicht" }).waitFor();
  await popup.getByRole("button", { name: "Zurück" }).click();
  await expect(async () => (await live()).index === 0);
  await popup.getByRole("button", { name: "Weiter" }).click();
  await popup.close();
  await stopTimerVideo();
  console.log(
    "PASS Live-Text, Folienwechsel, Referentenansicht, Wiederherstellung, Timer-Resize und Touch-Halten",
  );
  const finishVideo = await record(
    await ctx.newCDPSession(page),
    evidence + "/Unterrichtsfassung.webm",
  );
  await page.waitForTimeout(400);
  await click("Live-Präsentation beenden");
  await page.waitForTimeout(650);
  await click("Als Unterrichtsfassung speichern");
  await page.waitForTimeout(450);
  await page
    .getByLabel("Name der Unterrichtsfassung")
    .fill("Unterrichtsfassung Test");
  await click("Speichern");
  await waitMode("editor");
  await page.waitForTimeout(500);
  await click("Materialbibliothek");
  await page.waitForTimeout(800);
  await finishVideo();
  await click("Schließen");
  let w = await state();
  assert.equal(w.entries.length, 2);
  assert.equal(
    w.entries.find((e) => e.doc.name === "Licht und Schatten").doc.slides
      .length,
    5,
  );
  assert.equal(
    w.entries.find((e) => e.doc.name === "Unterrichtsfassung Test").doc.slides
      .length,
    6,
  );
  await click("Live präsentieren");
  await click("Werkzeuge einblenden");
  await click("Neue Folie");
  await click("Live-Präsentation beenden");
  await click("Änderungen verwerfen");
  await waitMode("editor");
  assert.equal(await page.locator(".thumb").count(), 6);
  await click("Live präsentieren");
  await click("Werkzeuge einblenden");
  await click("Neue Folie");
  await click("Live-Präsentation beenden");
  await click("Änderungen übernehmen");
  await waitMode("editor");
  assert.equal(await page.locator(".thumb").count(), 7);
  console.log("PASS Alle drei Abschlussentscheidungen");
  await click("Mehr");
  await click("PDF importieren");
  await page
    .locator('input[accept="application/pdf,.pdf"]')
    .setInputFiles(evidence + "/Beispiel-Licht-und-Schatten.pdf");
  await page.getByLabel("Seiten (leer für alle)").fill("1, 3");
  await click("Importieren");
  await expect(async () => (await page.locator(".thumb").count()) === 9);
  await click("Text hinzufügen");
  await paper.getByRole("textbox").fill("PDF-Überlagerung");
  await paper.getByRole("textbox").press("Escape");
  await click("Fett");
  await paper.locator(".element.selected b").waitFor();
  await click("Fixieren");
  await page.locator(".paper .element.selected").click();
  await page.keyboard.press("Delete");
  assert.match(await paper.innerText(), /PDF-Überlagerung/);
  await click("Entsperren");
  const count = await paper.locator(".element").count();
  await click("Duplizieren");
  assert.equal(await paper.locator(".element").count(), count + 1);
  await click("Rückgängig");
  assert.equal(await paper.locator(".element").count(), count);
  await click("Wiederholen");
  assert.equal(await paper.locator(".element").count(), count + 1);
  await page.keyboard.press("Control+a");
  await click("Gruppieren");
  await click("Gruppe auflösen");
  await click("Nach vorn");
  await click("Mehr");
  const downloaded = page.waitForEvent("download");
  await click("Projekt exportieren");
  const projectDownload = await downloaded;
  const bytes = await readFile(await projectDownload.path());
  const portable = JSON.parse(bytes);
  assert.equal(portable.slides.length, 9);
  assert.ok(
    Object.values(portable.media).some((v) =>
      v.startsWith("data:image/png;base64,"),
    ),
  );

  await click("Materialbibliothek");
  await click("Ordner");
  await page.getByLabel("Name", { exact: true }).fill("Versuche");
  await click("Speichern");
  await btn("Versuche").click();
  const file = page.locator('input[accept=".folio,application/json"]');
  await file.setInputFiles({
    name: "Rundreise.folio",
    mimeType: "application/json",
    buffer: bytes,
  });
  await expect(async () => (await state()).entries.length === 3);
  const copied = (await state()).entries.at(-1);
  assert.deepEqual(copied.doc.media, portable.media);
  assert.notEqual(copied.doc.id, portable.id);
  await file.setInputFiles({
    name: "Defekt.folio",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":99}'),
  });
  await page.getByRole("alert").waitFor();
  assert.equal((await state()).entries.length, 3);
  await page
    .getByRole("dialog", { name: "Hinweis" })
    .getByRole("button", { name: "Schließen", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "Favorit", exact: true }).click();
  await page.getByRole("button", { name: "Favoriten", exact: true }).click();
  assert.equal(await page.locator(".library-list article").count(), 1);
  await page.getByPlaceholder("Präsentationen suchen").fill("zz-leer");
  assert.equal(await page.locator(".library-list article").count(), 0);
  console.log(
    "PASS Portabler Projekt-Rundlauf mit Bilddaten, abgewiesene Fremdversion, Suche und Favoriten",
  );

  await click("Schließen");
  await page.reload();
  await waitMode("editor");
  w = await state();
  assert.equal(
    w.entries.find((e) => e.doc.id === w.active).doc.slides.length,
    9,
  );
  assert.ok(w.folders.some((f) => f.name === "Versuche"));
  console.log(
    "PASS PDF-Seitenimport, Textformatierung, Fixierung, Gruppen, Ebenen, Undo/Redo, Ordner und erneutes Öffnen",
  );
  await page.setViewportSize({ width: 820, height: 620 });
  await page.waitForTimeout(150);
  await thumb(1).click();
  await shot("05-Kleines-Fenster");
  assert.ok((await paper.boundingBox()).width > 350);
  assert.deepEqual(errors, []);
  await ctx.setOffline(true);
  await click("Live präsentieren");
  await click("Nächste Folie");
  await expect(async () => (await live()).index === 1);
  await click("Vorherige Folie");
  await expect(
    async () =>
      await paper
        .locator("img")
        .evaluateAll(
          (imgs) =>
            imgs.length > 0 &&
            imgs.every((i) => i.complete && i.naturalWidth > 0),
        ),
  );
  await ctx.setOffline(false);
  console.log(
    "PASS Kleines Fenster, Offline-Präsentation und keine unbehandelten Browserfehler",
  );
} finally {
  await browser?.close();
  server.kill();
}

async function record(cdp, videoPath) {
  const frameDir = await mkdtemp(join(tmpdir(), "folio-frames-"));
  const frames = [];
  let serial = Promise.resolve();
  cdp.on("Page.screencastFrame", (f) => {
    void cdp
      .send("Page.screencastFrameAck", { sessionId: f.sessionId })
      .catch(() => {});
    const file = "frame-" + String(frames.length).padStart(6, "0") + ".jpg";
    frames.push({ file, t: f.metadata.timestamp });
    serial = serial.then(() =>
      writeFile(join(frameDir, file), Buffer.from(f.data, "base64")),
    );
  });
  await cdp.send("Page.startScreencast", {
    format: "jpeg",
    quality: 74,
    maxWidth: 1120,
    maxHeight: 750,
    everyNthFrame: 2,
  });
  return async () => {
    await cdp.send("Page.stopScreencast");
    await cdp.detach();
    await serial;
    assert.ok(frames.length > 1);
    if (frames.length > 1) {
      let manifest = "";
      for (let i = 0; i < frames.length; i++) {
        manifest += "file '" + frames[i].file + "'\n";
        manifest +=
          "duration " +
          Math.max(
            0.03,
            (frames[i + 1]?.t ?? frames[i].t + 0.25) - frames[i].t,
          ) +
          "\n";
      }
      await writeFile(join(frameDir, "frames.txt"), manifest);
      execFileSync("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        join(frameDir, "frames.txt"),
        "-vf",
        "fps=12,scale=trunc(iw/2)*2:trunc(ih/2)*2",
        "-c:v",
        "libvpx-vp9",
        "-b:v",
        "0",
        "-crf",
        "38",
        "-threads",
        "2",
        videoPath,
      ]);
    }
    await rm(frameDir, { recursive: true, force: true });
  };
}
