import { _electron } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readdir, stat, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const [photo, text] = process.argv.slice(2);
if (!photo || !text)
  throw Error("Aufruf: node tests/materialbestand.mjs Foto-PDF Text-PDF");
const tmp = await mkdtemp(join(tmpdir(), "folio-last-")),
  root = join(tmp, "Material"),
  profile = join(tmp, "Profil");
let app, sample;
try {
  const sources = JSON.parse(
    execFileSync("python3", ["tests/materialbestand.py", root, photo, text], {
      encoding: "utf8",
    }),
  );
  await mkdir(profile);
  await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
  const start = performance.now();
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: [
      "--user-data-dir=" + profile,
      ...(process.env.FOLIO_CONTAINER_TEST === "1"
        ? ["--no-sandbox", "--disable-gpu"]
        : []),
      ".",
    ],
  });
  let peak = 0,
    sampling = false;
  async function rss() {
    const m = await app.evaluate(({ app }) =>
      app.getAppMetrics().reduce((s, p) => s + p.memory.workingSetSize, 0),
    );
    peak = Math.max(peak, m);
    return m / 1024;
  }
  sample = setInterval(async () => {
    if (!sampling) {
      sampling = true;
      try {
        await rss();
      } catch {
      } finally {
        sampling = false;
      }
    }
  }, 200);
  const p = await app.firstWindow();
  p.setDefaultTimeout(90000);
  await p.locator(".paper").waitFor();
  const startupMs = Math.round(performance.now() - start),
    startupRssMiB = await rss();
  const durations = await p.evaluate(async () => {
    const api = window.folioDesktop;
    const { workspace } = await api.open();
    if (workspace.entries.length !== 4 || workspace.issues.length)
      throw Error(workspace.issues.join(" · "));
    const e = workspace.entries.find((e) => e.doc.id === "material-0");
    const autosaveMs = [],
      liveCheckpointMs = [];
    for (let i = 0; i < 5; i++) {
      e.doc.name = "Unterricht " + i;
      const t = performance.now();
      await api.save({
        changes: [{ type: "project", id: e.doc.id, value: e }],
        active: e.doc.id,
        live: null,
      });
      autosaveMs.push(Math.round(performance.now() - t));
    }
    const live = { doc: e.doc, index: 0, clocks: {} },
      t = performance.now();
    await api.save({ changes: [], active: e.doc.id, live });
    const liveStartMs = Math.round(performance.now() - t);
    for (let i = 1; i <= 12; i++) {
      const t = performance.now();
      await api.save({
        changes: [],
        active: e.doc.id,
        live: { index: i % e.doc.slides.length, clocks: {} },
        reuseLiveDoc: true,
      });
      liveCheckpointMs.push(Math.round(performance.now() - t));
    }
    const reopened = await api.open();
    if (
      reopened.workspace.live.doc.name !== e.doc.name ||
      reopened.workspace.live.index !== 12 % e.doc.slides.length
    )
      throw Error("Sitzungsstand stimmt nicht.");
    return { autosaveMs, liveStartMs, liveCheckpointMs };
  });
  async function size(path) {
    let files = 0,
      bytes = 0;
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) {
        const n = await size(child);
        files += n.files;
        bytes += n.bytes;
      } else {
        files++;
        bytes += (await stat(child)).size;
      }
    }
    return { files, bytes };
  }
  const report = {
    platform: process.platform,
    arch: process.arch,
    sources,
    startupMs,
    startupRssMiB,
    ...durations,
    library: await size(root),
    versions: await size(join(profile, "Sicherungen")),
    receipts: await size(join(root, "Revisionen")),
    session: await size(join(profile, "Sitzungen")),
    sessionDocuments: await size(join(profile, "Sitzungsdokumente")),
    peakSampledRssMiB: peak / 1024,
  };
  assert.equal(report.sessionDocuments.files, 1);
  console.log(JSON.stringify(report, null, 2));
} finally {
  clearInterval(sample);
  await app?.close();
  await rm(tmp, { recursive: true, force: true });
}
