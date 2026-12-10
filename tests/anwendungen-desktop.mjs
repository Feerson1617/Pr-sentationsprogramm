import { framePress } from "./frame-input.mjs";
import { createHash } from "node:crypto";
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, rm, writeFile, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { record } from "./record.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const model = process.env.FOLIO_THREE_BUILD;
const profile = await mkdtemp(join(tmpdir(), "folio-app-pruefung-")),
  docs = join(profile, "Dokumente");
await mkdir(docs, { recursive: true });
await writeFile(join(profile, "material.json"), JSON.stringify({ root: docs }));
await writeFile(
  join(docs, "Unterricht.folio"),
  JSON.stringify({
    version: 2,
    id: "anwendungen-test",
    name: "Modelle erkunden",
    width: 1280,
    height: 720,
    media: {},
    slides: Array.from({ length: 5 }, (_, i) => ({
      id: "untersuchung-" + i,
      name: "",
      bg: "#f4f3eb",
      notes: "",
      items: [],
    })),
  }),
);
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + profile,
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    ...(process.env.FOLIO_CONTAINER_TEST === "1" ? ["--no-sandbox"] : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: docs },
});
try {
  const p = await app.firstWindow();
  // The host Mac remains usable during this CDP test. Physical pointer motion must
  // not release Chromium's pointer capture in the middle of an automated drag.
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true);
    });
  p.setDefaultTimeout(10000);
  p.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  p.on("pageerror", (e) => console.error(e));
  await p.locator(".paper").waitFor();
  async function choose(path) {
    await app.evaluate(({ dialog }, f) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
    }, resolve(path));
  }
  await p.getByTitle("Anwendung einfügen").click();
  async function add(path, button, name) {
    await choose(path);
    await p.getByRole("button", { name: button, exact: true }).click();
    await p.getByLabel("Name", { exact: true }).fill(name);
    await p.getByRole("button", { name: "Speichern", exact: true }).click();
    await p.getByRole("button", { name, exact: true }).waitFor();
  }
  const zipFile = join(profile, "Kontrast.zip");
  execFileSync("zip", [
    "-q",
    "-j",
    zipFile,
    resolve("tests/anwendungen/kontrast.html"),
  ]);
  await add(zipFile, "ZIP-Paket", "Kontrast");
  await add("tests/anwendungen/pegel.html", "HTML-Datei", "Pegel");
  await add("tests/anwendungen/kamera.html", "HTML-Datei", "Kamerabild");
  if (model) await add(model, "Projektordner", "Auge in 3D");
  await p
    .getByRole("dialog", { name: "Anwendungen", exact: true })
    .getByTitle("Schließen")
    .click();
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.getByTitle("Werkzeuge einblenden").click();
  async function insert(name, scope) {
    await p.getByTitle("Anwendung einfügen").click();
    await p.getByLabel("Einfügen", { exact: true }).selectOption(scope);
    await p.getByRole("button", { name, exact: true }).click();
    await p.locator("iframe[title='" + name + "']").waitFor();
    return p.frameLocator("iframe[title='" + name + "']");
  }
  const frame = await insert("Kontrast", "global");
  await frame.getByRole("button").waitFor();
  assert.deepEqual(
    await frame
      .locator("body")
      .evaluate(() => [
        typeof window.folioDesktop,
        typeof window.require,
        location.protocol,
        isSecureContext,
      ]),
    ["undefined", "undefined", "folio-app:", true],
  );
  const proxy = await app.evaluate(({ session }) =>
    session.defaultSession.resolveProxy("https://example.invalid/"),
  );
  assert.match(proxy, /^PROXY 127\.0\.0\.1:\d+$/);
  console.log(
    "PASS Eigener sicherer Ursprung, keine Node-/Folio-Brücke, externes Ziel nur über lokalen Sperrproxy.",
  );
  async function switchContrast() {
    const frameBox = p.locator('iframe[title="Kontrast"]');
    const el = frame.getByRole("button");
    await el.evaluate(async (button) => {
      await document.fonts.ready;
      button.scrollIntoView({ block: "center" });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
    });
    const point = await el.evaluate((button) => {
      const r = button.getBoundingClientRect(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      if (document.elementFromPoint(x, y) !== button)
        throw Error("Schaltfläche ist innerhalb der Anwendung verdeckt.");
      return [x / innerWidth, y / innerHeight];
    });
    const r = await frameBox.boundingBox(),
      x = r.x + r.width * point[0],
      y = r.y + r.height * point[1];
    const hit = await p.evaluate(
      ([x, y]) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 200),
      [x, y],
    );
    assert.match(hit ?? "", /^<iframe/);
    const previous = await frame.locator("#stand").innerText();
    await p.mouse.click(x, y);
    try {
      await frame
        .getByText(previous === "Hell" ? "Dunkel" : "Hell", { exact: true })
        .waitFor();
    } catch (error) {
      console.log(
        "Treffpunkt",
        x,
        y,
        r,
        point,
        "Frame",
        await frameBox.getAttribute("src"),
        "Innen",
        await el.evaluate((b) => [
          b.getBoundingClientRect().toJSON(),
          innerWidth,
          innerHeight,
          document.readyState,
          typeof b.onclick,
        ]),
      );
      await p.screenshot({ path: join(profile, "Treffpunkt.png") });
      throw error;
    }
  }
  await frame.getByRole("button").press("Enter");
  await frame.getByText("Dunkel", { exact: true }).waitFor();
  const original = await p
    .locator("iframe[title=Kontrast]")
    .getAttribute("src");
  const element = p.locator(".paper [data-kind=app]").first();
  const geometry = () =>
    element.evaluate((el) => [
      el.style.left,
      el.style.top,
      el.style.width,
      el.style.height,
      el.style.zIndex,
      el.style.transform,
    ]);
  await p.getByTitle("Form hinzufügen").click();
  await p.getByRole("button", { name: "Rechteck", exact: true }).click();
  const foreground = p.locator(".paper [data-kind=shape]");
  assert.ok(
    Number(await foreground.evaluate((el) => el.style.zIndex)) >
      Number((await geometry())[4]),
  );
  await p.getByTitle("Auswählen oder verschieben · Kontrast").click();
  const initial = await geometry();
  const frameWidth = () => frame.locator("body").evaluate(() => innerWidth);
  const originalWidth = await frameWidth();
  await p.getByRole("button", { name: "Maximieren", exact: true }).click();
  assert.ok((await frameWidth()) > originalWidth);
  assert.ok(
    Number((await geometry())[4]) >
      Number(await foreground.evaluate((el) => el.style.zIndex)),
  );
  await switchContrast();
  await frame.getByText("Hell", { exact: true }).waitFor();
  await switchContrast();
  await frame.getByText("Dunkel", { exact: true }).waitFor();
  await p.getByRole("button", { name: "Größe wiederherstellen" }).click();
  assert.deepEqual(await geometry(), initial);
  await p.getByLabel("Seitenverhältnis beibehalten").check();
  await p.getByRole("button", { name: "Maximieren", exact: true }).click();
  assert.equal(await frameWidth(), originalWidth);
  assert.ok(
    await p
      .locator("iframe[title=Kontrast]")
      .evaluate((el) => el.getBoundingClientRect().width > el.offsetWidth),
  );
  await p.getByRole("button", { name: "Größe wiederherstellen" }).click();
  assert.deepEqual(await geometry(), initial);
  console.log(
    "PASS ZIP-Import, ansprechbares maximiertes Fenster über Deckelement, responsiver und fester Viewport sowie exakte Geometrie und Ebene nach Wiederherstellung.",
  );
  await p.getByTitle("Werkzeuge ausblenden").click();
  await p.getByTitle("Nächste Folie").click();
  await frame.getByText("Dunkel", { exact: true }).waitFor();
  assert.equal(
    original,
    await p.locator("iframe[title=Kontrast]").getAttribute("src"),
  );
  await p.getByTitle("Werkzeuge einblenden").click();
  await p.getByTitle("Auswählen oder verschieben · Kontrast").click();
  await p
    .getByRole("button", { name: "Anwendung schließen", exact: true })
    .click();
  assert.equal(await p.locator("iframe[title=Kontrast]").count(), 0);
  console.log(
    "PASS Interaktion, Maximieren, Wiederherstellen, Werkzeuge, Folienwechsel und Schließen der isolierten HTML-Anwendung.",
  );
  if (model) {
    const host = await insert("Auge in 3D", "global");
    await host.locator('button[data-open="eye"]').first().click();
    const modelFrame = host.frameLocator("iframe").first();
    await modelFrame.locator("canvas").waitFor();
    const nested = p
      .frames()
      .find(
        (f) =>
          f.parentFrame()?.url().startsWith("folio-app:") &&
          f.url() !== "about:blank",
      );
    assert.ok(nested);
    await nested.waitForFunction(
      () => window.Augenblick?.renderer?.info.render.triangles > 0,
    );
    console.log(
      "Gerenderte Dreiecke im Originalmodell:",
      await nested.evaluate(
        () => window.Augenblick.renderer.info.render.triangles,
      ),
    );
    const memory = () =>
      app.evaluate(({ app }) =>
        Math.round(
          app.getAppMetrics().reduce((s, p) => s + p.memory.workingSetSize, 0) /
            1024,
        ),
      );
    console.log(
      "Linux-Prozessspeicher mit laufendem Originalmodell (MiB)",
      await memory(),
    );
    const real = await modelFrame
      .locator("canvas")
      .evaluate(
        (canvas) =>
          !!(canvas.getContext("webgl2") || canvas.getContext("webgl")),
      );
    assert.equal(real, true);
    await modelFrame.locator("#whole-button").click();
    await p.getByTitle("Nächste Folie").click();
    assert.equal(
      await modelFrame.locator("#whole-button").getAttribute("aria-pressed"),
      "true",
    );
    const visual = p.locator(".paper [data-kind=app]");
    await p.getByTitle("Auswählen oder verschieben · Auge in 3D").click();
    const beforeFrames = await modelFrame
      .locator("canvas")
      .evaluate((el) => ({ url: location.href, t: performance.timeOrigin }));
    for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
      const handle = p.locator('.paper [data-grip="' + dir + '"]'),
        r = await handle.boundingBox(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      await p.keyboard.down("Alt");
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(
        x + (dir.includes("e") ? 5 : dir.includes("w") ? -5 : 0),
        y + (dir.includes("s") ? 5 : dir.includes("n") ? -5 : 0),
        { steps: 3 },
      );
      await p.mouse.up();
      await p.keyboard.up("Alt");
    }
    assert.deepEqual(
      await modelFrame
        .locator("canvas")
        .evaluate((el) => ({ url: location.href, t: performance.timeOrigin })),
      beforeFrames,
    );
    console.log(
      "PASS Acht Griffe am laufenden WebGL-Modell, gleicher Frame und Zustand.",
    );
    const cmd = process.platform === "darwin" ? "Meta" : "Control";
    await p.getByTitle("Text hinzufügen").click();
    await p.locator(".paper").focus();
    await p.keyboard.press(cmd + "+a");
    await p.keyboard.press(cmd + "+g");
    assert.ok((await p.locator(".paper .element.selected").count()) >= 2);
    const groupGrip = p.locator('.paper [data-grip="se"]'),
      groupBox = await groupGrip.boundingBox();
    await p.keyboard.down("Alt");
    await p.mouse.move(
      groupBox.x + groupBox.width / 2,
      groupBox.y + groupBox.height / 2,
    );
    await p.mouse.down();
    await p.mouse.move(groupBox.x + 24, groupBox.y + 18, { steps: 4 });
    await p.mouse.up();
    await p.keyboard.up("Alt");
    assert.deepEqual(
      await modelFrame
        .locator("canvas")
        .evaluate(() => ({ url: location.href, t: performance.timeOrigin })),
      beforeFrames,
    );
    assert.equal(
      await modelFrame.locator("#whole-button").getAttribute("aria-pressed"),
      "true",
    );
    await p.keyboard.press(cmd + "+z");
    await p.keyboard.press(cmd + "+z");
    await p.keyboard.press(cmd + "+z");
    console.log(
      "PASS Folienübergreifendes WebGL-Modell mit Text gruppiert, proportional gezogen und rückgängig gemacht. Gleicher Frame und Modellzustand.",
    );
    const cdp = await p.context().newCDPSession(p),
      stop = await record(cdp, "evidence/Anwendung-Unterricht.webm");
    await p.getByTitle("Tafel", { exact: true }).click();
    await modelFrame
      .locator("canvas")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    const canvas = await visual.boundingBox(),
      cx = canvas.x + canvas.width * 0.5,
      cy = canvas.y + canvas.height * 0.44;
    console.log(
      "WebGL-Testpunkt",
      cx,
      cy,
      "Tafeleingabe",
      await p.locator(".board-input").boundingBox(),
    );
    await p.mouse.move(cx - 35, cy);
    await p.mouse.down();
    await p.mouse.move(cx + 35, cy, { steps: 10 });
    await p.mouse.up();
    await p.getByRole("button", { name: "Auswählen", exact: true }).click();
    const atCursor = () =>
      p.evaluate(
        ([x, y]) =>
          document
            .elementFromPoint(x, y)
            ?.closest("[data-kind]")
            ?.getAttribute("data-kind"),
        [cx, cy],
      );
    if ((await atCursor()) !== "app") {
      console.log(
        "Treffziel",
        await p.evaluate(
          ([x, y]) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 200),
          [cx, cy],
        ),
        "Striche",
        await p.locator(".paper [data-kind=ink]").count(),
      );
    }
    assert.equal(await atCursor(), "app");
    await p.screenshot({ path: "evidence/Tafel-WebGL.png" });
    await p.getByTitle("Werkzeuge einblenden").click();
    const line = p.locator(".paper [data-kind=ink] path").last();
    const strokePoint = await line.evaluate(async (path) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const pt = path
        .getPointAtLength(path.getTotalLength() * 0.5)
        .matrixTransform(path.getScreenCTM());
      return [
        pt.x,
        pt.y,
        document
          .elementFromPoint(pt.x, pt.y)
          ?.closest("[data-kind]")
          ?.getAttribute("data-kind"),
      ];
    });
    assert.equal(strokePoint[2], "ink");
    await p.mouse.click(strokePoint[0], strokePoint[1], { button: "right" });
    await p
      .getByRole("button", { name: "Ganz nach hinten", exact: true })
      .click();
    await p.getByTitle("Werkzeuge ausblenden").click();
    assert.equal(await atCursor(), "app");
    assert.equal(
      await modelFrame.locator("#whole-button").getAttribute("aria-pressed"),
      "true",
    );
    await modelFrame.locator("#whole-button").click();
    await modelFrame.locator("#whole-button").click();
    await p.getByTitle("Werkzeuge einblenden").click();
    console.log(
      "PASS Vektorstrich über laufendem WebGL-Modell empfängt Eingabe. Nach Ebenenwechsel trifft derselbe Punkt das Modell. Modellinstanz und Bedienung erhalten.",
    );
    await p.getByTitle("Text hinzufügen").click();
    await p.locator(".paper [contenteditable=true]").fill("Auge in 3D");
    await p.keyboard.press("Escape");
    await modelFrame
      .locator("canvas")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    const textGeometry = p.locator("details.geometry");
    await textGeometry.locator("summary").click();
    for (const [name, n] of [
      ["X", 390],
      ["Y", 355],
      ["Breite", 290],
      ["Höhe", 86],
    ]) {
      const input = textGeometry.getByLabel(name, { exact: true });
      await input.fill(String(n));
      await input.press("Enter");
    }
    const hit = () =>
      p
        .locator(".paper [data-kind=text]")
        .last()
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          return document
            .elementFromPoint(r.left + r.width * 0.5, r.top + r.height * 0.7)
            ?.closest("[data-kind]")
            ?.getAttribute("data-kind");
        });
    assert.equal(await hit(), "text");
    await p
      .locator("details")
      .filter({ has: p.locator("summary", { hasText: "Anordnen" }) })
      .locator("summary")
      .click();
    await p
      .getByRole("button", { name: "Ganz nach hinten", exact: true })
      .click();
    assert.equal(await hit(), "app");
    await p
      .getByRole("button", { name: "Ganz nach vorne", exact: true })
      .click();
    assert.equal(await hit(), "text");
    await p.getByTitle("Form hinzufügen").click();
    await p.getByRole("button", { name: "Rechteck", exact: true }).click();
    const geometry = p.locator("details.geometry");
    if (!(await geometry.evaluate((el) => el.open)))
      await geometry.locator("summary").click();
    for (const [name, n] of [
      ["X", 630],
      ["Y", 470],
      ["Breite", 140],
      ["Höhe", 45],
    ]) {
      const input = geometry.getByLabel(name, { exact: true });
      await input.fill(String(n));
      await input.press("Enter");
    }
    const shapeHit = await p
      .locator(".paper [data-kind=shape]")
      .evaluate((el) => {
        const r = el.getBoundingClientRect();
        return document
          .elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
          ?.closest("[data-kind]")
          ?.getAttribute("data-kind");
      });
    assert.equal(shapeHit, "shape");
    assert.equal(
      await modelFrame.locator("#whole-button").getAttribute("aria-pressed"),
      "true",
    );
    await p.getByTitle("Werkzeuge ausblenden").click();
    await p.waitForTimeout(600);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: "evidence/Anwendung-ThreeJS.png" });
    const same = await modelFrame
      .locator("#whole-button")
      .getAttribute("aria-pressed");
    assert.equal(same, "true");
    await stop();
    await p.getByTitle("Werkzeuge einblenden").click();
    await p.getByTitle("Auswählen oder verschieben · Auge in 3D").click();
    await p
      .getByRole("button", { name: "Anwendung schließen", exact: true })
      .click();
    await visual.waitFor({ state: "detached" });
    console.log("Linux-Prozessspeicher nach Schließen (MiB)", await memory());
    console.log(
      "PASS Originalmodell Augenblick: echter WebGL-Kontext, Wechsel zum ganzen Auge, gleicher Zustand nach Folienwechsel und Textebene, Modell geschlossen.",
    );
  }
  const mic = await insert("Pegel", "temporary");
  await app.evaluate(({ dialog }) => {
    globalThis.folioMediaChoices = [];
    dialog.showMessageBox = async (_w, opt) => {
      globalThis.folioMediaChoices.push(opt.message);
      return { response: globalThis.folioMediaChoices.length === 1 ? 0 : 1 };
    };
  });
  await framePress(p, mic.getByRole("button"));
  await mic
    .getByText("NotAllowedError")
    .waitFor()
    .catch(async (e) => {
      console.error(
        "Mikrofon-Teststatus",
        await mic.locator("output").innerText(),
        await app.evaluate(() => globalThis.folioMediaChoices),
      );
      throw e;
    });
  await framePress(p, mic.getByRole("button"));
  await mic.getByText("Signal", { exact: true }).waitFor();
  await p.getByTitle("Nächste Folie").click();
  await mic.getByText("Signal", { exact: true }).waitFor();
  await p
    .getByRole("status")
    .filter({ hasText: "Mikrofon freigegeben" })
    .waitFor();
  const choices = await app.evaluate(() => globalThis.folioMediaChoices);
  assert.equal(choices.length, 2);
  await p.getByTitle("Auswählen oder verschieben · Pegel").click();
  await p
    .getByRole("button", { name: "Neu starten · Freigaben widerrufen" })
    .click();
  await mic.getByText("Bereit", { exact: true }).waitFor();
  assert.equal(
    await p.getByText("Mikrofon freigegeben", { exact: true }).count(),
    0,
  );
  await framePress(p, mic.getByRole("button"));
  await mic.getByText("Signal", { exact: true }).waitFor();
  assert.equal(
    (await app.evaluate(() => globalThis.folioMediaChoices)).length,
    3,
  );
  await p
    .getByRole("button", { name: "Anwendung schließen", exact: true })
    .click();
  console.log(
    "PASS Synthetischer Mikrofoneingang in Electron: Verweigern, getrennte ausdrückliche Freigabe, Signal des synthetischen Geräts und Folienwechsel. Frame geschlossen.",
  );
  const camera = await insert("Kamerabild", "slide");
  await framePress(p, camera.getByRole("button"));
  await camera.getByText("Bild aktiv", { exact: true }).waitFor();
  await p.getByText("Kamera freigegeben", { exact: true }).waitFor();
  const oldCamera = await p
    .locator("iframe[title=Kamerabild]")
    .getAttribute("src");
  await p
    .getByRole("button", { name: "Neu starten · Freigaben widerrufen" })
    .click();
  await camera.getByText("Bereit", { exact: true }).waitFor();
  assert.notEqual(
    await p.locator("iframe[title=Kamerabild]").getAttribute("src"),
    oldCamera,
  );
  assert.equal(
    await p.getByText("Kamera freigegeben", { exact: true }).count(),
    0,
  );
  await framePress(p, camera.getByRole("button"));
  await camera.getByText("Bild aktiv", { exact: true }).waitFor();
  assert.equal(
    (await app.evaluate(() => globalThis.folioMediaChoices)).length,
    5,
  );
  await p
    .getByRole("button", { name: "Anwendung schließen", exact: true })
    .click();
  console.log(
    "PASS Virtuelle Kamera: Bildstrom aktiv, Widerruf, neue Instanz verlangt erneut ausdrückliche Freigabe, Schließen.",
  );
  await insert("Kontrast", "slide");
  await p.getByTitle("Live-Präsentation beenden").click();
  await p
    .getByRole("button", { name: "Änderungen übernehmen", exact: true })
    .click();
  await p
    .getByRole("button", { name: "Materialbibliothek", exact: true })
    .click();
  const article = p
      .locator(".library-list article")
      .filter({ hasText: "Modelle erkunden" }),
    path = join(profile, "Transport.folio"),
    pdf = join(profile, "Anwendung.pdf");
  async function saveTo(path) {
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
    }, path);
  }
  await saveTo(path);
  await article.getByTitle("Projektaktionen").click();
  await article.getByRole("button", { name: "Projekt exportieren" }).click();
  const waitFile = async (f) => {
    for (let i = 0; i < 100; i++) {
      if (
        await readFile(f).then(
          () => true,
          () => false,
        )
      )
        return;
      await p.waitForTimeout(100);
    }
    throw Error("Export fehlt");
  };
  await waitFile(path);
  assert.equal((await readFile(path)).subarray(0, 2).toString(), "PK");
  await saveTo(pdf);
  await article.getByTitle("Als PDF exportieren").click();
  await p.getByRole("button", { name: "Exportieren", exact: true }).click();
  await waitFile(pdf);
  assert.match(
    execFileSync("pdftotext", [pdf, "-"], { encoding: "utf8" }),
    /Kontrast/,
  );
  await p
    .locator('input[accept=".folio,application/json"]')
    .setInputFiles(path);
  await p.waitForFunction(
    () => document.querySelectorAll(".library-list article").length === 2,
  );
  console.log(
    "PASS Übernommene Unterrichtsfassung aus Bibliothek als eigenständiges Binärpaket exportiert, wieder importiert und im PDF durch lesbare statische Darstellung ersetzt.",
  );
  await p
    .getByRole("dialog", { name: "Materialbibliothek" })
    .getByTitle("Schließen")
    .click();
  const data = await readFile("tests/anwendungen/kontrast.html"),
    hash = createHash("sha256").update(data).digest("hex");
  await rm(join(docs, ".folio-apps", "blobs", hash));
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p
    .getByRole("dialog", { name: "Unterrichtsmaterial unvollständig" })
    .waitFor();
  await p.screenshot({ path: "evidence/Unterrichtsbereitschaft.png" });
  await p.getByRole("button", { name: "Trotzdem präsentieren" }).click();
  await p.getByTitle("Werkzeuge einblenden").waitFor();
  console.log(
    "PASS Fehlender synchronisierter HTML-Bestand vor dem Live-Start gemeldet. Übrige Unterrichtsstunde lässt sich ausdrücklich fortsetzen.",
  );
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
