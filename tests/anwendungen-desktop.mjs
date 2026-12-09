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
  await add("tests/anwendungen/kontrast.html", "HTML-Datei", "Kontrast");
  await add("tests/anwendungen/pegel.html", "HTML-Datei", "Pegel");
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
  await frame.getByRole("button").click();
  await frame.getByText("Dunkel", { exact: true }).waitFor();
  const original = await p
    .locator("iframe[title=Kontrast]")
    .getAttribute("src");
  await p.getByRole("button", { name: "Maximieren", exact: true }).click();
  await frame.getByText("Dunkel", { exact: true }).waitFor();
  await p.getByRole("button", { name: "Größe wiederherstellen" }).click();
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
    const cdp = await p.context().newCDPSession(p),
      stop = await record(cdp, "evidence/Anwendung-Unterricht.webm");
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
  await mic.getByRole("button").click();
  await mic.getByText("NotAllowedError").waitFor();
  await mic.getByRole("button").click();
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
    .getByRole("button", { name: "Anwendung schließen", exact: true })
    .click();
  console.log(
    "PASS Technischer Mikrofonersatz auf Linux: Verweigern, getrennte ausdrückliche Freigabe, Signal des synthetischen Geräts und Folienwechsel. Frame geschlossen.",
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
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
