import { _electron } from "playwright-core";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { blank, item } from "../src/model.ts";
import { workshop, newCard } from "../src/workshop.ts";
import { visibleResult } from "../src/results.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";

const base = process.env.FOLIO_APP,
  out = join(process.env.RUNNER_TEMP, "Bibliothekspruefung");
assert.ok(base?.endsWith("Folio.app"));
const tmp = await fs.realpath(await fs.mkdtemp(join(tmpdir(), "folio-ort-")));
const profile = join(tmp, "Profil"),
  home = join(tmp, "Zuhause"),
  root = join(tmp, "Bestehend"),
  dest = join(tmp, "Folio"),
  rescue = join(tmp, "Lokale Kopien");
for (const dir of [
  profile,
  join(home, "Library/Application Support"),
  root,
  dest,
  rescue,
  out,
])
  await fs.mkdir(dir, { recursive: true });
const cfg = join(profile, "material.json");
await fs.writeFile(cfg, JSON.stringify({ root }));
const seed = blank("Schulweg");
seed.slides[0].items.push(
  item("workshop", {
    x: 10,
    y: 15,
    w: 1220,
    h: 670,
    workshop: {
      ...workshop("balance"),
      cards: [{ ...newCard("Sicherer Übergang"), position: -0.6 }],
    },
  }),
);
seed.slides[0].states = [visibleResult(seed, seed.slides[0])];
seed.version = 4;
const source = join(root, "Neutral.folio"),
  bytes = JSON.stringify({
    ...seed,
    library: { folder: "", favorite: true, touched: Date.now() },
  });
await fs.writeFile(source, bytes);
const hash = (v) => createHash("sha256").update(v).digest("hex");
let app, p;
const errors = [];
const btn = (name, where = p) =>
  where.getByRole("button", { name, exact: true });
