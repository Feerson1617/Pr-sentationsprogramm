import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = createServer(async (req, res) => {
  const js = req.url === "/camera.js";
  res.setHeader("content-type", js ? "text/javascript" : "text/html");
  res.end(
    await readFile("prototypes/kamera/" + (js ? "camera.js" : "index.html")),
  );
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--no-sandbox",
  ],
});
try {
  const p = await b.newPage();
  await p.goto("http://127.0.0.1:" + server.address().port);
  await p.getByRole("button", { name: "Kamera starten", exact: true }).click();
  await p.getByRole("button", { name: "Bild einfrieren", exact: true }).click();
  const frozen = await p.locator("canvas").evaluate((c) => c.toDataURL());
  await p
    .getByRole("button", { name: "Übertragung beenden", exact: true })
    .click();
  assert.ok(await p.locator("canvas").isVisible());
  assert.equal(
    await p.locator("canvas").evaluate((c) => c.toDataURL()),
    frozen,
  );
  assert.equal(await p.locator("video").evaluate((v) => v.srcObject), null);
  console.log(
    "PASS Kameraprototyp mit synthetischer Chromium-Quelle: Freigabe, Standbild, Trennen und unveränderte Pixel.",
  );
} finally {
  await b.close();
  server.close();
}
