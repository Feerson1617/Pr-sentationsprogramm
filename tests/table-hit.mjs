import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { blank, item } from "../src/model.ts";
import { nativeScreenshot } from "./native-screenshot.mjs";

const temp = await mkdtemp(join(tmpdir(), "folio-treffer-"));
const root = join(temp, "Bücher");
let session;
try {
  await mkdir(root);
  await writeFile(join(temp, "material.json"), JSON.stringify({ root }));
  const doc = blank("Versuch vorbereiten");
  doc.slides[0].items = [
    item("text", {
      id: "titel",
      html: "Versuch auswerten",
      x: 60,
      y: 30,
      w: 750,
      h: 75,
      size: 52,
    }),
    item("table", { id: "raster", x: 60, y: 165, w: 540, h: 185 }),
  ];
  await writeFile(join(root, "Titel.folio"), JSON.stringify(doc));
  session = await _electron.launch({
    executablePath: join(process.env.FOLIO_APP, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + temp],
    env: {
      ...process.env,
      HOME: temp,
      CFFIXED_USER_HOME: temp,
      FOLIO_TEST_DOCUMENTS: root,
    },
  });
  const p = await session.firstWindow();
  const title = p.locator('.paper [data-item="titel"]');
  await title.waitFor();
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });
  for (const height of [653, 656, 720, 850]) {
    await session.evaluate(
      ({ BrowserWindow }, h) =>
        BrowserWindow.getAllWindows()[0].setContentSize(1320, h),
      height,
    );
    await p.waitForTimeout(250);
    const point = await title.evaluate((el) => {
      const r = el.getBoundingClientRect(),
        x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return {
        x,
        y,
        target: hit?.closest("[data-item]")?.getAttribute("data-item"),
        height: innerHeight,
      };
    });
    console.log(point);
    assert.equal(point.target, "titel");
    if (height === 653)
      await nativeScreenshot(
        session,
        join(process.env.RUNNER_TEMP, "Titel.png"),
      );
    if (height % 2) await title.click({ timeout: 2000 });
    else {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: point.x, y: point.y }],
      });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    await p
      .locator('.paper [data-item="titel"].selected')
      .waitFor({ timeout: 2000 });
    await p.keyboard.press("Escape");
  }
  console.log("PASS Überschrift über der Tabelle mit Maus und Touch");
} finally {
  await session?.close();
  await rm(temp, { recursive: true, force: true });
}
