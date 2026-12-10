// Manual, opt-in hardware acceptance. No image, sound, device IDs or profile retained.
import { _electron } from "playwright-core";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
if (
  process.platform !== "darwin" ||
  process.env.FOLIO_REAL_CAMERA !== "builtin"
)
  throw Error("Gerätetest erfordert ausdrückliche Freigabe.");
const profile = await mkdtemp(join(tmpdir(), "folio-mac-kamera-"));
const app = await _electron.launch({
  executablePath: process.env.ELECTRON_PATH,
  args: [
    "--user-data-dir=" + profile,
    ...(process.env.ELECTRON_PATH ? [] : ["."]),
  ],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: join(profile, "Dokumente") },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(20000);
  await p.locator(".paper").waitFor();
  await p.getByTitle("Dokumentenkamera hinzufügen").click();
  const cam = p.locator(".paper .document-camera");
  // The owner specifically authorized the built-in FaceTime camera. Apple's TCC dialog is unchanged.
  await app.evaluate(({ dialog }) => {
    const show = dialog.showMessageBox;
    dialog.showMessageBox = async (w, opt) =>
      opt?.message === "Dokumentenkamera für diese Aufnahme freigeben?"
        ? { response: 1 }
        : show(w, opt);
  });
  await cam.getByTitle("Kamera und Bildausschnitt").click();
  await cam.getByRole("button", { name: "Videoeingänge anzeigen" }).click();
  const select = cam.getByRole("combobox"),
    opt = select
      .locator("option")
      .filter({ hasText: /FaceTime|Built.in|integriert/i });
  await opt.waitFor({ state: "attached", timeout: 120000 });
  const id = await opt.getAttribute("value");
  assert.ok(id);
  await select.selectOption(id);
  await cam.getByTitle("Livebild starten").click();
  const vid = cam.locator("video");
  await p.waitForFunction(
    () =>
      document.querySelector(".paper .document-camera video")?.videoWidth > 0,
    {},
    { timeout: 20000 },
  );
  const stats = await vid.evaluate((v) => {
    const t = v.srcObject.getVideoTracks()[0];
    window.trackUnderTest = t;
    return {
      builtin: /FaceTime|Built.in|integriert/i.test(t.label),
      width: v.videoWidth,
      height: v.videoHeight,
      audio: v.srcObject.getAudioTracks().length,
    };
  });
  await cam.getByTitle("Livebild beenden").click();
  assert.ok(
    stats.builtin && stats.width > 0 && stats.height > 0 && stats.audio === 0,
  );
  assert.equal(
    await p.evaluate(() => window.trackUnderTest.readyState),
    "ended",
  );
  console.log(
    "PASS FaceTime HD, Bildfluss",
    stats.width,
    "×",
    stats.height,
    "Pixel, kein Audiotrack, Track beendet. Keine Aufnahme gespeichert.",
  );
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
