import { _electron } from "playwright-core";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import {
  mkdtemp,
  cp,
  mkdir,
  readFile,
  writeFile,
  readdir,
  stat,
  rm,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const [fixture, appPath = "."] = process.argv.slice(2);
const tmp = await mkdtemp(join(tmpdir(), "folio-katalog-")),
  root = join(tmp, "Material"),
  profile = join(tmp, "Profil");
const hash = (b) => createHash("sha256").update(b).digest("hex");
const result = {
  sourceHash: [],
  cpu: (await import("node:os")).cpus()[0].model,
  platform: process.platform,
  arch: process.arch,
};
let app, p;
async function launch() {
  const start = performance.now();
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: [
      "--user-data-dir=" + profile,
      ...(process.env.FOLIO_CONTAINER_TEST === "1"
        ? ["--no-sandbox", "--disable-gpu"]
        : []),
      resolve(appPath),
    ],
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(90000);
  await p.locator(".paper").waitFor({timeout:60000});
  return Math.round(performance.now() - start);
}
const rss = () =>
  app.evaluate(({ app }) =>
    Math.round(
      app.getAppMetrics().reduce((s, p) => s + p.memory.workingSetSize, 0) /
        1024,
    ),
  );
async function measure(operation) {
  const t = performance.now();
  await operation();
  return Math.round(performance.now() - t);
}
async function size(path) {
  let b = 0;
  for (const e of await readdir(path, { withFileTypes: true })) {
    const f = join(path, e.name);
    b += e.isDirectory() ? await size(f) : (await stat(f)).size;
  }
  return b;
}
try {
  await mkdir(root);
  await mkdir(profile);
  const empty = {
    version: 2,
    width: 1280,
    height: 720,
    media: {},
    slides: [{ id: "s", name: "", notes: "", bg: "#ffffff", items: [] }],
  };
  for (let i = 0; i < 240; i++) {
    const id = "kurs-" + i;
    await writeFile(
      join(root, id + ".folio"),
      JSON.stringify({ ...empty, id, name: "Lernkarte " + i }),
    );
  }
  for (const path of (await readdir(fixture))
    .filter((p) => p.endsWith(".folio"))
    .sort()) {
    const raw = await readFile(join(fixture, path));
    result.sourceHash.push(hash(raw));
    for (let n = 0; n < 2; n++) {
      const doc = JSON.parse(raw);
      doc.name = doc.name + " Paket " + n;
      doc.id += "-" + n;
      await writeFile(join(root, doc.id + ".folio"), JSON.stringify(doc));
    }
  }
  result.inputBytes = await size(root);
  result.projects = 248;
  await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
  await mkdir(join(profile, "Sitzungen"));
  await writeFile(
    join(profile, "Sitzungen", hash(root) + ".json"),
    JSON.stringify({ active: "kurs-0", live: null }),
  );
  result.coldStartMs = await launch();
  result.coldRSSMiB = await rss();
  await app.close();
  result.warmStartMs = await launch();
  result.warmRSSMiB = await rss();
  const lib = () =>
    p.getByRole("button", { name: "Materialbibliothek", exact: true }).click();
  result.libraryMs = await measure(async () => {
    await lib();
    await p.locator(".library-list article").first().waitFor();
  });
  const search = p
    .locator(".library input[type=search],input[placeholder*='uchen']")
    .first();
  result.searchMs = await measure(async () => {
    await search.fill("Paket 1");
    await p.waitForFunction(
      () => document.querySelectorAll(".library-list article").length === 4,
    );
  });
  const open = async (text) => {
    const btn = p
        .locator(".library-list article .lib-name button")
        .filter({ hasText: text })
        .first(),
      name = await btn.innerText();
    await btn.click();
    await p.locator(".crumb-doc").filter({ hasText: name }).waitFor();
  };
  result.openLargeMs = await measure(() => open("canva"));
  result.openRSSMiB = await rss();
  result.switchMs = await measure(async () => {
    await lib();
    await open("glossar");
  });
  result.autosaveMs = await measure(async () => {
    await p.getByTitle("Präsentation umbenennen").click();
    await p.getByLabel("Name", { exact: true }).fill("Informatik Fachschaft");
    await p.getByRole("button", { name: "Speichern", exact: true }).click();
    await p.getByLabel("Lokal gespeichert", { exact: true }).waitFor();
  });
  result.liveMs = [];
  for (let i = 0; i < 3; i++) {
    result.liveMs.push(
      await measure(async () => {
        await p.getByRole("button", { name: "Live präsentieren" }).click();
        await p.locator(".live-navigation").waitFor();
        await p.getByTitle("Live-Präsentation beenden").click();
        await p.locator(".studio.editor").waitFor();
        assert.equal(await p.getByRole("button",{name:"Änderungen verwerfen",exact:true}).count(),0);
        await p.locator(".studio:not(.live) .paper").waitFor();
        await p.evaluate(() => window.folioFlushForClose());
      }),
    );
  }
  await app.close();
  app = null;
  result.versionBytes = await size(join(profile, "Sicherungen"));
  result.libraryBytes = await size(root);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(JSON.stringify(result, null, 2));
  throw error;
} finally {
  await app?.close();
  await rm(tmp, { recursive: true, force: true });
}
