// Only a generated worksheet is used. No permission for physical video inputs.
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { blank, item } from "../src/model.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";
import { record } from "./record.mjs";
const [bundle, out] = process.argv.slice(2);
const home = await realpath(
    await mkdtemp(join(tmpdir(), "folio-test-kamera-")),
  ),
  root = join(home, "Daten");
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(home, "material.json"), JSON.stringify({ root }));
const d = blank("Dokumentenkamera");
d.slides[0].items = [item("camera", { x: 140, y: 72, w: 1000, h: 562 })];
await writeFile(join(root, "Test.folio"), JSON.stringify(d));
let app;
try {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + home, "--use-fake-device-for-media-stream"],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: root,
    },
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1 });
  });
  await p
    .getByRole("button", { name: "Live präsentieren", exact: true })
    .click();
  const cam = p.locator(".paper .document-camera"),
    click = (t) => cam.getByTitle(t, { exact: true }).click(),
    still = cam.locator("canvas");
  for (const w of [1280, 1920]) {
    await p.evaluate((w) => {
      const c = document.createElement("canvas"),
        sheet = document.createElement("canvas");
      c.width = sheet.width = w;
      c.height = sheet.height = (w * 9) / 16;
      const ctx = c.getContext("2d"),
        paper = sheet.getContext("2d");
      paper.fillStyle = "#fcfbf5";
      paper.fillRect(0, 0, w, c.height);
      paper.fillStyle = "#265440";
      paper.font = "bold 46px sans-serif";
      paper.fillText("Wasserproben im Vergleich", 60, 95);
      for (let j = 0; j < 20; j++) {
        paper.fillStyle = j % 2 ? "#153a30" : "#2254a1";
        paper.font = (j % 3 === 0 ? 16 : 25) + "px sans-serif";
        paper.fillText(
          "Probe " +
            (j + 1) +
            "     Temperatur   " +
            (18 + j / 2) +
            " °C     ●     Leitfähigkeit   " +
            (240 + 3 * j) +
            " µS/cm",
          64,
          152 + j * 42,
        );
      }
      window.paintSheet = (blur) => {
        ctx.filter = blur ? "blur(24px)" : "none";
        ctx.drawImage(sheet, 0, 0);
        ctx.filter = "none";
        if (blur) {
          ctx.fillStyle = "#30312f";
          ctx.fillRect(w / 2 - 36, c.height / 2 - 50, 22, 100);
          ctx.fillRect(w / 2 + 14, c.height / 2 - 50, 22, 100);
        }
      };
      window.paintSheet(false);
      navigator.mediaDevices.getUserMedia = async () => {
        const s = c.captureStream(25),
          t = (window.mockTrack = s.getVideoTracks()[0]);
        const interval = setInterval(() => {
          if (t.readyState === "ended") clearInterval(interval);
          else {
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, 1, 1);
            t.requestFrame();
          }
        }, 50);
        return s;
      };
      window.fingerprint = (src) => {
        const cv = document.createElement("canvas");
        cv.width = w;
        cv.height = c.height;
        const x = cv.getContext("2d");
        x.drawImage(src, 0, 0);
        const a = x.getImageData(0, 0, w, c.height).data;
        let hash = 0;
        for (let i = 1; i < a.length; i += 4)
          hash = Math.imul(hash ^ a[i], 16777619);
        return hash;
      };
    }, w);
    const movie =
      w === 1920 && process.env.FOLIO_DEMO === "1"
        ? await record(
            await p.context().newCDPSession(p),
            join(out, "Kamera.webm"),
          )
        : null;
    await click("Livebild starten");
    await p.waitForTimeout(500);
    console.log(
      "Quelle",
      await cam.evaluate((el) => [
        el.innerText,
        el.querySelector("video").videoWidth,
        window.mockTrack?.readyState,
      ]),
    );
    await p.waitForFunction(
      (w) => document.querySelector(".paper video")?.videoWidth === w,
      w,
    );
    await p.waitForTimeout(900);
    const good = await cam
      .locator("video")
      .evaluate((v) => window.fingerprint(v));
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => window.paintSheet(true));
      await still.waitFor();
      await p.waitForTimeout(1250);
      assert.notEqual(
        await cam.locator("video").evaluate((v) => window.fingerprint(v)),
        good,
      );
      assert.deepEqual(
        await still.evaluate((c) => [c.width, c.height, window.fingerprint(c)]),
        [w, (w * 9) / 16, good],
      );
      if (i === 2) break;
      if (i === 1)
        await p.evaluate(() =>
          window.mockTrack.dispatchEvent(new Event("mute")),
        );
      await p.evaluate(() => {
        window.paintSheet(false);
        window.mockTrack.dispatchEvent(new Event("unmute"));
      });
      await still.waitFor({ state: "detached" });
      await p.waitForTimeout(450);
    }
    await nativeScreenshot(app, join(out, "Arbeitsblatt-" + w + ".png"));
    if (w === 1280)
      await p.evaluate(() => {
        window.mockTrack.stop();
        window.mockTrack.dispatchEvent(new Event("ended"));
      });
    else await click("Bild einfrieren");
    await p.waitForFunction(() => window.mockTrack.readyState === "ended");
    await p.waitForTimeout(500);
    assert.equal(await still.evaluate((c) => window.fingerprint(c)), good);
    assert.ok(await p.evaluate(() => window.folioFlushForClose()));
    assert.deepEqual(
      await p.evaluate(async () =>
        Object.keys(
          (await window.folioDesktop.open()).workspace.live.doc.media,
        ),
      ),
      [],
    );
    console.log(
      "PASS synthetisches Arbeitsblatt",
      w,
      "x",
      (w * 9) / 16,
      "3 Pausen, 2 Fortsetzungen, identischer Grünkanal-Prüfwert",
      good,
      w === 1280 ? "Trennung" : "Folio-Standbild",
      "keine Medien gespeichert",
    );
    await movie?.();
  }
} finally {
  await app?.close();
  await rm(home, { recursive: true, force: true });
}
