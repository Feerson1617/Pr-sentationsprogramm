import { _electron } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde092/tooltip"),
  dir = await mkdtemp(join(tmpdir(), "folio-hilfe-")),
  root = join(dir, "Material");
await mkdir(out, { recursive: true });
await mkdir(root);
await writeFile(join(dir, "material.json"), JSON.stringify({ root }));
const helper = join(dir, "windows");
execFileSync("swiftc", ["tests/mac-tooltip.swift", "-o", helper]);
const app = await _electron.launch({
  executablePath: resolve(process.argv[2], "Contents/MacOS/Folio"),
  args: ["--user-data-dir=" + dir],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
});
try {
  const p = await app.firstWindow();
  await p.locator(".paper").waitFor();
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].focus(),
  );
  const wins = () =>
    JSON.parse(
      execFileSync(helper, [String(app.process().pid)], { encoding: "utf8" }),
    ).filter(
      (w) => w.layer > 0 && w.bounds.Width < 360 && w.bounds.Height < 100,
    );
  const align = async (mid) => {
    await app.evaluate(({ BrowserWindow, screen }, mid) => {
      const w = BrowserWindow.getAllWindows()[0],
        at = screen.getCursorScreenPoint(),
        old = w.getBounds(),
        box = w.getContentBounds();
      w.setPosition(
        Math.round(at.x - mid.x - (box.x - old.x)),
        Math.round(at.y - mid.y - (box.y - old.y)),
      );
    }, mid);
    await p.waitForTimeout(200);
    const obs = await app.evaluate(({ BrowserWindow, screen }) => ({
      at: screen.getCursorScreenPoint(),
      box: BrowserWindow.getAllWindows()[0].getContentBounds(),
    }));
    console.log("Zeiger/Ziel", obs.at, mid, [
      obs.at.x - obs.box.x,
      obs.at.y - obs.box.y,
    ]);
    await p.mouse.move(Math.max(0, mid.x - 45), mid.y);
    await p.mouse.move(mid.x, mid.y);
    await app.evaluate(
      ({ BrowserWindow }, pt) =>
        BrowserWindow.getAllWindows()[0].webContents.sendInputEvent({
          type: "mouseMove",
          ...pt,
        }),
      mid,
    );
  };
  const names = process.argv[3]
    ? [process.argv[3]]
    : ["Mehr", "Form hinzufügen"];
  for (const name of names) {
    const b = await p.getByTitle(name, { exact: true }).boundingBox();
    await align({
      x: Math.round(b.x + b.width / 2),
      y: Math.round(b.y + b.height / 2),
    });
    const target = await p.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest("[title]")?.title,
      { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) },
    );
    console.log("Treffer unter dem Zeiger", target);
    assert.equal(target, name);
    const start = performance.now();
    let tip;
    while (performance.now() - start < 6000) {
      await p.waitForTimeout(90);
      tip = wins()[0];
      if (tip) break;
    }
    assert.ok(tip, "Kein natives Tooltipfenster für " + name);
    await p.waitForTimeout(150);
    execFileSync("screencapture", [
      "-x",
      "-l" + tip.id,
      join(out, "Tooltip-" + name.replace(/[^\p{L}]+/gu, "-") + ".png"),
    ]);
    console.log(
      name,
      "sichtbares Mac-Fenster",
      tip.id,
      tip.bounds,
      "Erscheinungszeit ms",
      Math.round(performance.now() - start),
    );
    const away = performance.now();
    await align({ x: 400, y: 310 });
    let visible = wins().length;
    while (visible && performance.now() - away < 4000) {
      await p.waitForTimeout(40);
      visible = wins().length;
    }
    console.log(
      "Nach Verlassen",
      visible,
      "Hilfefenster, Messdauer ms",
      Math.round(performance.now() - away),
    );
    assert.equal(visible, 0);
  }
} finally {
  await app.close();
  await rm(dir, { recursive: true, force: true });
}
