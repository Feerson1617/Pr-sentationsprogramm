import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { chromium } from "playwright-core";

const temp = await mkdtemp(join(tmpdir(), "folio-mobil-"));
const cert = join(temp, "cert.pem"),
  key = join(temp, "key.pem");
const sock = createServer();
sock.listen(0, "127.0.0.1");
await once(sock, "listening");
const origin = "https://127.0.0.1:" + sock.address().port;
await new Promise((r) => sock.close(r));
execFileSync(
  "openssl",
  [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-days",
    "1",
    "-subj",
    "/CN=localhost",
    "-addext",
    "subjectAltName=IP:127.0.0.1",
    "-keyout",
    key,
    "-out",
    cert,
  ],
  { stdio: "ignore" },
);
const fingerprint = createHash("sha256")
  .update(
    new X509Certificate(await readFile(cert)).publicKey.export({
      format: "der",
      type: "spki",
    }),
  )
  .digest("base64");
const server = spawn(process.env.FOLIO_PYTHON || "python3", [
  "prototypes/mobilkamera/server.py",
  "--origin",
  origin,
  "--cert",
  cert,
  "--key",
  key,
]);
server.stderr.pipe(process.stderr);
let browser;
try {
  const started = await Promise.race([
    once(server.stdout, "data").then(([b]) => b.toString().trim()),
    once(server, "exit").then(() => {
      throw Error("HTTPS-Dienst beendet");
    }),
  ]);
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--ignore-certificate-errors-spki-list=" + fingerprint,
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  });
  const receiver = await browser.newPage(),
    sender = await browser.newPage();
  const click = (p, s) =>
    p.getByRole("button", { name: s, exact: true }).click();
  await receiver.goto(started.slice(started.indexOf("https://")));
  await click(receiver, "Gerät einladen");
  await receiver.locator("figure").waitFor();
  const link = await receiver.locator("#link").getAttribute("href");
  await receiver.waitForFunction(
    () => document.querySelector("img").naturalWidth > 0,
  );
  await sender.goto(link);
  await click(sender, "Verbindung anfragen");
  await receiver.getByRole("button", { name: "Gerät zulassen" }).waitFor();
  assert.equal(await sender.locator("#start").isVisible(), false);
  const duplicate = await browser.newPage();
  await duplicate.goto(link);
  await click(duplicate, "Verbindung anfragen");
  await duplicate
    .getByRole("status")
    .filter({ hasText: "abgelaufen" })
    .waitFor();
  await duplicate.close();
  await click(receiver, "Gerät zulassen");
  await click(sender, "Kamera freigeben");
  if (process.env.FOLIO_EXPECT_BLOCKED_WEBRTC === "1") {
    await sender
      .getByRole("status")
      .filter({ hasText: "Direktverbindung nicht verfügbar" })
      .waitFor();
    await receiver.getByRole("status").filter({ hasText: "beendet" }).waitFor();
    assert.equal(
      await sender.locator("video").evaluate((v) => v.srcObject),
      null,
    );
    console.log(
      "PASS Lokales HTTPS, QR-Grafik, zwei Browserkontexte, verbrauchter Einladungslink, getrennter Freigabeschritt. Verwaltetes Chromium meldet keine direkten ICE-Kandidaten. Folio beendet die Aufnahme und zeigt den lokalen Kameraweg an. Bildtransport zum Mobilgerät bleibt offen.",
    );
  } else {
    await click(receiver, "Bild einfrieren");
    const frozen = await receiver
      .locator("canvas")
      .evaluate((c) => c.toDataURL());
    assert.ok(frozen.length > 1000);
    assert.equal(
      await sender
        .locator("video")
        .evaluate((v) => v.srcObject.getAudioTracks().length),
      0,
    );
    await sender.evaluate(() => {
      window.firstTrack = document
        .querySelector("video")
        .srcObject.getVideoTracks()[0];
    });
    await click(sender, "Verbindung beenden");
    await receiver.getByRole("status").filter({ hasText: "beendet" }).waitFor();
    assert.equal(
      await sender.evaluate(() => window.firstTrack.readyState),
      "ended",
    );
    assert.equal(
      await receiver.locator("canvas").evaluate((c) => c.toDataURL()),
      frozen,
    );
    console.log(
      "PASS Zwei getrennte Chromium-Kontexte über lokales HTTPS. QR-Grafik geladen, Einmal-Link erneut abgewiesen, Freigabe auf beiden Seiten, direkte WebRTC-Bildübertragung mit simuliertem Eingang, kein Audiotrack. Standbild nach Trennung pixelgleich.",
    );
  }
} finally {
  await browser?.close();
  server.kill();
  await rm(temp, { recursive: true, force: true });
}
