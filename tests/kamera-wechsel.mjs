// Only a generated worksheet is used. No permission for physical video inputs.
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { blank, item } from "../src/model.ts";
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
      let step = 0;
      window.scene = "sharp";
      window.paintSheet = () => {
        if (window.scene === "page") {
          ctx.fillStyle = "#f8f8f8";
          ctx.fillRect(0, 0, w, c.height);
          ctx.fillStyle = "#555";
          ctx.font = "32px sans-serif";
          ctx.fillText("B", 80, 84);
          return;
        }
        ctx.filter = window.scene === "sharp" ? "none" : "blur(24px)";
        ctx.drawImage(sheet, 0, 0);
        ctx.filter = "none";
        if (window.scene === "moving") {
          const n = ++step % 20;
          ctx.fillStyle = "rgba(0,0,0," + n * 0.006 + ")";
          ctx.fillRect(0, 0, w, c.height);
          ctx.fillStyle = "#30312f";
          ctx.fillRect(w / 2 - 36 + n, c.height / 2 - 50, 22, 100);
          ctx.fillRect(w / 2 + 14 + n, c.height / 2 - 50, 22, 100);
        }
      };
      window.paintSheet();
      navigator.mediaDevices.getUserMedia = async () => {
        const s = c.captureStream(25),
          t = (window.mockTrack = s.getVideoTracks()[0]);
        const interval = setInterval(() => {
          if (t.readyState === "ended") clearInterval(interval);
          else {
            if (window.scene === "moving") window.paintSheet();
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
    const scene = async (name) => {
      await p.evaluate((name) => {
        window.scene = name;
        window.paintSheet();
      }, name);
      await p.waitForTimeout(2100);
    };
    await scene("moving");
    const held =
      (await still.count()) === 1 &&
      (await still.evaluate((c) => window.fingerprint(c))) === good;
    await click("Bild einfrieren");
    await p.waitForTimeout(700);
    const retained =
      (await still.evaluate((c) => window.fingerprint(c))) === good;
    console.log("Bewegtes Ersatzbild", w, { held, retained });
    await click("Livebild starten");
    await scene("sharp");
    await scene("page");
    const live = (await still.count()) === 0;
    const page = await cam
      .locator("video")
      .evaluate((v) => window.fingerprint(v));
    await click("Bild einfrieren");
    await p.waitForTimeout(700);
    const fresh =
      (await still.evaluate((c) => window.fingerprint(c))) === page &&
      page !== good;
    console.log("Neue detailarme Seite", w, { live, fresh });
    assert.ok(held && retained && live && fresh);
    await movie?.();
  }
} finally {
  await app?.close();
  await rm(home, { recursive: true, force: true });
}
