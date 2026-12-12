import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { item, blank } from "../src/model.ts";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  tmp = await mkdtemp(join(tmpdir(), "folio-abbruch-")),
  root = join(tmp, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde092", phase),
  d = blank("Abbruchversuch");
await mkdir(root);
await mkdir(out, { recursive: true });
d.slides[0].items = [item("text", { w: 400, h: 160, html: "Arbeitsauftrag" })];
await writeFile(join(root, "Test.folio"), JSON.stringify(d));
await writeFile(join(tmp, "material.json"), JSON.stringify({ root }));
const app = await _electron.launch({
  executablePath: resolve(bundle, "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + tmp],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(13000);
  await p.locator(".paper").waitFor();
  await p.evaluate(() => {
    window.phases = [];
    window.addEventListener("folio:live-phase", (e) =>
      window.phases.push(e.detail),
    );
  });
  const btn = (n) => p.getByRole("button", { name: n, exact: true }),
    start = btn("Live präsentieren");
  for (const kind of phase === "vorher"
    ? ["Vollbild abgebrochen"]
    : [
        "Vollbild abgebrochen",
        "Vollbild Zeitlimit",
        "Schriften Zeitlimit",
        "Schriften fehlgeschlagen",
      ]) {
    if (phase !== "vorher" && kind.startsWith("Vollbild"))
      await app.evaluate(({ app }) => {
        const req=process.getBuiltinModule("node:module").createRequire(app.getAppPath()+"/desktop/main.cjs"); const service = req(
            app.getAppPath() + "/desktop/presentation-screen.cjs",
          ),
          real = service.change;
        service.change = (win, mode) => {
          service.change = real;
          return mode === "enter" ? new Promise(() => {}) : real(win, mode);
        };
      });
    await p.evaluate((kind) => {
      window.phases = [];
      if (kind.startsWith("Vollbild")) {
        window.hook = { f: Element.prototype.requestFullscreen };
        Element.prototype.requestFullscreen = () => new Promise(() => {});
      } else {
        window.hook = { font: true };
        Object.defineProperty(document.fonts, "ready", {
          configurable: true,
          get: () =>
            kind.endsWith("fehlgeschlagen")
              ? Promise.reject(Error("Schrift-Testfehler"))
              : new Promise(() => {}),
        });
      }
    }, kind);
    const t = performance.now();
    await start.click();
    if (phase === "vorher") {
      await p.waitForTimeout(1400);
      assert.equal(await btn("Vorbereitung abbrechen").count(), 0);
      assert.equal(await p.locator(".studio.live").count(), 0);
      await p.keyboard.press("Escape");
      assert.ok(await p.locator("dialog[open]").count());
      console.log(
        "Simuliert ausstehender Vollbildwechsel hält Vorbereitung offen, Escape gibt den Editor nicht frei.",
      );
      await p.screenshot({ path: join(out, "Vorbereitung-blockiert.png") });
      break;
    }
    if (kind === "Vollbild abgebrochen") {
      await btn("Vorbereitung abbrechen").click();
    } else {
      const dialog = p.getByRole("dialog", { name: "Hinweis" });
      await dialog.waitFor();
      console.log(kind, await dialog.locator('[role="alert"]').innerText());
      await p.screenshot({
        path: join(out, kind.replaceAll(" ", "-") + ".png"),
      });
      await dialog
        .getByRole("button", { name: "Schließen", exact: true })
        .last()
        .click();
    }
    await p.waitForFunction(
      () =>
        !document.querySelector("dialog[open]") &&
        !document.querySelector(".studio.live"),
    );
    console.log(
      kind,
      "Editor wieder frei nach ms",
      Math.round(performance.now() - t),
      await p.evaluate(() => window.phases),
    );
    await p.evaluate(() => {
      if (window.hook.font) delete document.fonts.ready;
      else Element.prototype.requestFullscreen = window.hook.f;
    });
    await start.click();
    await p.locator(".studio.live").waitFor();
    await p.getByTitle("Live-Präsentation beenden").click();
    await p.locator(".studio.editor").waitFor();
    assert.equal(await btn("Änderungen verwerfen").count(),0);
    await p.locator(".studio.editor").waitFor();
    assert.ok(await p.evaluate(() => window.folioFlushForClose()));
    console.log("Erneuter echter Start, Rückkehr und Speichern erfolgreich.");
  }
} finally {
  await app.close();
  await rm(tmp, { recursive: true, force: true });
}
