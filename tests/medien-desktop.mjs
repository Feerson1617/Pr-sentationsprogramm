import { objectMenu } from "./direct-object.mjs";
import { nativeScreenshot } from "./native-screenshot.mjs";
import { _electron } from "playwright-core";
import {
  mkdir,
  mkdtemp,
  writeFile,
  readFile,
  copyFile,
  rm,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { record } from "./record.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-medien-")),
  root = join(dir, "Material");
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
const sl = (n) => ({
  id: "s" + n,
  name: "Folie " + n,
  notes: "",
  bg: "#f7f6f0",
  items:
    n === 1
      ? [
          {
            id: "ebene",
            kind: "shape",
            shape: "ellipse",
            x: 1050,
            y: 560,
            w: 100,
            h: 80,
            rotation: 0,
            locked: false,
            hidden: false,
            opacity: 1,
            fill: "#c2d4c7",
            color: "#222222",
          },
        ]
      : [],
});
await writeFile(
  join(root, "Unterricht.folio"),
  JSON.stringify({
    version: 2,
    id: "r07",
    name: "Unterricht",
    width: 1280,
    height: 720,
    media: {},
    slides: [sl(1), sl(2)],
  }),
);
const before = performance.now(),
  app = await _electron.launch({
    executablePath: process.env.ELECTRON_PATH,
    args: ["--user-data-dir=" + dir, process.env.FOLIO_APP_PATH || "."],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
try {
  const p = await app.firstWindow();
  // The host Mac remains usable during this CDP test. Physical pointer motion must
  // not release Chromium's pointer capture in the middle of an automated drag.
  if (process.platform === "darwin")
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0].setIgnoreMouseEvents(true);
    });
  p.setDefaultTimeout(12000);
  await p.setViewportSize({ width: 1420, height: 900 });
  const paper = p.locator(".paper");
  await paper.waitFor();
  const launchMs = performance.now() - before;
  const input = p.getByLabel("Mediendateien"),
    vid = paper.locator("video"),
    pick = async (n) => input.setInputFiles(resolve("tests/medien/" + n));
  const bad = join(dir, "Fehler.mp4");
  await writeFile(bad, "Falscher Container");
  await input.setInputFiles(bad);
  await p.getByText(/keinen zur Endung passenden Mediencontainer/).waitFor();
  await p.getByRole("dialog").getByRole("button").last().click();
  assert.equal(await vid.count(), 0);
  await writeFile(
    bad,
    Buffer.from([0, 0, 0, 24, 102, 116, 121, 112, ...Array(128).fill(0)]),
  );
  await input.setInputFiles(bad);
  await p.getByText(/lässt sich nicht dekodieren/).waitFor();
  await p.getByRole("dialog").getByRole("button").last().click();
  assert.equal(await vid.count(), 0);
  await pick("Bewegung.mp4");
  await paper.getByRole("button", { name: /Bewegung.mp4/ }).waitFor();
  await paper
    .getByRole("button", { name: /Bewegung.mp4/ })
    .first()
    .click();
  await p.waitForFunction(
    () => document.querySelector(".paper video")?.currentTime > 0.15,
  );
  const rec = await record(
    await p.context().newCDPSession(p),
    "evidence/Medien-Runde07.webm",
  );
  await vid.evaluate((v) => (window.testVideo = v));
  await paper.locator(".app-grip").click();
  async function drag(loc, dx, dy) {
    await loc.hover();
    const b = await loc.boundingBox(),
      x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y + dy, { steps: 5 });
    await p.mouse.up();
  }
  const old = await vid.evaluate((v) => ({
    time: v.currentTime,
    w: v.closest("[data-item]").style.width,
    x: v.closest("[data-item]").style.left,
  }));
  await p.keyboard.down("Alt");
  await drag(paper.locator(".app-grip"), 40, 25);
  await drag(paper.locator('[data-grip="se"]'), -30, -20);
  await p.keyboard.up("Alt");
  const observed = await vid.evaluate((v) => ({
    same: v === window.testVideo,
    paused: v.paused,
    time: v.currentTime,
    w: v.closest("[data-item]").style.width,
    x: v.closest("[data-item]").style.left,
  }));
  assert.ok(
    await vid.evaluate(
      (v, old) =>
        v === window.testVideo &&
        !v.paused &&
        v.currentTime > old.time &&
        v.closest("[data-item]").style.width !== old.w &&
        v.closest("[data-item]").style.left !== old.x,
      old,
    ),
    JSON.stringify({ old, observed }),
  );
  await objectMenu(p);
  await p
    .getByRole("button", { name: "Ganz nach hinten", exact: true })
    .click();
  assert.ok(
    await vid.evaluate(
      (v) =>
        v === window.testVideo &&
        !v.paused &&
        Number(v.closest("[data-item]").style.zIndex) <
          Number(
            document.querySelector(".paper [data-item=ebene]").style.zIndex,
          ),
    ),
  );
  await p.getByRole("button", { name: "Maximieren", exact: true }).click();
  assert.equal(
    await vid.evaluate((v) => v.closest("[data-item]").style.width),
    "1280px",
  );
  await p
    .getByRole("button", { name: "Größe wiederherstellen", exact: true })
    .click();
  assert.ok(await vid.evaluate((v) => v === window.testVideo && !v.paused));
  await nativeScreenshot(app, "evidence/Medien-Runde07.png");
  await rec();
  await pick("Ton.wav");
  const audio = paper.locator("audio");
  await paper.getByRole("button", { name: /▶ Ton.wav/ }).click();
  await p.waitForFunction(
    () => document.querySelector(".paper audio")?.currentTime > 0,
  );
  await p.getByLabel("Wiederholen").check();
  await p.getByLabel("Auf allen Folien").check();
  await audio.evaluate((a) => (window.testAudio = a));
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.locator(".studio.live").waitFor();
  assert.equal(await p.evaluate(() => window.testAudio.paused), true);
  await paper.getByRole("button", { name: /▶ Ton.wav/ }).click();
  await p.waitForFunction(
    () => document.querySelector(".paper audio").currentTime > 0,
  );
  await audio.evaluate((a) => (window.testAudio = a));
  await paper.getByRole("button", { name: /▶ Bewegung.mp4/ }).click();
  await p.waitForFunction(
    () => document.querySelector(".paper video").currentTime > 0,
  );
  await vid.evaluate((v) => (window.testVideo = v));
  await p.keyboard.press("ArrowRight");
  await p.waitForFunction(
    () => !document.querySelector(".paper video") && window.testVideo.paused,
  );
  assert.ok(await audio.evaluate((a) => a === window.testAudio && !a.paused));
  await p.keyboard.press("b");
  await p.waitForFunction(() => window.testAudio.paused);
  await p.getByLabel("Präsentation wieder einblenden").click();
  await p.getByTitle("Werkzeuge einblenden").click();
  await p.getByTitle("Live-Präsentation beenden").click();
  await p.locator(".studio.live").waitFor({state:"detached"});
  assert.equal(await p.getByRole("dialog",{name:"Live-Präsentation beenden",exact:true}).count(),0,
    "Medienwiedergabe allein erfordert keine Speicherentscheidung");
  await p
    .getByRole("button", { name: "Materialbibliothek", exact: true })
    .click();
  const pdf = join(dir, "Medien.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, pdf);
  await p
    .locator(".library-list article")
    .filter({ hasText: "Unterricht" })
    .getByTitle("Als PDF exportieren")
    .click();
  await p.getByRole("button", { name: "Exportieren", exact: true }).click();
  for (let i = 0; i < 100; i++) {
    if (
      await readFile(pdf).then(
        () => true,
        () => false,
      )
    )
      break;
    await p.waitForTimeout(100);
  }
  const extracted = execFileSync(
    "python3",
    ["-c", "import fitz,sys; print(fitz.open(sys.argv[1])[0].get_text())", pdf],
    { encoding: "utf8" },
  );
  assert.match(extracted, /Bewegung.mp4/);
  assert.match(extracted, /Ton.wav/);
  await copyFile(pdf, "evidence/Medien-Runde07.pdf");
  console.log(
    "PASS Falscher Container und nicht dekodierbarer Inhalt zurückgewiesen. Ebenenwechsel, Maximieren und Wiederherstellen während laufender Wiedergabe. Statische PDF-Ersatzdarstellung enthält beide Dateinamen.",
  );
  console.log(
    "PASS lokales MP4/H.264 und PCM-WAV dekodiert, Video während Verschieben/Skalieren ohne Neustart, globale Audioinstanz über Folienwechsel erhalten, lokale und abgedunkelte Wiedergabe beendet. Startdauer ms",
    Math.round(launchMs),
  );
} finally {
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
