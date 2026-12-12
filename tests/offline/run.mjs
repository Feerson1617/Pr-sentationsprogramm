import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--disable-dev-shm-usage", "--no-sandbox", "--no-proxy-server"],
});
try {
  const ctx = await b.newContext({
      viewport: { width: 1440, height: 940 },
      serviceWorkers: "block",
    }),
    page = await ctx.newPage();
  const errors = [],
    external = [],
    workers = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  ctx.on("request", (req) => {
    const u = new URL(req.url());
    if (
      ["http:", "https:"].includes(u.protocol) &&
      u.origin !== "http://127.0.0.1:8765"
    )
      external.push(req.url());
  });
  page.on("worker", (w) => workers.push(w.url()));
  await page.goto("http://127.0.0.1:8765/tests/offline/Laufzeitpruefung.html");
  await page.getByRole("button", { name: "Prüfung starten" }).click();
  await page.waitForFunction(
    () =>
      ["fehler", "bestanden"].includes(
        document.querySelector("#result").dataset.state,
      ),
    null,
    { timeout: 100000 },
  );
  console.log(await page.locator("#result").innerText());
  assert.equal(
    await page.locator("#result").getAttribute("data-state"),
    "bestanden",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  assert.ok(
    workers.some((w) => w.includes("pdf.worker")),
    JSON.stringify(workers),
  );
  console.log(
    "Chromium",
    b.version(),
    "· echter PDF-Worker · keine externen HTTP(S)-Anfragen der Anwendung · keine unbehandelten Browserfehler.",
  );
} finally {
  await b.close();
}
