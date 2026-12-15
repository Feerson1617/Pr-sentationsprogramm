import {clickInsertTool} from "./insert-tool.mjs";
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { record } from "./record.mjs";
const dir = await mkdtemp(join(tmpdir(), "folio-kamera-")),
  root = join(dir, "Material");
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
await writeFile(
  join(root, "Unterricht.folio"),
  JSON.stringify({
    version: 2,
    id: "kamera-test",
    name: "Blätter unter der Lupe",
    width: 1280,
    height: 720,
    media: {},
    slides: [{ id: "blatt", name: "", notes: "", bg: "#f7f6f0", items: [] }],
  }),
);
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + dir,
    "--use-fake-device-for-media-stream",
    ...(process.env.FOLIO_CONTAINER_TEST === "1" ? ["--no-sandbox"] : []),
    process.env.FOLIO_APP_PATH || ".",
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await p.setViewportSize({ width: 1420, height: 900 });
  await p.locator(".paper").waitFor();
  const paper = p.locator(".paper"),
    cam = paper.locator(".document-camera").first(),
    video = cam.locator("video"),
    frozen = cam.locator("canvas"),
    button = (s) => p.getByRole("button", { name: s, exact: true });
  await app.evaluate(({ dialog }) => {
    globalThis.cameraGrants = 0;
    dialog.showMessageBox = async () => ({
      response: globalThis.cameraGrants++ === 0 ? 0 : 1,
    });
  });
  const go = async (s) => cam.getByTitle(s, { exact: true }).click();
  const saved = async () =>
    p.evaluate(async () => {
      await window.folioFlushForClose();
      return (await window.folioDesktop.open()).workspace;
    });
  const frame = () => frozen.evaluate((c) => c.toDataURL());
  const cmd = process.platform === "darwin" ? "Meta" : "Control";
  await button("Live präsentieren").click();
  await p.getByTitle("Werkzeuge einblenden").click();
  await clickInsertTool(p.getByTitle("Dokumentenkamera hinzufügen"));
  await paper.click({ position: { x: 12, y: 12 } });
  await p.keyboard.press(cmd + "+a");
  for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
    const handle = paper.locator('[data-grip="' + dir + '"]'),
      r = await handle.boundingBox(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await p.keyboard.down("Alt");
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(
      x + (dir.includes("e") ? 4 : dir.includes("w") ? -4 : 0),
      y + (dir.includes("s") ? 4 : dir.includes("n") ? -4 : 0),
    );
    await p.mouse.up();
    await p.keyboard.up("Alt");
  }
  const movie = await record(
    await p.context().newCDPSession(p),
    "evidence/Dokumentenkamera.webm",
  );
  await go("Livebild starten");
  await cam.getByRole("status").filter({ hasText: "abgelehnt" }).waitFor();
  assert.equal(await video.evaluate((v) => v.srcObject), null);
  await go("Livebild starten");
  await cam.getByTitle("Bild einfrieren").waitFor();
  await p.waitForTimeout(1100);
  assert.equal(
    await video.evaluate((v) => v.srcObject.getAudioTracks().length),
    0,
  );
  await video.evaluate(
    (v) => (window.cameraTestTrack = v.srcObject.getVideoTracks()[0]),
  );
  const actual = await video.evaluate((v) => ({
    width: v.videoWidth,
    height: v.videoHeight,
    rate: v.srcObject.getVideoTracks()[0].getSettings().frameRate,
  }));
  console.log("Simulierter Videoeingang im echten Mac-Fenster", actual);
  await video.evaluate((v) =>
    v.srcObject.getVideoTracks()[0].dispatchEvent(new Event("mute")),
  );
  await frozen.waitFor();
  // The fake camera promotes its startup image to UHD after constraints.
  // Never leave an obsolete startup frame in the pause buffer.
  assert.deepEqual(
    await frozen.evaluate((c) => [c.width, c.height]),
    [actual.width, actual.height],
    "Standbild muss die ausgehandelte Auflösung behalten",
  );
  const paused = await frame();
  assert.ok(
    await cam.getByText("Kamera angehalten", { exact: true }).isVisible(),
  );
  await p.waitForTimeout(100);
  assert.equal(await frame(), paused);
  await video.evaluate((v) =>
    v.srcObject.getVideoTracks()[0].dispatchEvent(new Event("unmute")),
  );
  await frozen.waitFor({ state: "detached" });
  await go("Bild einfrieren");
  await p.waitForFunction(() => window.cameraTestTrack.readyState === "ended");
  const initial = await frame();
  assert.ok(initial.length > 1000);
  assert.equal(
    await p.evaluate(() => window.cameraTestTrack.readyState),
    "ended",
  );
  assert.equal(await frame(), initial);
  await p.waitForTimeout(800);
  await go("Standbild drehen");
  assert.notEqual(await frame(), initial);
  await go("Kamera und Bildausschnitt");
  const zoom = cam.getByLabel("Vergrößerung");
  await zoom.focus();
  await zoom.press("End");
  await cam.getByLabel("Ausschnitt horizontal").press("Home");
  await cam.getByLabel("Ausschnitt vertikal").press("End");
  await go("Kamera und Bildausschnitt");
  await p.waitForTimeout(850);
  const crop = await frame();
  assert.notEqual(crop, initial);
  await p.screenshot({ path: "evidence/Kamera-Standbild.png" });
  let w = await saved();
  assert.equal(Object.keys(w.live.doc.media).length, 0);
  assert.ok(!JSON.stringify(w.live).includes("base64"));
  await go("Als Bild übernehmen");
  await paper.locator('[data-kind="image"] img').waitFor();
  const original = await paper
    .locator('[data-kind="image"] img')
    .evaluate(async (img) => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
  assert.deepEqual(original, [actual.height, actual.width]);
  w = await saved();
  const adopted = w.live.doc.slides
    .flatMap((s) => s.items)
    .find((i) => i.kind === "image");
  assert.ok(adopted.cropRect.w < 1 && adopted.cropRect.h < 1);
  await p.keyboard.press(cmd + "+z");
  console.log(
    "Unterbrechung und Fortsetzen über simulierte Track-Ereignisse. PNG-Übernahme nach Zuschnitt enthält alle Originalpixel.",
  );
  await go("Livebild starten");
  await cam.getByTitle("Bild einfrieren").waitFor();
  await video.evaluate((v) => {
    const t = v.srcObject.getVideoTracks()[0];
    t.stop();
    t.dispatchEvent(new Event("ended"));
  });
  await cam.getByRole("status").filter({ hasText: "getrennt" }).waitFor();
  await go("Livebild starten");
  await go("Bild einfrieren");
  const detached = await frame();
  assert.equal(await frame(), detached);
  await p.waitForTimeout(750);
  await go("Als Bild übernehmen");
  await paper.locator('[data-kind="image"] img').waitFor();
  w = await saved();
  assert.deepEqual(Object.values(w.live.doc.media), [detached]);
  await p.keyboard.press(cmd + "+z");
  assert.equal(await paper.locator("[data-kind=image]").count(), 0);
  await movie();
  await p.getByTitle("Live-Präsentation beenden").click();
  await button("Änderungen übernehmen").click();
  await p.getByTitle("Livebild starten").click();
  await go("Bild einfrieren");
  await p.getByRole("button", { name: "Materialbibliothek" }).click();
  const dest = join(dir, "Kamera-Export.pdf");
  await app.evaluate(({ dialog }, f) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: f });
  }, dest);
  await p
    .locator(".library-list article")
    .filter({ hasText: "Blätter unter der Lupe" })
    .getByTitle("Als PDF exportieren")
    .click();
  await button("Exportieren").click();
  let bytes;
  for (let i = 0; i < 120 && !bytes; i++) {
    try {
      bytes = await readFile(dest);
    } catch {
      await p.waitForTimeout(100);
    }
  }
  assert.ok(bytes?.length);
  console.log(
    execFileSync(
      "python3",
      [
        "-c",
        'import fitz,sys; d=fitz.open(sys.argv[1]); assert not d[0].get_images(); assert "Dokumentenkamera" in d[0].get_text();print("PDF enthält die Kamerabezeichnung und keine Bildressource.")',
        dest,
      ],
      { encoding: "utf8" },
    ),
  );
  await writeFile("evidence/Kamera-Export.pdf", bytes);
  await p
    .locator(".lib-name")
    .getByRole("button", { name: "Blätter unter der Lupe", exact: true })
    .click();
  await go("Livebild starten");
  await cam.getByTitle("Bild einfrieren").waitFor();
  await video.evaluate(
    (v) => (window.cameraTestTrack = v.srcObject.getVideoTracks()[0]),
  );
  await paper.click({ position: { x: 12, y: 12 } });
  await p.keyboard.press(cmd + "+a");
  await p.keyboard.press(cmd + "+d");
  assert.equal(await paper.locator(".document-camera").count(), 2);
  assert.equal(
    await paper
      .locator("video")
      .nth(1)
      .evaluate((v) => v.srcObject),
    null,
  );
  await p.getByRole("button", { name: "Live präsentieren" }).click();
  await p.locator(".studio.live").waitFor();
  assert.equal(
    await p.evaluate(() => window.cameraTestTrack.readyState),
    "ended",
  );
  console.log(
    "PASS Echte Electron-Aufnahme mit simuliertem Videoeingang: Erstfreigabe abgelehnt, erneut erlaubt, ausschließlich Video, Einfrieren, Beenden, Drehung, Ausschnitt, Vergrößern, Neustart, simuliertes Abziehen, Übernahme als Bild und Undo. Leere Medientabelle vor Übernahme, PDF ohne Standbild, isolierte Kopie, Track am Sitzungswechsel beendet.",
  );
} finally {
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
