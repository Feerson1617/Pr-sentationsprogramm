import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  realpath,
  readFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
import { clickInsertTool } from "./insert-tool.mjs";
const [bundle, file, out, mode] = process.argv.slice(2);
const long = mode === "long",
  base = mode === "base",
  short = mode === "smoke";
if (!file || !out || !["long", "complete", "base", "smoke"].includes(mode))
  throw Error("Folio.app, lokale Sequenz, Ausgabe und Modus angeben");
const home = await realpath(await mkdtemp(join(tmpdir(), "folio-abnahme-"))),
  root = join(home, "Daten"),
  profile = join(home, "Profil");
await mkdir(out, { recursive: true });
await mkdir(root);
await mkdir(profile);
await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
const d = blank("Unterrichtsbesuch");
d.slides = Array.from({ length: 22 }, (_, i) => ({
  ...slide("Schritt " + (i + 1)),
  items:
    i === 0 || i === 21
      ? []
      : [
          item("text", {
            id: "title" + i,
            x: 70,
            y: 50,
            w: 840,
            h: 100,
            size: 45,
            weight: 600,
            html: "Beobachtungen · " + i,
          }),
          item("shape", {
            id: "tile" + i,
            x: 180,
            y: 255,
            w: 365,
            h: 156,
            fill: "#b5d3c3",
            stroke: "#39654e",
            strokeWidth: 2,
            shape: "round",
            html: "Vermutung " + i,
          }),
          item("shape", {
            id: "answer" + i,
            x: 670,
            y: 250,
            w: 340,
            h: 168,
            fill: "#f0cf9d",
            html: "Begründung",
            cover: true,
          }),
          item("text", {
            id: "q" + i,
            x: 112,
            y: 510,
            w: 730,
            h: 130,
            html: "Welche Beobachtung stützt eure Vermutung?",
          }),
          ...(i === 1
            ? [
                item("timer", {
                  id: "clock",
                  x: 1040,
                  y: 420,
                  w: 220,
                  h: 236,
                  seconds: 3600,
                  global: true,
                }),
              ]
            : []),
        ],
}));
await writeFile(join(root, "Projekt.folio"), JSON.stringify(d));
let app,
  p,
  nav,
  cdp,
  zero = performance.now(),
  stage = "start";
const digest = async () => {
  const buf = await readFile(file);
  return {
    bytes: buf.length,
    sha256: createHash("sha256").update(buf).digest("hex"),
  };
};
const results = {
  mode,
  source: await digest(),
  interactions: [],
  memory: [],
  drag: [],
  errors: [],
  externalRequests: [],
  start: new Date().toISOString(),
};
const log = async () =>
  writeFile(join(out, "Unterricht.json"), JSON.stringify(results, null, 2));
const t = () => Math.round(performance.now() - zero);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rAF = () =>
  p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
      ),
  );
