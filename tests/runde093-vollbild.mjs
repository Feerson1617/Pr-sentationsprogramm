import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { blank } from "../src/model.ts";
import assert from "node:assert/strict";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  tmp = await mkdtemp(join(tmpdir(), "folio-vollbild093-")),
  root = join(tmp, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde093", phase);
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(tmp, "material.json"), JSON.stringify({ root }));
await writeFile(
  join(root, "Test.folio"),
  JSON.stringify(blank("Vollbildversuch")),
);
const app = await _electron.launch({
  executablePath: resolve(bundle, "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + tmp],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  await p.locator(".paper").waitFor();
  const btn = (name) => p.getByRole("button", { name, exact: true }),
    start = () => btn("Live präsentieren").click(),
    idle = () =>
      p.waitForFunction(
        () =>
          !!document.querySelector(".studio.editor") &&
          !document.querySelector("dialog[open]"),
      ),
    live = p.locator(".studio.live");
  await app.evaluate(({ app }) => {
    const mod = process
        .getBuiltinModule("node:module")
        .createRequire(app.getAppPath() + "/desktop/main.cjs")(
        app.getAppPath() + "/desktop/presentation-screen.cjs",
      ),
      real = mod.change;
    globalThis.gate = { hold: false, queue: [], calls: [] };
    mod.change = (win, mode) => {
      const actual = real(win, mode),
        g = globalThis.gate;
      g.calls.push(mode);
      if (mode !== "enter" || !g.hold) return actual;
      g.hold = false;
      return new Promise((ok, no) =>
        g.queue.push((reject) =>
          reject ? no(Error("Absichtlich verspätete Antwort")) : ok(actual),
        ),
      );
    };
  });
  const full = () =>
    app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isSimpleFullScreen(),
    );
  const hold = () =>
    app.evaluate(() => {
      globalThis.gate.hold = true;
    });
  const release = (reject = false) =>
    app.evaluate((_, fail) => globalThis.gate.queue.shift()(fail), reject);
  const pending = async (n) => {
    for (let i = 0; i < 60; i++) {
      if ((await app.evaluate(() => globalThis.gate.queue.length)) === n)
        return;
      await p.waitForTimeout(20);
    }
    throw Error("Vollbildantwort nicht in Warteposition");
  };
  const finish = async () => {
    await p.getByTitle("Live-Präsentation beenden").click();
    await p.locator(".studio.editor").waitFor();
    assert.equal(await btn("Änderungen verwerfen").count(),0);
    await idle();
    assert.equal(await full(), false);
    assert.ok(await p.evaluate(() => window.folioFlushForClose()));
  };
  for (const [cause, when, failed] of [
    ["Klick", "während Vorbereitung", false],
    ["Escape", "in Live", false],
    ["Zeitlimit", "in Live", true],
    ["Klick", "nach Rückkehr", false],
  ]) {
    await app.evaluate(() => {
      globalThis.gate.calls = [];
    });
    await hold();
    await start();
    await pending(1);
    assert.equal(await full(), true);
    if (cause === "Klick") await btn("Vorbereitung abbrechen").click();
    else if (cause === "Escape") await p.keyboard.press("Escape");
    else {
      const dlg = p.getByRole("dialog", { name: "Hinweis" });
      await dlg.waitFor();
      await dlg
        .getByRole("button", { name: "Schließen", exact: true })
        .last()
        .click();
    }
    await idle();
    console.log(
      cause,
      "Editor vor Freigabe der alten Antwort, natives Vollbild",
      await full(),
    );
    if (phase === "vorher") {
      assert.equal(await full(), true);
      await release();
      break;
    }
    assert.equal(await full(), false);
    if (when === "während Vorbereitung") await hold();
    await start();
    if (when === "während Vorbereitung") {
      await pending(2);
      await release();
      await p.waitForTimeout(80);
      assert.equal(await full(), true);
      assert.equal(await live.count(), 0);
      await release();
    }
    await live.waitFor();
    assert.equal(await full(), true);
    if (when === "in Live") {
      await release(failed);
      await p.waitForTimeout(120);
      assert.equal(await full(), true);
      assert.equal(await live.count(), 1);
      assert.equal(await p.locator("dialog[open]").count(), 0);
    }
    if (cause === "Escape")
      await p.screenshot({ path: join(out, "Neuer-Live-Start.png") });
    await finish();
    if (when === "nach Rückkehr") {
      await release();
      await p.waitForTimeout(120);
      await idle();
      assert.equal(await full(), false);
    }
    const calls = await app.evaluate(() => globalThis.gate.calls);
    assert.deepEqual(calls, ["enter", "leave", "enter", "leave"]);
    console.log(
      cause,
      when,
      failed ? "späte Ablehnung" : "späte Bestätigung",
      calls,
      "PASS",
    );
  }
} finally {
  await app.close();
  await rm(tmp, { recursive: true, force: true });
}
