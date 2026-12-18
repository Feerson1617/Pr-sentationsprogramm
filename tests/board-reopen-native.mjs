// Test the packed application. Optionally read a local COPY instead of the
// neutral CI fixture. Only the private, disposable material root is writable.
import assert from "node:assert/strict";
import test from "node:test";
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { _electron } from "playwright-core";
import { blank, item } from "../src/model.ts";

const fixture = process.env.FOLIO_BOARD_FIXTURE;
if (fixture && process.env.GITHUB_ACTIONS)
  throw Error("In CI nur neutrale Beispieldaten");
const source = fixture
  ? JSON.parse(await readFile(fixture, "utf8"))
  : blank("Formen");
if (!fixture)
  source.slides[0].items = [
    item("shape", {
      shape: "round",
      x: 110,
      y: 95,
      w: 194,
      h: 38,
      size: 30,
      html: "Karte",
    }),
    item("shape", {
      shape: "round",
      x: 96,
      y: 285,
      w: 230,
      h: 140,
      size: 30,
      html: "Gruppe",
    }),
    // On the second pull the contact point can land on this neighbour.
    item("shape", {
      shape: "round",
      x: 291,
      y: 401,
      w: 130,
      h: 70,
      html: "Nachbar",
    }),
  ];
const rounded = source.slides[0].items.filter((i) => i.shape === "round");
const flat = rounded.reduce((a, b) => (a.h < b.h ? a : b));
const card = rounded[1];
assert.ok(card !== flat && flat.h < 45 && card.h > 85);
const geo = (o) => [o.x, o.y, o.w, o.h];
const same = (a, b, eps = 0.02) =>
  a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < eps);
const dist = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