const btn = (name, o = p) => o.getByRole("button", { name, exact: true });
const go = (name) => nav.getByTitle(name, { exact: true }).click();
const shape = (i) => p.locator('.paper [data-item="tile' + i + '"]');
const key = async (name, f) => {
  const a = t();
  stage = name;
  await f();
  await rAF();
  results.interactions.push({ name, ms: t() - a, t: t() });
};
async function mem(phase) {
  const list = await app.evaluate(({ app }) =>
    app.getAppMetrics().map((m) => ({
      type: m.type,
      rss: m.memory.workingSetSize / 1024,
      cpu: m.cpu.percentCPUUsage,
    })),
  );
  results.memory.push({
    t: t(),
    phase,
    totalMiB: Math.round(list.reduce((a, b) => a + b.rss, 0)),
    list,
  });
  await log();
  console.log(t(), phase, results.memory.at(-1).totalMiB);
}
async function launch() {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: root,
    },
  });
  p = await app.firstWindow();
  p.setDefaultTimeout(18000);
  p.on("pageerror", (err) => results.errors.push(err.name));
  p.on("crash", () => results.errors.push("crash"));
  p.on("request", (req) => {
    if (/^https?:/.test(req.url()))
      results.externalRequests.push(req.resourceType());
  });
  await p.locator(".paper").waitFor();
  assert.equal(
    await app.evaluate(({ app }) => app.getPath("userData")),
    profile,
  );
  assert.equal(
    await p.evaluate(async () => (await window.folioDesktop.open()).path),
    root,
  );
  cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 5,
  });
  nav = p.locator(".live-navigation");
}
async function sourcePress(loc, touch = false) {
  await loc.waitFor();
  const handle = await loc.elementHandle();
  let f = await handle.ownerFrame();
  let pt = await handle.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    if (!el.contains(document.elementFromPoint(x, y)))
      throw Error("Lokales Ziel verdeckt");
    return { x, y };
  });
  while (f.parentFrame()) {
    const owner = await f.frameElement();
    pt = await owner.evaluate((el, a) => {
      const b = el.getBoundingClientRect(),
        x = b.x + ((a.x + el.clientLeft) * b.width) / el.offsetWidth,
        y = b.y + ((a.y + el.clientTop) * b.height) / el.offsetHeight;
      if (document.elementFromPoint(x, y) !== el)
        throw Error("Ziel überlagert");
      return { x, y };
    }, pt);
    await owner.dispose();
    f = f.parentFrame();
  }
  if (!touch) {
    await p.mouse.click(pt.x, pt.y);
  } else {
    // Let Chromium route a complete contact through the compositor. Raw CDP
    // touch events can be transformed twice in a cross-process child frame.
    await handle.evaluate((el) => {
      const w = el.ownerDocument.defaultView;
      const events = (w.tapProof = []);
      for (const type of ["pointerdown", "pointerup", "click"])
        w.addEventListener(
          type,
          (e) =>
            events.push({
              type,
              correct: el.contains(e.target),
              trusted: e.isTrusted,
              pointer: e.pointerType,
              x: e.screenX,
              y: e.screenY,
            }),
          {
            capture: true,
            once: type !== "click",
            signal: (w.tapAbort ??= new w.AbortController()).signal,
          },
        );
    });
    const origin = await p.evaluate(() => ({
      x: window.screenX,
      y: window.screenY,
    }));
    await cdp.send("Input.synthesizeTapGesture", {
      ...pt,
      duration: 55,
      gestureSourceType: "touch",
    });
    await wait(180);
    const events = await handle.evaluate((el) => {
      const w = el.ownerDocument.defaultView;
      w.tapAbort.abort();
      delete w.tapAbort;
      return w.tapProof;
    });
    (results.taps ??= []).push({ pt, origin, events });
    assert.deepEqual(
      events.map((e) => e.type),
      ["pointerdown", "pointerup", "click"],
    );
    for (const e of events) {
      assert.ok(
        e.correct && e.trusted && e.pointer === "touch",
        JSON.stringify(e),
      );
      assert.ok(
        Math.hypot(e.x - origin.x - pt.x, e.y - origin.y - pt.y) < 2,
        "Touch-Koordinaten " + JSON.stringify({ pt, origin, e }),
      );
    }
  }
  await handle.dispose();
}
async function intro(round) {
  const frame = p.frameLocator("iframe[title='Testsequenz']");
  await frame.locator("#start").waitFor();
  const id = await p
    .locator(".paper .element[data-kind=app]")
    .getAttribute("data-item");
  const quick = p.locator('.paper [data-quick-for="' + id + '"]');
  await key("Maximieren", async () => {
    if (base)
      await p
        .locator(".paper .element[data-kind=app]")
        .locator(".app-grip")
        .click({ button: "right" });
    else {
      await quick.click();
      console.log(t(), await p.locator(".action-ring").allInnerTexts());
    }
    await btn("Maximieren").click();
  });
  await nav.getByTitle("Größe wiederherstellen").waitFor();
  await mem("HTML bereit " + round);
  const body = frame.locator("body");
  const scene = (n) =>
    frame
      .locator(".s" + n)
      .first()
      .waitFor({ state: "attached" });
  await body.evaluate((el) => {
    const w = el.ownerDocument.defaultView;
    w.audioProof = [];
    w.taps = [];
    for (const kind of ["pointerdown", "pointerup", "pointercancel", "click"])
      w.addEventListener(
        kind,
        (e) =>
          w.taps.push([
            kind,
            e.pointerType,
            e.target.id,
            e.target.tagName,
            e.clientX,
            e.clientY,
          ]),
        true,
      );
    const old = w.AudioBufferSourceNode.prototype.start;
    w.AudioBufferSourceNode.prototype.start = function (...args) {
      w.audioProof.push({
        seconds: this.buffer.duration,
        state: this.context.state,
        peak: this.buffer
          .getChannelData(0)
          .reduce((a, b) => Math.max(a, Math.abs(b)), 0),
      });
      return old.apply(this, args);
    };
  });
  const press = async (code, touch = false) => {
    const menu = frame.locator("#menu");
    if ((await menu.getAttribute("aria-expanded")) !== "true")
      await sourcePress(menu, touch);
    if (touch)
      console.log(
        "Touch",
        code,
        await body.evaluate((el) =>
          el.ownerDocument.defaultView.taps.slice(-3),
        ),
      );
    await sourcePress(frame.locator('[data-cmd="' + code + '"]'), touch);
  };
  await key("HTML-Start", async () => {
    await sourcePress(frame.locator("#start"), round === 2);
    await scene(1);
  });
  if (round > 1) {
    await wait(1500);
    await key("HTML erneut abspielen", () => press("R"));
    await wait(500);
    return;
  }
  const full = long || mode === "complete";
  await wait(full ? 3350 : 1700);
  const proof = await body.evaluate(
    (el) => el.ownerDocument.defaultView.audioProof,
  );
  console.log("Audio", proof);
  results.audio = proof;
  assert.ok(
    proof.some(
      (a) => a.seconds > 0.1 && a.peak > 0.01 && a.state === "running",
    ),
  );
  for (const code of ["M", "M", "T", "T", "B", "B"])
    await key("HTML " + code, () => press(code));
  const keys = [
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "G",
    "V",
    "D",
    "L",
  ];
  const ms = [
    0, 3200, 8100, 13100, 1100, 11200, 1200, 4100, 900, 9300, 800, 860, 970,
    1650,
  ];
  for (let i = 2; i < keys.length; i++) {
    await key("Szene " + i, async () => {
      await press(keys[i], i % 3 === 0);
      await scene(i);
    });
    if (i === 2) {
      await wait(280);
      await press("P");
      await wait(210);
      await press("P");
      await press("R");
    }
    if (i === 5) {
      await wait(1250);
      const video = frame.locator("video#flug");
      const read = () =>
        video.evaluate((v) => ({
          time: v.currentTime,
          paused: v.paused,
          width: v.videoWidth,
          height: v.videoHeight,
          frames: v.getVideoPlaybackQuality().totalVideoFrames,
          dropped: v.getVideoPlaybackQuality().droppedVideoFrames,
        }));
      const first = await read();
      await wait(full ? 8000 : 1000);
      const second = await read();
      results.video = [first, second];
      console.log("Video", first, second);
      assert.ok(
        second.time > first.time &&
          second.frames > first.frames &&
          second.width > 0,
      );
      await mem("Video");
      if (full) await wait(2200);
    } else await wait(full ? ms[i] : 380);
  }
  await press("←");
  await scene(12);
  await press("→");
  await scene(13);
  await mem("HTML beendet");
}
async function jump(dir, n) {
  await key("Folie", async () => {
    await go(dir === 1 ? "Nächste Folie" : "Vorherige Folie");
    await p
      .locator(".live-slide-number")
      .filter({ hasText: new RegExp("^" + n + " /") })
      .waitFor();
  });
  if (n > 1) assert.equal(await p.locator(".paper iframe").count(), 0);
}
async function drag(i, dx, dy) {
  const o = shape(i),
    b = await o.boundingBox(),
    x = b.x + b.width * 0.35,
    y = b.y + b.height * 0.48;
  await p.evaluate(() => {
    window.times = [];
    window.painting = true;
    requestAnimationFrame(function f(t) {
      if (window.painting) {
        window.times.push(t);
        requestAnimationFrame(f);
      }
    });
  });
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx, y + dy, { steps: 10 });
  await rAF();
  const mid = await o.boundingBox();
  await p.mouse.up();
  await rAF();
  await wait(100);
  const end = await o.boundingBox();
  const times = await p.evaluate(() => {
    window.painting = false;
    return window.times;
  });
  results.drag.push({
    t: t(),
    i,
    b,
    mid,
    end,
    frames: times.slice(1).map((v, n) => +(v - times[n]).toFixed(2)),
  });
  assert.ok(
    Math.abs(mid.x - end.x) < 0.6 &&
      Math.abs(mid.y - end.y) < 0.6 &&
      Math.abs(b.x - mid.x) > 4,
  );
}
async function act(i) {
  await key("Aufdecken", () =>
    p.locator('[data-concealed="answer' + i + '"]').click(),
  );
  await drag(i, 72, 32);
  if (!base) {
    const ring = async () => {
      await p.locator('[data-quick-for="tile' + i + '"]').click();
      await p.locator(".action-ring").waitFor();
    };
    await key("Ring", ring);
    await btn("Verdecken").click();
    await p.locator('[data-concealed="tile' + i + '"]').click();
    await ring();
    await btn("Farbe").click();
    await btn("Farbe Blau").click();
  }
  await go("Rückgängig");
  await p.keyboard.press("Meta+Shift+z");
  await wait(130);
}
async function flush() {
  assert.equal(await p.evaluate(() => window.folioFlushForClose()), true);
}
try {
  await launch();
  await mem("Vorbereitung");
  await clickInsertTool(p.getByTitle("Anwendung einfügen"));
  await app.evaluate(({ dialog }, f) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
  }, file);
  await key("Import", async () => {
    await btn("HTML-Datei").click();
    await p.getByLabel("Name", { exact: true }).fill("Testsequenz");
    await btn("Speichern").click();
    await btn("Testsequenz").click();
    await p.locator(".paper [data-kind=app]").waitFor();
  });
  await flush();
  await app.close();
  app = null;
  zero = performance.now();
  results.lessonStart = new Date().toISOString();
  await key("Prozessstart", launch);
  await mem("Eröffnung");
  await key("HTML laden", async () => {
    await btn("Live präsentieren").click();
    await nav.waitFor();
    await p
      .frameLocator("iframe[title='Testsequenz']")
      .locator("#start")
      .waitFor();
  });
  results.view = await p.evaluate(() => [
    innerWidth,
    innerHeight,
    devicePixelRatio,
  ]);
  await intro(1);
  await jump(1, 2);
  await mem("Nach HTML");
  const clock = p.locator(".paper [data-item=clock]");
  await btn("Starten", clock).click();
  await btn("Pausieren", clock).waitFor();
  await act(1);
  if (long) {
    // Duplication retains the configured cover, not the ephemeral reveal.
    const all = p.locator(".paper .element,.paper [data-concealed]");
    const count = await all.count();
    const eyes = p.locator(".paper [data-concealed]");
    const hidden = await eyes.count();
    await p.locator('[data-quick-for="tile1"]').click();
    await key("Spontane Kopie", () => btn("Duplizieren").click());
    assert.equal(await all.count(), count + 1);
    assert.equal(await eyes.count(), hidden + 1);
    await go("Rückgängig");
    await rAF();
    assert.equal(await all.count(), count);
    assert.equal(await eyes.count(), hidden);
  }
  if (!short) {
    for (let n = 2; n <= 3; n++) {
      await jump(-1, 1);
      await intro(n);
      await jump(1, 2);
      await mem("Nach Rückkehr " + n);
    }
    for (let i = 2; i <= 20; i++) {
      if (long) await wait(Math.max(0, (i - 1) * 110000 - t()));
      await jump(1, i + 1);
      await act(i);
      await mem("Bearbeitung " + i);
      if (long) {
        await wait(32000);
        await drag(i, -46, 25);
        await wait(29500);
        await go("Rückgängig");
        await wait(900);
        await p.keyboard.press("Meta+Shift+z");
        await mem("Nach Korrektur " + i);
      }
    }
    await jump(1, 22);
    await go("Werkzeuge einblenden");
    const group = p.locator(".method-koffer");
    await group.locator("summary").click();
    await group.getByTitle("Wertequadrat einfügen").click();
    const board = p.locator(".paper [data-value-board]");
    await board.waitFor();
    const axis = async (k, v) => {
      const pt = await board.evaluate(
        (el, [k, v]) => {
          const { width: w, height: h } = el.viewBox.baseVal,
            l = Math.min(w * 0.62, h * 0.75) / 2;
          const p = new DOMPoint(
            w / 2 + (k === "x" ? l * v : 0),
            h / 2 - (k === "y" ? l * v : 0),
          ).matrixTransform(el.getScreenCTM());
          return { x: p.x, y: p.y };
        },
        [k, v],
      );
      await p.mouse.click(pt.x, pt.y);
    };
    for (let n = 1; n <= 12; n++) {
      await axis("x", n <= 6 ? 0.35 : 0.35 + n / 80);
      await axis("y", 0.55);
      await board
        .locator('[data-value-group="' + n + '"]')
        .waitFor({ state: "attached" });
      if (long) await wait(31000);
      await mem("Gruppe " + n);
    }
    await p.locator('[data-value-plus="12"]').click();
    await btn("Y-Position korrigieren").click();
    await axis("y", -0.42);
    await wait(320);
    assert.ok(
      Number(
        await board
          .locator('[data-value-group="12"]')
          .getAttribute("data-value-y"),
      ) < -0.4,
    );
    await btn("Schraffierung aller Gruppen").click();
    await flush();
    if (long) {
      while (t() < 2700000) {
        await p
          .locator(".value-legend-dot")
          .nth(Math.floor(t() / 30000) % 12)
          .click();
        await mem("Vergleich");
        await wait(Math.min(30000, Math.max(0, 2700000 - t())));
      }
    }
    results.elapsedBeforeClose = t();
    results.clockStillRunning = await btn("Pausieren", clock).isVisible();
    assert.ok(results.clockStillRunning);
    if (long) assert.ok(results.elapsedBeforeClose >= 2700000);
    await flush();
    await mem("Sitzungsende");
    await app.close();
    app = null;
    await key("Erneut öffnen", launch);
    await p
      .locator('.paper [data-value-group="12"]')
      .waitFor({ state: "attached" });
    await mem("Wiederhergestellt");
    await go("Live-Präsentation beenden");
    await btn("Änderungen übernehmen").click();
    await btn("Live präsentieren").waitFor();
    await flush();
    const saved = await p.evaluate(async () => {
      const w = (await window.folioDesktop.open()).workspace,
        d = w.entries.find((e) => e.doc.id === w.active).doc;
      return d.slides.map((s) =>
        s.items.map((o) => [
          o.kind,
          o.id,
          o.x,
          o.y,
          o.valueSquare?.positions.length,
        ]),
      );
    });
    assert.equal(saved.length, 22);
    assert.ok(saved[21].some((o) => o[4] === 12));
    results.saved = saved;
  }
  assert.deepEqual(await digest(), results.source);
  assert.deepEqual(results.errors, []);
  assert.deepEqual(results.externalRequests, []);
  results.end = t();
  results.pass = true;
  await log();
} catch (e) {
  results.failedAt = stage;
  results.error = e.message
    .slice(0, 370)
    .replaceAll(home, "[Test]")
    .replaceAll(file, "[Datei]");
  console.error(t(), stage, results.error);
  await log();
  process.exitCode = 1;
} finally {
  await app?.close();
  await rm(home, { recursive: true, force: true });
}
