import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { chromium } from "playwright-core";

const [project, archive] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const mime = require("mime-types");
const doc = JSON.parse(await readFile(project, "utf8"));
const png = Object.values(doc.media)[0];
assert.ok(png.startsWith("data:image/png;base64,"));
const want = Buffer.from(png.split(",")[1], "base64");
const size = [want.readUInt32BE(16), want.readUInt32BE(20)];
const temporary = await mkdtemp(join(tmpdir(), "folio-heif-sco-"));
const dist = resolve("dist");
execFileSync("/usr/bin/unzip", ["-q", resolve(archive), "-d", temporary]);
const pilotFile = join(temporary, "pilot.json");
const pilot = JSON.parse(await readFile(pilotFile, "utf8"));
await writeFile(pilotFile, JSON.stringify({ ...pilot, doc }));
const server = createServer(async (req, res) => {
  const match = /^\/(studio|sco)(\/.*)$/.exec(
    new URL(req.url, "http://localhost").pathname,
  );
  if (!match) {
    res.writeHead(404).end();
    return;
  }
  const folder = match[1] === "studio" ? dist : temporary;
  const path = resolve(folder, "." + match[2]);
  if (!path.startsWith(folder + sep)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const bytes = await readFile(path);
    res.writeHead(200, {
      "Content-Type": mime.lookup(path) || "application/octet-stream",
    });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const origin = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const page = await browser.newPage();
  const pngOnSlide = async () => {
    const image = page.locator('.paper [data-kind="image"] img');
    await image.waitFor();
    assert.deepEqual(
      await image.evaluate(async (img) => {
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }),
      size,
    );
    assert.equal(await image.getAttribute("src"), png);
  };
  await page.goto(origin + "/studio/index.html");
  await page
    .getByRole("button", { name: "Materialbibliothek", exact: true })
    .click();
  await page.locator("input[accept^='.folio']").setInputFiles(resolve(project));
  await page
    .locator(".lib-name")
    .getByRole("button", { name: doc.name, exact: true })
    .click();
  await pngOnSlide();
  console.log(
    "Browserimport der portablen Folio-Präsentation mit unveränderter PNG-Ressource",
    size,
  );
  await page.goto(origin + "/sco/index.html");
  await page.locator(".studio.live").waitFor();
  await pngOnSlide();
  console.log(
    "SCORM-Laufzeit aus entpacktem Pilotarchiv spielt die tatsächlich konvertierte PNG-Ressource ab",
    size,
  );
} finally {
  await browser?.close();
  await new Promise((ok) => server.close(ok));
  await rm(temporary, { recursive: true, force: true });
}
