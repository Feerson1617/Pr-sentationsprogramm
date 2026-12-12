import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    "4153",
    "--strictPort",
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
let browser;
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    }),
    p = await ctx.newPage();
  await p.goto("http://127.0.0.1:4153");
  await p.locator(".paper").waitFor();
  const click = (name) =>
    p
      .getByRole("button", { name, exact: true })
      .or(p.getByTitle(name, { exact: true }))
      .first()
      .click();
  await click("Neue Folie");
  await click("Neue Folie");
  for (const seconds of [8, 14]) {
    await click("Countdown hinzufügen");
    const field = p.getByLabel("Dauer (Sekunden)");
    await field.fill(String(seconds));
    await field.press("Enter");
    await p.getByLabel("Auf allen Folien").check();
    const box = await p.locator(".paper .element.selected").boundingBox();
    const x = box.x + box.width * .25, y = box.y + box.height * .2;
    await p.mouse.move(x, y); await p.mouse.down();
    await p.mouse.move(x + (seconds === 8 ? -145 : 145), y, {steps: 10}); await p.mouse.up();
  }
  await click("Live präsentieren");
  const starts = p.locator('.paper button[aria-label="Starten"]');
  await starts.first().click();
  await starts.last().click();
  await click("Vorherige Folie");
  assert.equal(await p.locator(".paper .countdown").count(), 2);
  const second = await ctx.newPage();
  await second.goto("about:blank");
  await second.bringToFront();
  await p.waitForTimeout(9200);
  await p.bringToFront();
  assert.equal(
    await p.locator('.paper [aria-label="Countdown 0:00"]').count(),
    1,
  );
  assert.equal(await p.locator('.paper [aria-label="Pausieren"]').count(), 1);
  await p.locator('.paper [aria-label="Pausieren"]').click();
  await p.locator('.paper [aria-label="Starten"]:not(:disabled)').click();
  await p.locator('.paper [aria-label="Zurücksetzen"]').last().click();
  assert.ok(
    await p.locator('.paper [aria-label="Countdown 0:14"]').isVisible(),
  );
  console.log(
    "PASS Zwei globale Timer, laufender Folienwechsel ohne Werkzeuge, inaktiver Tab über den Nullpunkt, Pause/Fortsetzen und Reset getrennt.",
  );
} finally {
  await browser?.close();
  server.kill();
}
