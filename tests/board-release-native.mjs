// Exercise a changed release point *after* a painted preview. macOS boards
// may deliver pointer events as pen, touch or as mouse input.
import assert from "node:assert/strict";
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { blank, item } from "../src/model.ts";

const home = await realpath(await mkdtemp(join(tmpdir(), "folio-release-")));
const profile = join(home, "Profil"),
  root = join(home, "Material");
const errors = [],
  failures = [];
let session;
try {
  await mkdir(profile);
  await mkdir(root);
  await writeFile(join(profile, "material.json"), JSON.stringify({ root }));
  const document = blank("Bewegung");
  document.slides[0].items = [
    item("shape", {
      id: "a",
      shape: "round",
      x: 185,
      y: 160,
      w: 235,
      h: 130,
      html: "A",
      fill: "#f1da99",
    }),
    item("shape", {
      id: "b",
      x: 600,
      y: 160,
      w: 240,
      h: 110,
      rotation: 13,
      group: "g",
      fill: "#b7dcc8",
    }),
    item("text", {
      id: "c",
      x: 680,
      y: 310,
      w: 165,
      h: 100,
      html: "C",
      group: "g",
    }),
    item("shape", { id: "d", x: 280, y: 435, w: 160, h: 95, fill: "#facfab" }),
  ];
  await writeFile(join(root, "Bewegung.folio"), JSON.stringify(document));
  session = await _electron.launch({
    executablePath: join(process.env.FOLIO_APP, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + profile],
    env: {
      ...process.env,
      HOME: home,
      CFFIXED_USER_HOME: home,
      FOLIO_TEST_DOCUMENTS: root,
    },
  });
  const p = await session.firstWindow();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  const card = (id) => p.locator('.paper [data-item="' + id + '"]');
  await card("a").waitFor();
  assert.equal(
    await session.evaluate(({ app }) => app.getPath("userData")),
    profile,
  );
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 3,
  });
  const wait = (ms = 75) => p.waitForTimeout(ms);
  const measure = () =>
    p
      .locator(".paper [data-item]")
      .evaluateAll((els) =>
        els.map((el) =>
          [el.style.left, el.style.top, el.style.width, el.style.height].map(
            parseFloat,
          ),
        ),
      );
  const saved = () =>
    p.evaluate(async () => {
      if (!(await window.folioFlushForClose()))
        throw Error("Speicherung fehlgeschlagen");
      const w = (await window.folioDesktop.open()).workspace;
      const d = w.live?.doc ?? w.entries[0].doc;
      return d.slides[0].items.map((o) => [o.x, o.y, o.w, o.h]);
    });
  const same = (a, b) =>
    a.length === b.length &&
    a.every((r, i) => r.every((v, k) => Math.abs(v - b[i][k]) < 0.02));
  async function gesture(mode, selection, grip, type, fault) {
    const id = selection === "Gruppe" ? "b" : "a";
    await p
      .locator(".paper .slide-surface")
      .click({ position: { x: 50, y: 55 } });
    await card(id).click();
    if (selection === "Mehrfach")
      await card("d").click({ modifiers: ["Shift"] });
    await wait();
    const before = await measure();
    const handle = grip
      ? p.locator('.paper [data-grip="' + grip + '"]')
      : card(id);
    const r = await handle.boundingBox();
    const x = Math.round(r.x + r.width / 2),
      y = Math.round(r.y + r.height / 2);
    const dx = ["n", "s"].includes(grip) ? 0 : grip?.includes("w") ? -52 : 52,
      dy = ["e", "w"].includes(grip) ? 0 : grip?.includes("n") ? -37 : 37;
    const input = async (action, u, device = type) => {
      const point = { x: x + Math.round(dx * u), y: y + Math.round(dy * u) };
      if (device === "touch")
        return cdp.send("Input.dispatchTouchEvent", {
          type: { down: "touchStart", move: "touchMove", up: "touchEnd" }[
            action
          ],
          touchPoints: action === "up" ? [] : [{ ...point, id: 4 }],
        });
      return cdp.send("Input.dispatchMouseEvent", {
        type: { down: "mousePressed", move: "mouseMoved", up: "mouseReleased" }[
          action
        ],
        pointerType: device,
        ...point,
        button: "left",
        buttons: action === "up" ? 0 : 1,
        clickCount: 1,
      });
    };
    await handle.evaluate((el) =>
      el.addEventListener(
        "pointerdown",
        (e) => {
          el.dataset.lastPointer = String(e.pointerId);
        },
        { once: true },
      ),
    );
    await input("down", 0);
    for (const u of [0.35, 0.8, 1.3, 1]) await input("move", u);
    await wait(120);
    const preview = await measure();
    // Check intermediate paints as well as the final saved document.
    await p.evaluate(() => {
      window.releaseTrace = [];
      const sample = () => {
        window.releaseTrace.push(
          Array.from(document.querySelectorAll(".paper [data-item]"), (el) =>
            [el.style.left, el.style.top, el.style.width, el.style.height].map(
              parseFloat,
            ),
          ),
        );
        window.releaseFrame = requestAnimationFrame(sample);
      };
      window.releaseFrame = requestAnimationFrame(sample);
    });
    const changed = preview
      .map((v, i) => (!same([v], [before[i]]) ? i : -1))
      .filter((i) => i >= 0);
    assert.deepEqual(
      changed,
      selection === "Gruppe" ? [1, 2] : selection === "Mehrfach" ? [0, 3] : [0],
      mode + " " + selection + " " + grip + " " + type,
    );
    if (type === "touch" && fault === "Start") {
      // CDP touchEnd cannot set coordinates. Inject only the anomalous up.
      await handle.evaluate(
        (el, { x, y }) =>
          el.dispatchEvent(
            new PointerEvent("pointerup", {
              pointerType: "touch",
              pointerId: Number(el.dataset.lastPointer),
              clientX: x,
              clientY: y,
              bubbles: true,
              isPrimary: true,
            }),
          ),
        { x, y },
      );
    }
    if (fault === "Abgefangen")
      await handle.evaluate((el) =>
        el.addEventListener("pointerup", (e) => e.stopPropagation(), {
          once: true,
        }),
      );
    const hover = fault.startsWith("Hover");
    if (hover) {
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        pointerType: "mouse",
        button: "none",
        buttons: 0,
        x: x + dx + 1,
        y: y + dy,
      });
    }
    if (fault.endsWith("Abbruch") || fault.endsWith("Ohne Loslassen")) {
      await handle.evaluate(
        (holder, { hover, cancel }) => {
          const pointerId = Number(holder.dataset.lastPointer);
          const signal = (type, id = pointerId) =>
            holder.dispatchEvent(
              new PointerEvent(type, {
                pointerType: "mouse",
                pointerId: id,
                buttons: 0,
                bubbles: true,
              }),
            );
          if (!hover) signal("lostpointercapture");
          signal("pointerup", pointerId + 10);
          if (cancel) signal("pointercancel");
        },
        { hover, cancel: fault.endsWith("Abbruch") },
      );
      if (hover && fault.endsWith("Ohne Loslassen")) await wait(350);
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(true)),
            ),
          ),
      );
      await p.evaluate(() => cancelAnimationFrame(window.releaseFrame));
      assert.equal(await p.locator("[data-geometry-gesture]").count(), 0);
      await input("up", 1);
      await wait();
      assert.ok(same(await measure(), before));
      assert.ok(same(await saved(), before));
      console.log(mode, fault, "PASS");
      return;
    }
    if (fault === "Außerhalb") {
      await handle.evaluate((holder) => {
        holder.releasePointerCapture(Number(holder.dataset.lastPointer));
        // Even when the presentation fills the entire screen, the release
        // must hit a different DOM subtree.
        const outside = document.createElement("div");
        outside.style.cssText =
          "position:fixed;inset:0 auto auto 0;width:6px;height:6px;z-index:2147483647";
        document.body.append(outside);
        window.addEventListener(
          "pointerup",
          (e) => {
            window.releasedOutside = e.target === outside;
            outside.remove();
          },
          { once: true, capture: true },
        );
      });
      await cdp.send("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        pointerType: type,
        button: "left",
        buttons: 0,
        x: 2,
        y: 2,
        clickCount: 1,
      });
      assert.equal(await p.evaluate(() => window.releasedOutside), true);
    } else await input("up", fault === "Start" ? 0 : 1);
    await wait();
    const after = await measure();
    if (fault === "Absichtlicher Rückweg") {
      await p.evaluate(() => cancelAnimationFrame(window.releaseFrame));
      await input("down", 1, "mouse");
      for (const u of [0.8, 0.45, 0.2, 0]) await input("move", u, "mouse");
      await input("up", 0, "mouse");
      await wait();
      const back = await saved();
      assert.ok(same(after, preview));
      assert.ok(before[0].every((v, k) => Math.abs(back[0][k] - v) < 6));
      await p.keyboard.press("Meta+z");
      await wait();
      assert.ok(
        same(await measure(), preview),
        "Zweiter Zug einzeln rückgängig",
      );
      await p.keyboard.press("Meta+z");
      await wait();
      assert.ok(same(await measure(), before));
      console.log(mode, fault, "PASS");
      return;
    }
    if (fault === "Nachlauf" || fault === "Rücksignal") {
      // Some boards send an additional mouse sequence from the release
      // point straight back to the original contact, with the button held.
      await wait(110);
      await input("down", 1, "mouse");
      if (fault === "Rücksignal") await input("move", 0, "mouse");
      await input("up", 0, "mouse");
    }
    await wait(400);
    const later = await measure();
    const persisted = await saved();
    const frames = await p.evaluate(() => {
      cancelAnimationFrame(window.releaseFrame);
      return window.releaseTrace;
    });
    const label = [mode, selection, grip || "Zug", type, fault].join(" ");
    console.log(
      label,
      frames.length,
      "Frames",
      JSON.stringify({ preview, after, later, persisted }),
    );
    assert.ok(frames.length > 1);
    if (
      ![...frames, after, later, persisted].every((snapshot) =>
        same(snapshot, preview),
      )
    )
      failures.push(label);
    if (!same(before, later)) {
      await p.keyboard.press("Meta+z");
      await wait();
      assert.ok(same(await measure(), before), "Undo " + label);
      await p.keyboard.press("Meta+Shift+z");
      await wait();
      assert.ok(same(await measure(), later), "Redo " + label);
      await p.keyboard.press("Meta+z");
      await wait();
    }
  }
  for (const mode of ["Editor", "Live"]) {
    if (mode === "Live") {
      await p
        .getByRole("button", { name: "Live präsentieren", exact: true })
        .click();
      await p.locator(".live-navigation").waitFor();
    }
    await wait(650);
    await gesture(mode, "Einzeln", null, "touch", "Nachlauf");
    await gesture(mode, "Gruppe", "e", "touch", "Nachlauf");
    await gesture(mode, "Gruppe", "ne", "pen", "Abgefangen");
    await gesture(mode, "Einzeln", "se", "pen", "Start");
    await gesture(mode, "Einzeln", "w", "touch", "Start");
    await gesture(mode, "Gruppe", "n", "pen", "Start");
    await gesture(mode, "Mehrfach", "sw", "touch", "Start");
    await gesture(mode, "Gruppe", null, "pen", "Start");
    await gesture(mode, "Gruppe", "s", "touch", "Start");
    await gesture(mode, "Mehrfach", "nw", "mouse", "Start");
    await gesture(mode, "Mehrfach", null, "touch", "Start");
    await gesture(mode, "Einzeln", null, "touch", "Rücksignal");
    await gesture(mode, "Einzeln", "se", "pen", "Rücksignal");
    await gesture(mode, "Gruppe", "e", "touch", "Rücksignal");
    await gesture(mode, "Mehrfach", null, "pen", "Rücksignal");
    await gesture(mode, "Einzeln", "w", "mouse", "Rücksignal");
    await gesture(mode, "Einzeln", null, "touch", "Absichtlicher Rückweg");
    await gesture(mode, "Gruppe", "se", "mouse", "Außerhalb");
    await gesture(mode, "Mehrfach", null, "mouse", "Außerhalb");
    await gesture(mode, "Einzeln", "se", "mouse", "Abbruch");
    await gesture(mode, "Einzeln", null, "mouse", "Ohne Loslassen");
    await gesture(mode, "Gruppe", "se", "mouse", "Hover vor Loslassen");
    await gesture(mode, "Mehrfach", null, "mouse", "Hover vor Loslassen");
    await gesture(mode, "Einzeln", "se", "mouse", "Hover Abbruch");
    await gesture(mode, "Einzeln", null, "mouse", "Hover Ohne Loslassen");
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
  console.log("PASS Editor und Live, Vorschau, Speicherung, Undo und Redo");
} finally {
  await session?.close();
  await rm(home, { recursive: true, force: true });
}
