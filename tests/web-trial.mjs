import { chromium, webkit } from "playwright-core";
import { createServer } from "node:http";
import { mkdir, mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import mime from "mime-types";
import resources from "../desktop/app-resources.cjs";

const [zip, samples, out, engine = "chromium"] = process.argv.slice(2);
const work = await mkdtemp(join(tmpdir(), "folio-sco-"));
const root = join(work, "package");
await mkdir(out, { recursive: true });
execFileSync("python3", [
  "-c",
  `
import sys,zipfile,xml.etree.ElementTree as ET
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None
 r=ET.fromstring(z.read("imsmanifest.xml")).find(".//{*}resource")
 assert r.get("{http://www.adlnet.org/xsd/adlcp_rootv1p2}scormtype")=="sco"
 assert r.get("href")=="index.html" and b"folio-web-test" in z.read("index.html")
 assert set(z.namelist())=={f.get("href") for f in r.findall("{*}file")}|{"imsmanifest.xml"}
 z.extractall(sys.argv[2])`,
  zip,
  root,
]);
const server = createServer(async (req, res) => {
  const path = resolve(root, "." + decodeURIComponent(req.url.split("?")[0]));
  if (req.url === "/lms") {
    res.setHeader("Content-Type", "text/html");
    return res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><script>
      window.calls=[];window.API={LMSInitialize:v=>(calls.push(["init",v]),"true"),LMSFinish:v=>(calls.push(["finish",v]),"true"),LMSSetValue:()=>calls.push(["unexpected"])};
    </script><iframe title="Folio" style="border:0;position:fixed;inset:0;width:100%;height:100%" src="./index.html" allow="fullscreen 'none'"></iframe>`);
  }
  if (path.startsWith(root + sep)) {
    try {
      const data = await readFile(path);
      res.setHeader(
        "Content-Type",
        mime.lookup(path) || "application/octet-stream",
      );
      res.end(data);
      return;
    } catch {}
  }
  res.writeHead(404);
  res.end();
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const host = "http://127.0.0.1:" + server.address().port;
const errors = [],
  requests = [];
let b, p, frame, downloads;
const btn = (name, where = frame) =>
  where.getByRole("button", { name, exact: true });
const shot = async (n) => p.screenshot({ path: join(out, n + ".png") });
const hash = (d) => createHash("sha256").update(d).digest("hex");
async function launch() {
  const type = engine === "webkit" ? webkit : chromium;
  b = await type.launch({
    headless: true,
    executablePath:
      engine === "webkit" ? process.env.WEBKIT_PATH : process.env.CHROMIUM_PATH,
    args: engine === "webkit" ? [] : ["--mute-audio"],
  });
  const ctx = await b.newContext({
    hasTouch: true,
    viewport: { width: 1180, height: 820 },
    acceptDownloads: true,
    isMobile: true,
  });
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(host + "/") || !url.startsWith("http"))
      return route.continue();
    requests.push(url);
    return route.abort();
  });
  p = await ctx.newPage();
  downloads = 0;
  p.on("download", () => downloads++);
  p.setDefaultTimeout(7500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning")
      console.log("Browser", m.text().slice(0, 200));
  });
  await p.goto(host + "/lms");
  frame = p.frameLocator("iframe");
  await frame.locator(".studio.editor").waitFor();
  await frame.locator(".trial-save").waitFor();
  assert.deepEqual(await p.evaluate(() => calls), [["init", ""]]);
  assert.equal(await frame.locator(".work-card").count(), 0);
  console.log(
    "Start",
    engine,
    b.version(),
    await p.evaluate(() => [innerWidth, innerHeight, navigator.maxTouchPoints]),
  );
}
async function quit() {
  const databases = await p.evaluate(async () =>
    indexedDB.databases ? await indexedDB.databases() : undefined,
  );
  if (databases) assert.equal(databases.length, 0);
  await p.locator("iframe").evaluate((f) => (f.src = "about:blank"));
  await p.waitForFunction(() => window.calls.some(([k]) => k === "finish"));
  assert.deepEqual(await p.evaluate(() => calls), [
    ["init", ""],
    ["finish", ""],
  ]);
  await b.close();
  b = undefined;
}
async function choose(path) {
  await frame.locator(".breadcrumb").tap();
  const chooser = p.waitForEvent("filechooser");
  await frame.getByText("Importieren", { exact: true }).first().tap();
  await (await chooser).setFiles(path);
}
async function openFile(path) {
  await choose(path);
  await frame
    .getByRole("dialog", { name: "Materialbibliothek", exact: true })
    .waitFor({ state: "detached" });
  await frame.locator(".paper .work-card").first().waitFor();
  if (/Medien|Paket/.test(path.split(sep).pop())) {
    const info = frame.getByRole("dialog", { name: "Hinweis" });
    await info.getByText(/Nur als Vorschau verfügbar/).waitFor();
    await btn("Schließen", info).first().tap();
  }
}
async function write(n) {
  const save = frame.locator(".trial-save");
  await save.evaluate((button) => {
    window.exportEvents = [];
    for (const name of ["pointerdown", "pointerup", "click"])
      button.addEventListener(
        name,
        (e) =>
          window.exportEvents.push([
            e.type,
            e.isTrusted,
            navigator.userActivation?.isActive,
          ]),
        { once: true },
      );
    document.addEventListener(
      "click",
      (e) => {
        if (e.target instanceof HTMLAnchorElement)
          window.exportEvents.push([
            "download",
            e.target.download.endsWith(".folio"),
            navigator.userActivation?.isActive,
          ]);
      },
      { once: true },
    );
  });
  const prior = downloads;
  const [file] = await Promise.all([
    p.waitForEvent("download", { timeout: 20000 }),
    n === "Nach-Fehler"
      ? save.press("Enter")
      : n === "Umfangreich"
        ? save.click()
        : save.tap(),
  ]).catch(async (e) => {
    console.error(
      "Download fehlt",
      n,
      await save.evaluate(() => window.exportEvents),
    );
    throw e;
  });
  assert.match(file.suggestedFilename(), /\.folio$/);
  const target = join(out, n + ".folio");
  await file.saveAs(target);
  await p.waitForTimeout(300);
  assert.equal(downloads, prior + 1, "Genau eine Datei pro Aktion");
  console.log("Export", n, hash(await readFile(target)));
  return target;
}
async function moveCard() {
  const board = frame.locator(".paper .card-board");
  const card = board
    .locator(".work-card")
    .filter({ hasText: "Platz für Fahrräder" });
  const rect = await board.boundingBox(),
    r = await card.boundingBox();
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2;
  const targetX = rect.x + 0.29 * rect.width,
    targetY = rect.y + 0.57 * rect.height;
  if (engine === "chromium") {
    const input = await p.context().newCDPSession(p);
    const send = (type, touchPoints) =>
      input.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", [{ x, y, id: 1 }]);
    for (let i = 1; i <= 16; i++)
      await send("touchMove", [
        {
          x: x + ((targetX - x) * i) / 16,
          y: y + ((targetY - y) * i) / 16,
          id: 1,
        },
      ]);
    await send("touchEnd", []);
    await input.detach();
  } else {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(targetX, targetY, { steps: 16 });
    await p.mouse.up();
  }
  await p.waitForTimeout(200);
  assert.ok(Number(await card.getAttribute("data-position")) < 0);
  console.log(
    "PASS Argument auf der Pro-Seite",
    engine === "chromium" ? "Touch-Zug" : "Mauszug",
  );
}
async function addCard() {
  await btn("Argument", frame.locator(".paper")).tap();
  const menu = frame.locator(".method-popup");
  await menu.getByLabel("Kartentext").fill("Platz für Fahrräder");
  await btn("Fertig", menu).tap();
  await frame
    .locator(".paper")
    .getByText("Platz für Fahrräder", { exact: true })
    .first()
    .waitFor();
}
async function exitLive(choice, name) {
  await frame.getByTitle("Live-Präsentation beenden", { exact: true }).tap();
  const exit = frame.getByRole("dialog", {
    name: "Live-Präsentation beenden",
    exact: true,
  });
  await btn(choice, exit).tap();
  if (name) {
    const modal = frame.getByRole("dialog", {
      name: "Unterrichtsfassung speichern",
      exact: true,
    });
    await modal.getByLabel("Name der Unterrichtsfassung").fill(name);
    await btn("Speichern", modal).tap();
  }
  await frame.locator(".studio.editor .trial-save").waitFor();
}
async function liveCard(text, withApp = false) {
  await btn("Live präsentieren").tap();
  if (withApp) await btn("Trotzdem präsentieren").tap();
  await frame.locator(".studio.live .add-work-card").tap();
  const menu = frame.locator(".method-popup");
  await menu.getByLabel("Kartentext").fill(text);
  const keys = frame.locator("[data-board-keyboard].expanded");
  await btn("Tastatur ausblenden", keys).tap();
  await btn("Fertig", menu).tap();
  await frame.locator(".paper .work-card").filter({ hasText: text }).waitFor();
}
async function checkGeometry() {
  await choose(join(samples, "03-Tafel.folio"));
  const paper = frame.locator(".paper");
  const card = (id) => paper.locator('[data-item="' + id + '"]');
  await card("karte").waitFor();
  const geometry = () =>
    paper
      .locator("[data-item]")
      .evaluateAll((els) =>
        els.map((el) =>
          [el.style.left, el.style.top, el.style.width, el.style.height].map(
            parseFloat,
          ),
        ),
      );
  for (const live of [false, true]) {
    const mode = live ? "Live" : "Editor";
    if (live) {
      await btn("Live präsentieren").tap();
      await frame.locator(".studio.live").waitFor();
      await p.waitForTimeout(500);
    }
    await card("antwort").dblclick();
    const keys = frame.locator("[data-board-keyboard].expanded");
    if (!live) await btn("Tastatur einblenden").tap();
    await keys.waitFor();
    await p.waitForTimeout(150);
    const gap = await keys.evaluate(
      (el) => innerHeight - el.getBoundingClientRect().bottom,
    );
    assert.ok(gap >= 0 && gap <= 8, mode + " Tastatur am unteren Rand: " + gap);
    await shot("Tafel-" + mode + "-Tastatur");
    await btn("Tastatur ausblenden", keys).tap();
    await paper.click({ position: { x: 28, y: 32 } });
    for (const resize of [false, true]) {
      const subject = card(resize ? "oben" : "karte");
      const handle = resize ? paper.locator('[data-grip="se"]') : subject;
      if (resize) await subject.click();
      const before = await geometry();
      const box = await handle.boundingBox();
      const x = Math.round(box.x + box.width / 2),
        y = Math.round(box.y + box.height / 2);
      await handle.evaluate((el) =>
        el.addEventListener(
          "pointerdown",
          (e) => (el.dataset.id = String(e.pointerId)),
          { once: true },
        ),
      );
      await p.mouse.move(x, y);
      await p.mouse.down();
      for (const d of [16, 54, 38])
        await p.mouse.move(x + d, y + d * 0.6, { steps: 4 });
      await p.waitForTimeout(100);
      const preview = await geometry();
      assert.deepEqual(
        preview.flatMap((v, i) =>
          v.some((a, k) => a !== before[i][k]) ? [i] : [],
        ),
        resize ? [3, 4] : [2],
      );
      if (resize)
        assert.ok(preview[3][2] > before[3][2] && preview[4][2] > before[4][2]);
      else assert.ok(preview[2][0] > before[2][0]);
      // One erroneous lift at the point where the movement started. The real
      // mouse-up must also leave the same preview intact and not recommit it.
      await handle.evaluate(
        (el, { x, y }) => {
          const pointerId = Number(el.dataset.id);
          if (!el.hasPointerCapture(pointerId))
            throw Error("Keine aktive Geste");
          el.dispatchEvent(
            new PointerEvent("pointerup", {
              clientX: x,
              clientY: y,
              pointerId,
              pointerType: "mouse",
              isPrimary: true,
              bubbles: true,
            }),
          );
        },
        { x, y },
      );
      await p.mouse.up();
      await p.waitForTimeout(320);
      assert.deepEqual(await geometry(), preview, mode + " Loslassen");
    }
    await shot("Tafel-" + mode);
    const expected = await geometry();
    if (live) await exitLive("Änderungen übernehmen");
    const result = JSON.parse(
      await readFile(await write("Tafel-" + mode), "utf8"),
    );
    const items = result.slides[0].items;
    assert.equal(items.length, expected.length);
    items.forEach((v, i) =>
      [v.x, v.y, v.w, v.h].forEach((a, k) =>
        assert.ok(
          Math.abs(a - expected[i][k]) < 0.02,
          mode + " Export " + v.id,
        ),
      ),
    );
    assert.equal(items[3].group, items[4].group);
    assert.equal(items[3].rotation, -7);
    console.log(
      "PASS",
      mode,
      "Form und Gruppe, Griff, fehlerhafte Endkoordinate, Export und Tastaturabstand",
      gap,
    );
  }
}
async function nativeRead(path, n) {
  const pool = join(work, "pool" + n);
  const doc = await resources.importPortable(
    pool,
    path,
    async (kind, value) => {
      // The full document validator runs on import in each browser (DOMPurify,
      // image decoding). The native reader additionally verifies the archives.
      assert.equal(kind, "project");
      assert.equal(value.version, 4);
      assert.equal(value.slides.length, 3);
    },
  );
  for (const key of resources.appRefs(doc)) {
    for (const [, d] of (await resources.revision(pool, key)).files)
      await resources.verifyBlob(pool, d);
  }
  return doc;
}
try {
  const plain = join(samples, "01-Schulweg.folio"),
    pack = join(samples, "02-Schulweg-Medien.folio");
  const source = await nativeRead(pack, 1);
  await launch();
  await checkGeometry();
  await openFile(plain);
  const doc = JSON.parse(await readFile(plain, "utf8"));
  await addCard();
  await moveCard();
  const save1 = await write("Schulweg");
  const changed = JSON.parse(await readFile(save1, "utf8"));
  assert.equal(changed.slides[0].items[0].workshop.cards.length, 3);
  assert.ok(changed.slides[0].items[0].workshop.cards[2].position < 0);
  assert.deepEqual(changed.slides[0].states, doc.slides[0].states);
  assert.deepEqual(changed.media, doc.media);
  await p.setViewportSize({ width: 820, height: 1180 });
  await p.waitForTimeout(300);
  await shot("Hochformat");
  await p.setViewportSize({ width: 1180, height: 820 });
  await btn("Live präsentieren").tap();
  await frame.locator(".studio.live .work-card").first().waitFor();
  await shot("Live");
  await frame.locator(".paper .add-work-card").tap();
  const keys = frame.locator("[data-board-keyboard].expanded");
  await keys.waitFor();
  const gap = await keys.evaluate(
    (el) => innerHeight - el.getBoundingClientRect().bottom,
  );
  assert.ok(gap >= 0 && gap <= 8, "Tastatur am unteren Rand: " + gap);
  await btn("a", keys).tap();
  await btn("b", keys).tap();
  await btn("Rücktaste", keys).tap();
  await shot("Tastatur");
  await btn("Tastatur ausblenden", keys).tap();
  const entry = frame.locator(".method-popup");
  assert.equal(await entry.getByLabel("Kartentext").inputValue(), "a");
  await btn("Fertig", entry).tap();
  console.log("PASS Folio-Tastatur im Live-Modus");
  await frame.getByTitle("Nächste Folie", { exact: true }).tap();
  await frame.locator(".paper img").first().waitFor();
  await shot("Bild");
  await exitLive("Änderungen übernehmen");
  const applied = await write("Live-Übernahme");
  const adopted = JSON.parse(await readFile(applied, "utf8"));
  assert.equal(adopted.id, changed.id);
  assert.deepEqual(adopted.media, changed.media);
  assert.deepEqual(adopted.slides[0].states, changed.slides[0].states);
  const cards = adopted.slides[0].items[0].workshop.cards;
  assert.equal(cards.length, 4);
  assert.equal(cards.at(-1).text, "a");
  assert.equal(
    cards[2].position,
    changed.slides[0].items[0].workshop.cards[2].position,
  );
  assert.deepEqual(JSON.parse(await readFile(plain, "utf8")), doc);
  await quit();
  await launch();
  await openFile(applied);
  assert.equal(await frame.locator(".paper .work-card").count(), 4);
  await liveCard("Nur zur Probe");
  await exitLive("Änderungen verwerfen");
  const discarded = await write("Live-Verworfen");
  assert.deepEqual(JSON.parse(await readFile(discarded, "utf8")), adopted);
  console.log(
    "PASS Live-Übernahme, Tastatur unten, Browserneustart und Verwerfen",
  );
  await quit();
  await launch();
  await openFile(save1);
  const save2 = await write("Schulweg-neu");
  assert.equal(hash(await readFile(save2)), hash(await readFile(save1)));

  console.log(
    "PASS JSON, echte Methode, Bearbeitung, Hochformat, Live, Bild, Neustart und identisches Dokument",
  );
  await openFile(pack);
  await addCard();
  await shot("Wippe");
  const first = await write("Paket");
  const round = await nativeRead(first, 2);
  assert.deepEqual(round.media, source.media);
  assert.deepEqual(round.slides[0].states, source.slides[0].states);
  assert.equal(round.slides[0].items[0].workshop.cards.length, 3);
  assert.equal(resources.appRefs(round).length, 3);
  assert.deepEqual(resources.appRefs(round), resources.appRefs(source));
  await liveCard("Sicherer Übergang", true);
  const name = "Ergebnis der Schulwegstunde";
  await exitLive("Als Unterrichtsfassung speichern", name);
  await shot("Unterrichtsfassung");
  const result = await write("Live-Paket");
  const lesson = await nativeRead(result, 4);
  assert.notEqual(lesson.id, round.id);
  assert.equal(lesson.name, name);
  assert.equal(
    lesson.slides[0].items[0].workshop.cards.at(-1).text,
    "Sicherer Übergang",
  );
  assert.deepEqual(lesson.slides[0].states, source.slides[0].states);
  assert.deepEqual(lesson.media, source.media);
  assert.deepEqual(resources.appRefs(lesson), resources.appRefs(source));
  await quit();
  await launch();
  await openFile(result);
  assert.equal(await frame.locator(".paper .work-card").count(), 4);
  assert.equal(
    hash(await readFile(await write("Live-Paket-neu"))),
    hash(await readFile(result)),
  );
  console.log(
    "PASS Unterrichtsfassung mit Medien, neue ID, Neustart und nativer Leser",
  );
  await quit();
  await launch();
  await openFile(first);
  await frame.getByTitle("Folie 3 · Medien vom Mac").tap();
  await frame.locator(".paper .app-poster").waitFor();
  assert.equal(await frame.locator(".paper iframe").count(), 0);
  await shot("Medien");
  const second = await write("Paket-neu");
  assert.deepEqual(await nativeRead(second, 3), round);
  assert.equal(hash(await readFile(first)), hash(await readFile(second)));
  console.log(
    "PASS Portables Paket, drei Revisionen, Audio, Video und inaktive HTML-Anwendung, bytegenauer Neustart und Mac-Leser",
  );
  await frame.locator(".breadcrumb").tap();
  await btn("Neu").tap();
  const modal = frame.getByRole("dialog", { name: "Neue Präsentation" });
  await modal.locator("input").first().fill("Eigene Stunde");
  await btn("Speichern", modal).tap();
  await frame
    .locator(".crumb-doc")
    .getByText("Eigene Stunde")
    .or(frame.getByRole("button", { name: "Eigene Stunde", exact: true }))
    .first()
    .waitFor();
  await frame.locator(".method-koffer summary").tap();
  await frame.getByTitle("Argumentationswippe einfügen", { exact: true }).tap();
  await addCard();
  const created = JSON.parse(
    await readFile(await write("Neue-Stunde"), "utf8"),
  );
  assert.equal(created.name, "Eigene Stunde");
  assert.equal(created.slides[0].items[0].workshop.cards.length, 1);
  await choose({
    name: "Unlesbar.folio",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("PKdefekt"),
  });
  await frame.getByRole("dialog", { name: "Hinweis" }).waitFor();
  await shot("Fehler");
  await btn("Schließen", frame.getByRole("dialog", { name: "Hinweis" }))
    .first()
    .tap();
  const library = frame.getByRole("dialog", {
    name: "Materialbibliothek",
    exact: true,
  });
  if (await library.isVisible()) await btn("Schließen", library).first().tap();
  await frame.locator(".paper .work-card").first().waitFor();
  assert.equal(
    hash(await readFile(await write("Nach-Fehler"))),
    hash(await readFile(join(out, "Neue-Stunde.folio"))),
  );
  console.log("PASS Neu erstellen, Methodenkarte, ungültige Datei abgewiesen");
  await quit();
  await launch();
  const large = join(work, "Gross.folio");
  const big = JSON.parse(await readFile(plain, "utf8"));
  for (let i = 0; i < 60; i++) {
    const copy = structuredClone(big.slides[1]);
    copy.id = "seite-" + i;
    copy.items.forEach((v, n) => {
      v.id = "objekt-" + i + "-" + n;
    });
    copy.notes = "Unterrichtsnotizen ".repeat(380);
    big.slides.push(copy);
  }
  await writeFile(large, JSON.stringify(big));
  await openFile(large);
  const outLarge = await readFile(await write("Umfangreich"));
  const parsed = JSON.parse(outLarge);
  assert.equal(parsed.slides.length, big.slides.length);
  assert.equal(parsed.slides.at(-1).notes, big.slides.at(-1).notes);
  console.log(
    "PASS Umfang",
    big.slides.length,
    "Folien",
    outLarge.length,
    "Bytes",
  );
  if (process.env.FOLIO_LOAD_PDF) {
    const file = resolve(process.env.FOLIO_LOAD_PDF);
    const original = JSON.parse(await readFile(file, "utf8"));
    p.setDefaultTimeout(30000);
    await choose(file);
    await frame
      .locator(".crumb-doc")
      .filter({ hasText: original.name })
      .waitFor();
    await frame.locator(".paper img").first().waitFor();
    const back = await readFile(await write("Farbflächen"));
    const copy = JSON.parse(back);
    assert.equal(copy.slides.length, 12);
    assert.equal(
      hash(JSON.stringify(copy.media)),
      hash(JSON.stringify(original.media)),
    );
    console.log(
      "PASS PDF mit 12 Folien",
      back.length,
      "Bytes, PDF und Bilddaten unverändert",
    );
  }
  await quit();
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log(
    "PASS sechs Browserstarts, lokale LMS-Hülle, jeweils Initialize und Finish, keine LMS-Daten oder Fremdabrufe",
  );
} catch (e) {
  if (p && !p.isClosed()) {
    await shot("Diagnose").catch(() => {});
    console.log(
      "Hinweise",
      await frame
        .locator("dialog[open]")
        .allTextContents()
        .catch(() => []),
      errors,
    );
  }
  throw e;
} finally {
  await b?.close();
  server.closeAllConnections();
  server.close();
  await rm(work, { recursive: true, force: true });
}