const fill = async (label, text, confirm = "Speichern") => {
  const d = p.getByRole("dialog", { name: label, exact: true });
  await d.locator("input").first().fill(text);
  await btn(confirm, d).click();
};
async function flush() {
  assert.equal(await p.evaluate(() => window.folioFlushForClose()), true);
}
async function launch() {
  app = await _electron.launch({
    executablePath: join(base, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile, "--use-fake-device-for-media-stream"],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: join(tmp, "Dokumente"),
    },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(10500);
  p.on("pageerror", (err) => errors.push(err.message));
  assert.equal(
    await app.evaluate(({ app }) => app.getPath("userData")),
    profile,
  );
  await p.locator(".paper").waitFor();
}
async function shot(name) {
  await p.waitForTimeout(300);
  await nativeScreenshot(app, join(out, name + ".png"));
}
async function choose(folder) {
  await app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async (_w, options) => {
      if (!options.properties.includes("openDirectory"))
        throw Error("Falscher Auswahldialog");
      return { canceled: false, filePaths: [path] };
    };
  }, folder);
}
async function settings() {
  await btn("Materialbibliothek").click();
  await p.locator(".storage-options summary").click();
}
async function assign(where, button) {
  await choose(where);
  await Promise.all([p.waitForEvent("load"), btn(button).click()]);
  await p.locator(".paper").waitFor();
  assert.equal(
    await fs.realpath(JSON.parse(await fs.readFile(cfg, "utf8")).root),
    await fs.realpath(where),
  );
}
async function rename(text) {
  await p.locator(".crumb-doc").click();
  await fill("Präsentation umbenennen", text);
  await p.locator(".crumb-doc").filter({ hasText: text }).waitFor();
}
async function newFolder(name) {
  await btn("Ordner").click();
  await fill("Neuer Ordner", name);
  await flush();
  const button = p.locator(".folder-list button").filter({ hasText: name });
  if (await button.isVisible()) await button.click();
}
async function local() {
  await launch();
  await settings();
  await shot("Einstellungen");
  await assign(dest, "Bibliothek übernehmen");
  assert.equal(await fs.readFile(source, "utf8"), bytes);
  const transferred = JSON.parse(
    await fs.readFile(join(dest, "Schulweg.folio"), "utf8"),
  );
  assert.deepEqual(
    transferred.slides[0].states,
    JSON.parse(bytes).slides[0].states,
  );
  await settings();
  await shot("Übernahme");
  console.log(
    "PASS getrennter Profilpfad, geprüfte Übernahme und unveränderte Quelle",
  );
  await p.locator(".storage-options summary").click();
  await newFolder("Biologie");
  await newFolder("Klasse 8");
  await btn("Neu").click();
  const d = p.getByRole("dialog").last();
  await d.locator("input").first().fill("Sinne");
  await btn("Speichern", d).click();
  await p.locator(".crumb-doc").filter({ hasText: "Sinne" }).waitFor();
  await rename("Ökologie");
  const folder = join(dest, "Biologie", "Klasse 8");
  const file = join(folder, "Ökologie.folio");
  for (let i = 0; i < 100; i++) {
    if (
      await fs.access(file).then(
        () => true,
        () => false,
      )
    )
      break;
    await p.waitForTimeout(100);
  }
  const edited = JSON.parse(await fs.readFile(file, "utf8"));
  assert.equal(edited.name, "Ökologie");
  const saved = p.getByLabel("Lokal gespeichert", { exact: true });
  await saved.waitFor();
  assert.match(
    await saved.getAttribute("title"),
    /Übertragungsstand im Finder/,
  );
  await shot("Automatisch gespeichert");
  await btn("Materialbibliothek").click();
  await shot("Ordner");
  const list = [];
  async function copy(dir, sub = "") {
    for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
      if (ent.name.startsWith(".")) continue;
      const path = join(dir, ent.name),
        rel = join(sub, ent.name),
        target = join(out, "Folio", rel);
      if (ent.isDirectory()) {
        list.push(rel + "/");
        await copy(path, rel);
        continue;
      }
      assert.ok(ent.name.endsWith(".folio"));
      await fs.mkdir(join(target, ".."), { recursive: true });
      const data = await fs.readFile(path);
      await fs.writeFile(target, data);
      list.push(rel + " · " + hash(data));
    }
  }
  await copy(dest);
  await fs.writeFile(
    join(out, "Ordnerstruktur.txt"),
    "Tatsächliche Dateiliste der Testbibliothek und SHA256 der Präsentationen. Ausgeblendete Verwaltungsdateien sind ausgelassen.\n\n" +
      list.join("\n") +
      "\n",
  );
  console.log(
    "PASS verschachtelte Finder-Ordner, Umbenennen und automatische Speicherung",
  );
  const proc = app.process();
  const ended = new Promise((r) => proc.once("exit", r));
  proc.kill("SIGKILL");
  await ended;
  app = null;
  await launch();
  await p.locator(".crumb-doc").filter({ hasText: "Ökologie" }).waitFor();
  await shot("Wiederhergestellt");
  console.log(
    "PASS unerwartetes Programmende nach automatischer Speicherung, aktiver Bestand und letzter Name wiederhergestellt",
  );
  const send = async (path) =>
    app.evaluate(
      ({ app }, file) => app.emit("open-file", { preventDefault() {} }, file),
      path,
    );
  const partner = join(tmp, "Probetag.folio");
  const example = {
    ...seed,
    name: "Probetag",
    slides: [...seed.slides, ...blank("Teil zwei").slides],
  };
  await fs.writeFile(partner, JSON.stringify(example));
  await send(partner);
  await p.locator(".crumb-doc").filter({ hasText: "Probetag" }).waitFor();
  await flush();
  await send(partner);
  await p.getByText("Bereits geöffnet", { exact: true }).waitFor();
  await send(file);
  await p.locator(".crumb-doc").filter({ hasText: "Ökologie" }).waitFor();
  await btn("Materialbibliothek").click();
  const tile = p.locator(".lib-name").filter({ hasText: "Probetag" });
  assert.equal(await tile.count(), 1);
  await tile.locator("..").getByTitle("Projektaktionen").click();
  await btn("Folien übernehmen").click();
  await p.locator(".take-slides button").nth(1).click();
  await p.locator(".take-slides button").first().click();
  assert.ok(
    (await p.locator(".take-slides .fitted").first().boundingBox()).width > 160,
  );
  await shot("Mehrfachauswahl");
  await btn("Einfügen (2)").click();
  await p.locator(".paper .work-card").first().waitFor();
  await flush();
  const combined = JSON.parse(await fs.readFile(file, "utf8"));
  assert.equal(combined.slides.length, 3);
  assert.equal(combined.slides[1].states.length, 1);
  assert.equal(await fs.readFile(partner, "utf8"), JSON.stringify(example));
  console.log(
    "PASS zugestelltes Finder-Ereignis, kein Doppelimport, Auswahl mit Ergebnis und Original unverändert",
  );
  const next = join(folder, "Extern.folio");
  await fs.rename(file, next);
  await btn("Dateiänderungen laden").click();
  await p.locator(".crumb-doc").filter({ hasText: "Extern" }).waitFor();
  console.log("PASS externe Umbenennung erkannt und geladen");
  const foreign = JSON.stringify({
    ...edited,
    name: "Extern",
    slides: edited.slides.map((s) => ({ ...s, name: "Externer Stand" })),
  });
  await fs.writeFile(next, foreign);
  await rename("Lokale Arbeit");
  await p.locator(".save-status.error").waitFor();
  assert.equal(await fs.readFile(next, "utf8"), foreign);
  assert.doesNotMatch(
    await p.getByRole("alert").innerText(),
    /library-save|Error invoking|\/Users\//,
  );
  await shot("Konflikt");
  await choose(rescue);
  await btn(
    "Kopie sichern",
    p.getByRole("dialog", { name: "Hinweis" }),
  ).click();
  await p.getByRole("dialog", { name: "Separate Kopie gespeichert" }).waitFor();
  const copies = (await fs.readdir(rescue)).filter((n) => n.endsWith(".folio"));
  assert.equal(copies.length, 1);
  assert.equal(
    JSON.parse(await fs.readFile(join(rescue, copies[0]), "utf8")).name,
    "Lokale Arbeit",
  );
  assert.equal(await fs.readFile(next, "utf8"), foreign);
  console.log(
    "PASS externer Inhalt unangetastet, Notfallkopie unabhängig lesbar",
  );
  assert.deepEqual(errors, []);
}
try {
  await local();
} catch (e) {
  if (app && p) await shot("Diagnose").catch(() => {});
  throw e;
} finally {
  if (app) app.process().kill("SIGKILL");
  await fs.rm(tmp, { recursive: true, force: true });
}