async function check(mode, action, grip, type, release = "normal") {
  const home = await realpath(await mkdtemp(join(tmpdir(), "folio-formen-")));
  const profile = join(home, "Profil"),
    root = join(home, "Material");
  const target = grip === "e" ? flat : card;
  const live = mode === "Live";
  let app, p, cdp, el;
  const errors = [];
  const wait = (ms) => p.waitForTimeout(ms);
  const measure = () =>
    el.evaluate((node) => {
      const r = node.getBoundingClientRect(),
        s = node.style;
      return {
        box: [r.x, r.y, r.width, r.height],
        model: [s.left, s.top, s.width, s.height].map(parseFloat),
      };
    });
  async function launch() {
    app = await _electron.launch({
      executablePath: join(process.env.FOLIO_APP, "Contents/MacOS/Folio"),
      args: ["--user-data-dir=" + profile],
      env: {
        ...process.env,
        HOME: home,
        CFFIXED_USER_HOME: home,
        FOLIO_TEST_DOCUMENTS: root,
      },
    });
    p = await app.firstWindow();
    p.setDefaultTimeout(7500);
    p.on("pageerror", () => errors.push("Renderer"));
    assert.equal(
      await app.evaluate(({ app }) => app.getPath("userData")),
      profile,
    );
    cdp = await p.context().newCDPSession(p);
    await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await cdp.send("Emulation.setTouchEmulationEnabled", {
      enabled: true,
      maxTouchPoints: 3,
    });
    el = p.locator('.paper [data-item="' + target.id + '"]');
    await el.waitFor();
    await p.evaluate(() => document.fonts.ready.then(() => true));
    await wait(300);
  }
  async function disk() {
    return p.evaluate(
      async ({ id, live }) => {
        if (!(await window.folioFlushForClose()))
          throw Error("Speicherung fehlgeschlagen");
        const w = (await window.folioDesktop.open()).workspace;
        if (!!w.live !== live) throw Error("Falscher Sitzungsmodus");
        if (w.entries.length !== 1)
          throw Error("Isolierte Bibliothek erwartet");
        const doc = live ? w.live.doc : w.entries[0].doc;
        const it = doc.slides[0].items.find((i) => i.id === id);
        return [it.x, it.y, it.w, it.h];
      },
      { id: target.id, live },
    );
  }
  // Count actual successful native saves, including session saves. The
  // original implementation and its serialized queue run unmodified.
  async function countSaves() {
    await app.evaluate(({ app }, root) => {
      const req = process
        .getBuiltinModule("node:module")
        .createRequire(app.getAppPath() + "/desktop/main.cjs");
      const proto = req("./library.cjs").LibraryStore.prototype;
      const save = proto.save;
      globalThis.writes = [];
      proto.save = async function (delta) {
        if (this.root !== root) throw Error("Fremde Testbibliothek");
        const result = await save.call(this, delta);
        globalThis.writes.push(
          result?.needLiveDoc
            ? "retry"
            : delta.live?.doc
              ? "live"
              : delta.changes.length
                ? "project"
                : "other",
        );
        return result;
      };
    }, root);
  }
  const writes = () => app.evaluate(() => globalThis.writes);
  const input = (device, kind, x, y) =>
    device === "touch"
      ? cdp.send("Input.dispatchTouchEvent", {
          type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[kind],
          touchPoints: kind === "up" ? [] : [{ x, y, id: 1 }],
        })
      : cdp.send("Input.dispatchMouseEvent", {
          type: {
            down: "mousePressed",
            move: "mouseMoved",
            up: "mouseReleased",
          }[kind],
          pointerType: device,
          button: "left",
          buttons: kind === "up" ? 0 : 1,
          clickCount: 1,
          x,
          y,
        });
  // After reopening a moved shape its centre can be under a neighbour.
  async function visiblePoint(handle) {
    const contact = await handle.evaluate((node) => {
      const r = node.getBoundingClientRect();
      for (const fy of [0.5, 0.25, 0.75]) {
        for (const fx of [0.5, 0.32, 0.68, 0.16, 0.84]) {
          const x = Math.round(r.x + r.width * fx),
            y = Math.round(r.y + r.height * fy);
          if (node.contains(document.elementFromPoint(x, y))) return { x, y };
        }
      }
    });
    assert.ok(contact, "Form oder Griff erreichbar");
    return contact;
  }
  async function selectShape() {
    const { x, y } = await visiblePoint(el);
    await p.mouse.click(x, y);
  }
  async function pull(device, sign, sequence = "normal") {
    const releaseFirst = sequence !== "normal";
    const handle = grip ? p.locator('.paper [data-grip="' + grip + '"]') : el;
    const { x, y } = await visiblePoint(handle);
    const dx = sign * (releaseFirst ? 60 : 50),
      dy = grip === "e" ? 0 : sign * (releaseFirst ? 10 : 31);
    const from = await measure();
    if (releaseFirst)
      await handle.evaluate((holder) => {
        holder.addEventListener(
          "gotpointercapture",
          (e) => {
            window.heldPointer = e.pointerId;
          },
          { once: true },
        );
      });
    await input(device, "down", x, y);
    for (const u of [0.25, 0.5, 0.75, 1])
      await input(
        device,
        "move",
        x + Math.round(dx * u),
        y + Math.round(dy * u),
      );
    await wait(80);
    const preview = await measure();
    await el.evaluate((node) => {
      window.positions = [];
      const others = [
        ...document.querySelectorAll(".paper [data-item]"),
      ].filter((el) => el !== node);
      const geometry = () =>
        others
          .map((el) => {
            const r = el.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height];
          })
          .flat()
          .join(",");
      const initial = geometry();
      window.neighbourMoved = false;
      const sample = () => {
        if (geometry() !== initial) window.neighbourMoved = true;
        const r = node.getBoundingClientRect();
        window.positions.push([r.x, r.y, r.width, r.height]);
        window.sampleId = requestAnimationFrame(sample);
      };
      sample();
    });
    if (releaseFirst) {
      await handle.evaluate((holder, sequence) => {
        window.releaseOrder = [];
        const events = ["lostpointercapture", "pointerup"];
        if (sequence === "hover") events.push("pointermove");
        for (const name of events)
          document.addEventListener(
            name,
            (e) => window.releaseOrder.push([name, e.buttons]),
            {
              capture: true,
              once: true,
            },
          );
        if (!holder.hasPointerCapture(window.heldPointer))
          throw Error("Der Griff hat den Zeiger nicht erfasst");
        if (sequence === "early")
          holder.releasePointerCapture(window.heldPointer);
      }, sequence);
    }
    if (sequence === "hover") {
      // Chromium itself releases capture on a move with no button held.
      // The separate mouse-up can arrive after the next paint.
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        pointerType: "mouse",
        button: "none",
        buttons: 0,
        x: x + dx + 0.25,
        y: y + dy,
      });
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(true)),
            ),
          ),
      );
    }
    await input(device, "up", x + dx, y + dy);
    if (releaseFirst)
      assert.deepEqual(await p.evaluate(() => window.releaseOrder), [
        ["lostpointercapture", 0],
        ...(sequence === "hover" ? [["pointermove", 0]] : []),
        ["pointerup", 0],
      ]);
    return { from, preview, x, y, dx, dy };
  }
  async function finish(expected) {
    const { frames, neighbourMoved } = await p.evaluate(() => {
      cancelAnimationFrame(window.sampleId);
      return {
        frames: window.positions,
        neighbourMoved: window.neighbourMoved,
      };
    });
    assert.equal(neighbourMoved, false, "Nachbarform mitbewegt");
    const deviation = Math.max(...frames.map((box) => dist(box, expected.box)));
    return { frames: frames.length, deviation: +deviation.toFixed(3) };
  }
  async function echo({ x, y, dx, dy }) {
    await input("mouse", "down", x + dx, y + dy);
    await input("mouse", "move", x, y);
    await input("mouse", "up", x, y);
  }
  try {
    await mkdir(profile);
    await mkdir(root);
    await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
    const file = join(root, "Versuch.folio"),
      initial = JSON.stringify(source);
    await writeFile(file, initial);
    await launch();
    const version = await app.evaluate(({ app }) => app.getVersion());
    if (live) {
      await p
        .getByRole("button", { name: "Live präsentieren", exact: true })
        .click();
      const proceed = p.getByRole("button", { name: "Trotzdem präsentieren" });
      const nav = p.locator(".live-navigation");
      await proceed.or(nav).first().waitFor();
      if (await proceed.isVisible()) await proceed.click();
      await nav.waitFor();
      await wait(650);
    }
    await selectShape();
    await wait(400);
    await disk();
    await countSaves();
    if (!live && release === "hover")
      await p.locator(".inspector.has-selection .object-properties").waitFor();
    const first = await pull(type, 1, release);
    // Let autosave fire first. Sending the echo inside its debounce period
    // alone could mask a second write by folding both into the same save.
    await wait(310);
    if (release === "normal") await echo(first);
    await wait(520);
    const painted = await finish(first.preview);
    const stored = await disk(),
      saved = await writes();
    await app.close();
    app = null;
    await launch();
    const reopened = await disk(),
      reopenedBox = (await measure()).model;
    const { from, preview } = first;
    const moved = grip
      ? preview.model[2] - from.model[2] > 25
      : preview.model[0] - from.model[0] > 25;
    const correct =
      same(stored, preview.model) &&
      same(reopened, preview.model) &&
      same(reopenedBox, preview.model);
    console.log(
      JSON.stringify({
        version,
        mode,
        action,
        type,
        release,
        moved,
        ...painted,
        saved,
        correct,
      }),
    );
    assert.ok(moved, "Die erste Vorschau muss sich tatsächlich ändern");
    if (grip === "e")
      assert.ok(
        [0, 1, 3].every(
          (k) => Math.abs(from.model[k] - preview.model[k]) < 0.02,
        ),
        "Seitenzug verändert nur die Breite",
      );
    assert.ok(
      painted.frames > 3 && painted.deviation < 0.5,
      "Sichtbarer Rücksprung",
    );
    assert.deepEqual(saved, [live ? "live" : "project"]);
    assert.ok(correct, "Gespeicherte und wiedergeöffnete Geometrie");
    assert.ok(same(geo(target), from.model));
    if (live)
      assert.equal(
        (await readFile(file, "utf8")) === initial,
        true,
        "Live verändert das Original",
      );

    // Repeat after restarting. A real, immediate second drag follows the
    // delayed mouse sequence, without a click or an artificial time barrier.
    await selectShape();
    await wait(350);
    await disk();
    await countSaves();
    const next = await pull(type, 1, release);
    await wait(310);
    await echo(next);
    await wait(25);
    const seen = await finish(next.preview);
    assert.ok(seen.frames > 2 && seen.deviation < 0.5);
    assert.ok(
      await el.evaluate((node) => node.classList.contains("selected")),
      "Unveränderte Auswahl",
    );
    const second = await pull("mouse", -1);
    await wait(480);
    const again = await finish(second.preview);
    const result = await disk();
    const pair = await writes();
    assert.ok(same(second.from.model, next.preview.model));
    assert.ok(
      dist(second.from.model, second.preview.model) > 25,
      "Unmittelbarer zweiter Zug blockiert",
    );
    assert.ok(
      again.frames > 2 &&
        again.deviation < 0.5 &&
        same(result, second.preview.model),
    );
    assert.deepEqual(pair, Array(2).fill(live ? "live" : "project"));
    await p.keyboard.press("Meta+z");
    await wait(120);
    assert.ok(
      same((await measure()).model, next.preview.model),
      "Undo ausschließlich zweiter Zug",
    );
    await p.keyboard.press("Meta+z");
    await wait(120);
    assert.ok(
      same((await measure()).model, next.from.model),
      "Undo erster Zug ohne Phantomschritt",
    );
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        version,
        mode,
        action,
        secondDrag: true,
        pair,
        undo: true,
      }),
    );
  } finally {
    await app?.close();
    await rm(home, { recursive: true, force: true });
  }
}
for (const mode of ["Editor", "Live"]) {
  for (const [action, grip] of [
    ["Verschieben", null],
    ["Eckgriff", "se"],
    ["Seitengriff", "e"],
  ])
    test(mode + " · Mausbewegung ohne Taste vor Loslassen · " + action, () =>
      check(mode, action, grip, "mouse", "hover"),
    );
  test(mode + " · Mausfreigabe vor Loslassen beim Skalieren", () =>
    check(mode, "Eckgriff", "se", "mouse", "early"),
  );
  test(mode + " · Mausfreigabe vor Loslassen beim Verschieben", () =>
    check(mode, "Verschieben", null, "mouse", "early"),
  );
  test(mode + " · Rundung verschieben und erneut öffnen", () =>
    check(mode, "Verschieben", null, "touch"),
  );
  test(mode + " · Rundung skalieren und erneut öffnen", () =>
    check(mode, "Skalieren", "se", "pen"),
  );
  test(mode + " · Seitengriff an flacher Rundung", () =>
    check(mode, "Seitengriff", "e", "touch"),
  );
}
