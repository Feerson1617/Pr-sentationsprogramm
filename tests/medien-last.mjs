import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  open,
  readdir,
  rm,
  rename,
  stat,
} from "node:fs/promises";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import resources from "../desktop/app-resources.cjs";
const dir = await mkdtemp(join(tmpdir(), "folio-last-av-")),
  root = join(dir, "Material"),
  work = join(dir, "Profil"),
  backup = join(dir, "Backup"),
  restore = join(dir, "Restore");
for (const p of [root, work, backup, restore]) await mkdir(p);
await writeFile(join(work, "material.json"), JSON.stringify({ root }));
const minimal = {
  version: 2,
  id: "last",
  name: "Tonarchiv",
  width: 1280,
  height: 720,
  media: {},
  slides: [{ id: "s", name: "Ton", bg: "#ffffff", notes: "", items: [] }],
};
await writeFile(join(root, "Ton.folio"), JSON.stringify(minimal));
const input = join(dir, "Lang.wav"),
  fd = await open(input, "wx"),
  size = 96 * 1024 * 1024,
  block = Buffer.alloc(64 * 1024),
  head = Buffer.alloc(44);
head.write("RIFF");
head.writeUInt32LE(36 + size, 4);
head.write("WAVEfmt ", 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(1, 22);
head.writeUInt32LE(48000, 24);
head.writeUInt32LE(96000, 28);
head.writeUInt16LE(2, 32);
head.writeUInt16LE(16, 34);
head.write("data", 36);
head.writeUInt32LE(size, 40);
await fd.write(head);
for (let n = 0; n < block.length; n += 2)
  block.writeInt16LE(Math.round(12 * Math.sin(n / 32)), n);
for (let i = 0; i < size; i += block.length) await fd.write(block);
await fd.close();
async function hash(path) {
  const h = createHash("sha256");
  for await (const chunk of createReadStream(path)) h.update(chunk);
  return h.digest("hex");
}
const digest = await hash(input),
  stats = { Nutzdaten_MiB: 96 };
let app, p;
async function launch() {
  const t = performance.now();
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: ["--user-data-dir=" + work, process.env.FOLIO_APP_PATH || "."],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(20000);
  await p.locator(".paper").waitFor();
  return Math.round(performance.now() - t);
}
const memory = async () =>
  app.evaluate(({ app }) =>
    Math.round(
      app.getAppMetrics().reduce((s, m) => s + m.memory.workingSetSize, 0) /
        1024,
    ),
  );
let poll;
try {
  stats.Start_leer_ms = await launch();
  stats.Arbeitssatz_vor_MiB = await memory();
  let peak = stats.Arbeitssatz_vor_MiB;
  poll = setInterval(
    () =>
      memory()
        .then((n) => (peak = Math.max(peak, n)))
        .catch(() => {}),
    120,
  );
  const picker = p.getByLabel("Mediendateien");
  const paper = p.locator(".paper"),
    b = await paper.boundingBox(),
    x = b.x + b.width * 0.28,
    y = b.y + b.height * 0.36;
  const cdp = await p.context().newCDPSession(p),
    t = performance.now();
  for (const type of ["dragEnter", "dragOver", "drop"])
    await cdp.send("Input.dispatchDragEvent", {
      type,
      x,
      y,
      data: { items: [], files: [input], dragOperationsMask: 1 },
    });
  await paper.locator('[data-kind="audio"]').waitFor();
  stats.Import_ms = Math.round(performance.now() - t);
  const first = await paper
    .locator('[data-kind="audio"]')
    .evaluate((el) => ({
      x: parseFloat(el.style.left),
      y: parseFloat(el.style.top),
    }));
  assert.ok(
    Math.abs(first.x - 1280 * 0.28) < 2 && Math.abs(first.y - 720 * 0.36) < 2,
  );
  await picker.setInputFiles(input);
  await paper.locator('[data-kind="audio"]').nth(1).waitFor();
  await p.getByLabel("Wiederholen").check();
  const ts = performance.now();
  assert.equal(await p.evaluate(() => window.folioFlushForClose()), true);
  stats.Autosave_flush_ms = Math.round(performance.now() - ts);
  const doc = await p.evaluate(
    async () => (await window.folioDesktop.open()).workspace.entries[0].doc,
  );
  assert.equal(doc.slides[0].items.length, 2);
  const refs = resources.documentApps(doc);
  assert.equal(refs[0].rev, refs[1].rev);
  assert.equal(Object.keys(doc.media).length, 0);
  stats.Projekt_JSON_Bytes = Buffer.byteLength(JSON.stringify(doc));
  const res = join(root, ".folio-apps"),
    blob = join(res, "blobs", digest);
  assert.deepEqual(await readdir(join(res, "blobs")), [digest]);
  assert.equal(await hash(blob), digest);
  clearInterval(poll);
  stats.Arbeitssatz_Import_Spitze_MiB = peak;
  const tp = performance.now();
  await p
    .getByRole("button", { name: "Materialbibliothek", exact: true })
    .click();
  await p.locator(".library-list article").first().waitFor();
  stats.Bibliothek_oeffnen_ms = Math.round(performance.now() - tp);
  const output = join(dir, "Uebertragung.folio");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, output);
  await p.evaluate(
    async (doc) =>
      window.folioDesktop.saveProject(doc.name, JSON.stringify(doc)),
    doc,
  );
  stats.Portabel_Bytes = (await stat(output)).size;
  const dest = join(dir, "Import");
  const transfer = await resources.importPortable(dest, output, async (_, v) =>
    assert.deepEqual(v, doc),
  );
  assert.equal(await hash(join(dest, "blobs", digest)), digest);
  assert.deepEqual(transfer, doc);
  await app.evaluate(
    ({ dialog }, paths) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [paths.shift()],
      });
    },
    [backup],
  );
  const copied = await p.evaluate(() => window.folioDesktop.manage("backup"));
  assert.equal(
    await hash(join(copied, ".folio-apps", "blobs", digest)),
    digest,
  );
  await app.evaluate(
    ({ dialog }, paths) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [paths.shift()],
      });
    },
    [copied, restore],
  );
  const result = await p.evaluate(() => window.folioDesktop.manage("restore"));
  assert.ok(result.token);
  const restored = await p.evaluate(
    (token) => window.folioDesktop.restored(token),
    result.token,
  );
  assert.equal(
    await hash(join(restored, ".folio-apps", "blobs", digest)),
    digest,
  );
  await app.close();
  stats.Start_mit_Medium_ms = await launch();
  const audio = p.locator(".paper audio").last();
  assert.equal(await audio.evaluate((a) => a.currentSrc), "");
  await audio.evaluate((a) => {
    a.muted = true;
    window.lastAudio = a;
  });
  await p.locator(".paper .media-start").last().click();
  await p.waitForFunction(() =>
    [...document.querySelectorAll(".paper audio")].some((a) => !a.paused),
  );
  await p.evaluate(() => {
    window.playing = [...document.querySelectorAll(".paper audio")].find(
      (a) => !a.paused,
    );
    window.playing.muted = true;
  });
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.locator(".studio.live").waitFor();
  await p.waitForFunction(
    () =>
      window.playing.paused &&
      !window.playing.hasAttribute("src") &&
      window.playing.networkState === HTMLMediaElement.NETWORK_EMPTY,
  );
  stats.Arbeitssatz_nach_Freigabe_MiB = await memory();
  const rb = join(restored, ".folio-apps", "blobs", digest);
  await rename(rb, rb + ".wartet");
  assert.ok(
    (await p.evaluate((refs) => window.folioDesktop.apps.check(refs), refs))
      .length,
  );
  await writeFile(rb, "kaputte Testressource");
  assert.ok(
    (await p.evaluate((refs) => window.folioDesktop.apps.check(refs), refs))
      .length,
  );
  await rm(rb);
  await rename(rb + ".wartet", rb);
  assert.deepEqual(
    await p.evaluate((refs) => window.folioDesktop.apps.check(refs), refs),
    [],
  );
  assert.equal(await hash(input), digest);
  console.log(JSON.stringify(stats, null, 2));
  console.log(
    "PASS Nativer Dateidrop (CDP, kein physischer Finder), 96 MiB PCM, zweite Einfügung dedupliziert, Original unverändert, Projekttransfer, bytegleiche Sicherung und Wiederherstellung, bedarfsgeladener Neustart, Instanz freigegeben, fehlende und beschädigte Datei erkannt.",
  );
} finally {
  clearInterval(poll);
  if (app) await app.close().catch(() => {});
  await rm(dir, { recursive: true, force: true });
}
