import { clickInsertTool } from "./insert-tool.mjs";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const server = spawn(
  "python3",
  [
    "-u",
    "-m",
    "http.server",
    "4173",
    "--bind",
    "127.0.0.1",
    "--directory",
    "dist",
  ],
  { stdio: ["ignore", "pipe", "ignore"] },
);
let browser;
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server beendet");
    }),
  ]);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  const ctx = await browser.newContext({
      viewport: { width: 1366, height: 850 },
      hasTouch: true,
    }),
    page = await ctx.newPage(),
    cdp = await ctx.newCDPSession(page);
  await page.addInitScript(() => {
    window.writes = 0;
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      window.writes++;
      return original.apply(this, args);
    };
  });
  await page.goto("http://127.0.0.1:4173");
  await page.locator(".paper").waitFor();
  await page.getByTitle("Neue Folie", { exact: true }).click();
  await clickInsertTool(page.getByTitle("Tafelwerkzeuge öffnen"));
  const rect = await page.locator(".board-input").boundingBox(),
    times = [];
  const writes = await page.evaluate(() => window.writes),
    started = performance.now(),
    heap = await cdp.send("Runtime.getHeapUsage");
  for (let i = 0; i < 320; i++) {
    const x = rect.x + rect.width * (0.08 + (i % 32) * 0.024),
      y = rect.y + rect.height * (0.12 + Math.floor(i / 32) * 0.067);
    const t = performance.now();
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      buttons: 1,
      clickCount: 1,
      pointerType: "pen",
      force: 0.5,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: x + 7,
      y: y - 3,
      buttons: 1,
      pointerType: "pen",
      force: 0.5,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: x + 11,
      y: y + 3,
      button: "left",
      buttons: 0,
      clickCount: 1,
      pointerType: "pen",
    });
    times.push(performance.now() - t);
  }
  const elapsed = performance.now() - started;
  await page.waitForTimeout(500);
  assert.equal(await page.locator(".paper [data-kind=ink]").count(), 320);
  const puts = (await page.evaluate(() => window.writes)) - writes;
  assert.ok(puts < 320);
  const totalPoints = await page
    .locator(".paper [data-kind=ink] path")
    .evaluateAll((els) =>
      els.reduce(
        (s, el) => s + (el.getAttribute("d").match(/[ML]/g) || []).length,
        0,
      ),
    );
  await page.getByRole("button", { name: "Laserpointer", exact: true }).tap();
  await page.locator(".board-input").tap({ position: { x: 120, y: 100 } });
  assert.equal(await page.locator(".paper [data-kind=ink]").count(), 320);
  const result = {
    platform:
      "Chromium auf " + process.platform + ", CDP-Stifteingabe, Touch emuliert",
    strokes: 320,
    points: totalPoints,
    elapsedMs: Math.round(elapsed),
    p95GestureMs: Math.round(times.sort((a, b) => a - b)[303]),
    indexedDBPuts: puts,
    heapBeforeMiB: Math.round(heap.usedSize / 1048576),
    heapAfterMiB: Math.round(
      (await cdp.send("Runtime.getHeapUsage")).usedSize / 1048576,
    ),
  };
  await writeFile("evidence/Tafel-Last.json", JSON.stringify(result, null, 2));
  console.log(result);
  await page.reload();
  await page.locator(".paper").waitFor();
  await page.locator(".thumb").nth(1).click();
  assert.equal(await page.locator(".paper [data-kind=ink]").count(), 320);
} finally {
  await browser?.close();
  server.kill();
}
