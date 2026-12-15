// Accelerated wall clock only. The native process, playback, input, rendering and saves run normally.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { createCanvas } from "@napi-rs/canvas";
import { item, slide } from "../src/model.ts";
import { syncLines } from "../src/connectors.ts";
import {
  emptyAssessment,
  emptyValueSquare,
  changeValueSquare,
} from "../src/value-square.ts";
import { framePress } from "./frame-input.mjs";

export async function fixture(doc, raw, graph) {
  const page = (name, ...items) => ({ ...slide(name), items });
  const pdf = await PDFDocument.create();
  pdf
    .addPage([600, 360])
    .drawText("Wachstum und Licht", { x: 45, y: 200, size: 32 });
  const sheet = createCanvas(600, 360),
    ctx = sheet.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 600, 360);
  ctx.fillStyle = "#233d34";
  ctx.font = "32px Arial";
  ctx.fillText("Wachstum und Licht", 45, 160);
  doc.media = {
    pdf:
      "data:application/pdf;base64," +
      Buffer.from(await pdf.save()).toString("base64"),
    sheet: sheet.toDataURL(),
  };
  const timers = [0, 1].map((i) =>
    item("timer", {
      id: "zeit" + i,
      global: true,
      x: 780 + i * 240,
      y: 455,
      w: 205,
      h: 190,
      seconds: 7200 + i * 600,
    }),
  );
  doc.slides = [
    page(
      "Hypothese",
      item("text", {
        id: "notiz",
        html: "Vermutung",
        x: 85,
        y: 70,
        w: 700,
        h: 130,
      }),
      ...timers,
    ),
    page("Messung", raw, graph),
    page(
      "Belege",
      item("image", {
        id: "blatt",
        asset: "sheet",
        pdfAsset: "pdf",
        pdfPage: 1,
        x: 80,
        y: 35,
        w: 520,
        h: 312,
      }),
      ...["Licht", "Wachstum"].map((id, i) =>
        item("shape", {
          id,
          relationNode: true,
          x: 30 + 360 * i,
          y: 390,
          w: 215,
          h: 95,
          html: id,
        }),
      ),
      item("shape", {
        id: "Bezug",
        shape: "arrow",
        strokeWidth: 6,
        connection: {
          head: "end",
          route: "straight",
          ends: [
            { target: "Licht", anchor: { x: 1, y: 0.5 }, x: 0, y: 0.5 },
            { target: "Wachstum", anchor: { x: 0, y: 0.5 }, x: 1, y: 0.5 },
          ],
        },
      }),
    ),
    page(
      "Bewertung",
      item("valueSquare", {
        id: "achse",
        x: 35,
        y: 40,
        w: 550,
        h: 505,
        valueSquare: changeValueSquare(emptyAssessment(), {
          type: "add",
          x: 0.7,
          y: 0.65,
          z: 0.9,
        }),
      }),
      item("valueSquare", {
        id: "werte",
        x: 650,
        y: 20,
        w: 440,
        h: 405,
        valueSquare: changeValueSquare(emptyValueSquare(), {
          type: "add",
          x: 0.8,
          y: -0.45,
        }),
      }),
    ),
    page(
      "Beobachtung",
      item("camera", { id: "kamera", x: 45, y: 45, w: 640, h: 475 }),
    ),
    page("Zeitvergleich"),
  ];
  syncLines(doc);
}
export async function simulate({
  p,
  app,
  btn,
  title,
  action,
  obj,
  dlg,
  typed,
  live,
  exit,
  lesson,
  evidence,
  shot,
}) {
  const started = Date.now(),
    samples = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1 });
  });
  const session = await p.context().newCDPSession(p);
  await session.send("Performance.enable");
  await p.evaluate(() => {
    const now = Date.now.bind(Date);
    window.shiftMs = 0;
    Date.now = () => now() + window.shiftMs;
    window.changes = 0;
    new MutationObserver(
      (records) => (window.changes += records.length),
    ).observe(document.body, {
      attributes: true,
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await live();
  for (const i of [0, 1]) await btn("Starten", obj("zeit" + i)).click();
  const keys = p.locator("[data-board-keyboard]"),
    cam = obj("kamera");
  let position = 0,
    stops = 0;
  for (let minute = 1; minute <= 90; minute++) {
    const to = 5 - Math.abs(5 - ((minute - 1) % 10));
    await p.evaluate((m) => (window.shiftMs = m * 60000), minute);
    const a = performance.now();
    if (to !== position)
      await action(to > position ? "Nächste Folie" : "Vorherige Folie");
    position = to;
    const id = ["notiz", "verlauf", "blatt", "achse", "kamera", "zeit0"][
      position
    ];
    await obj(id).waitFor();
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(true)),
          ),
        ),
    );
    const navMs = performance.now() - a;
    if (position === 0) {
      await obj(id).dblclick();
      await p.keyboard.press("Meta+ArrowDown");
      if (await btn("Tastatur einblenden", keys).isVisible())
        await btn("Tastatur einblenden", keys).click();
      await btn("a", keys).click();
      await btn("Tastatur ausblenden", keys).click();
      await p.keyboard.type(" " + minute);
      await p.keyboard.press("Escape");
    } else if (position === 1 && minute % 10 === 2) {
      await obj(id).click({ position: { x: 20, y: 14 } });
      await p.locator('[data-quick-for="verlauf"]').click();
      await btn("Messwert hinzufügen").click();
      const d = dlg("Messwert hinzufügen");
      await typed(d, 0, String(30 + minute));
      await typed(d, 1, String(3 + minute));
      await btn("Übernehmen", d).click();
      await btn("Fertig", d).click();
      assert.ok(
        (await obj("rohdaten").innerText()).includes(String(30 + minute)),
      );
    } else if (position === 2) {
      await obj("Bezug").waitFor();
      await obj("Licht").click();
    } else if (position === 3) {
      await obj("werte").waitFor();
      await obj("achse").locator("[data-result]").waitFor();
      await obj("achse").locator('[data-value-plus="1"]').click();
      const v = p.locator(".value-options");
      await v.getByLabel("Schraffierung").click();
      await p.keyboard.press("Escape");
    } else if (position === 4 && minute % 10 === 5) {
      await title("Livebild starten", cam).click();
      await p.waitForFunction(
        () =>
          document.querySelector(".paper video")?.srcObject?.active &&
          document.querySelector(".paper video").videoWidth > 0,
      );
      const track = await cam
        .locator("video")
        .evaluateHandle((v) => v.srcObject.getVideoTracks()[0]);
      await title("Bild einfrieren", cam).click();
      await title("Standbild drehen", cam).waitFor();
      assert.equal(await track.evaluate((t) => t.readyState), "ended");
      await track.dispose();
      stops++;
    } else if (position === 5) {
      if (minute === 6) {
        await action("Werkzeuge einblenden");
        await title(
          "Weitere Zeitwerkzeuge",
          p.locator(".live-insert-panel"),
        ).click();
        await btn("Stoppuhr").click();
        await btn("Einfügen", dlg("Stoppuhr")).click();
      }
      const frame = p.frameLocator('iframe[title="Stoppuhr"]');
      await framePress(p, btn(minute === 6 ? "Start" : "Weiter", frame));
      await btn("Pause", frame).waitFor();
      await p.waitForTimeout(160);
      await framePress(p, btn("Pause", frame));
      if (minute === 46) await shot("Simulation-Mitte");
    }
    // Include a real timer tick in each accelerated minute.
    await p.waitForTimeout(1000);
    const b = performance.now();
    const state = await p.evaluate(async () => {
      if (!(await window.folioFlushForClose())) throw Error("Speicherung");
      const { live } = (await window.folioDesktop.open()).workspace;
      return {
        changes: window.changes,
        timers: ["zeit0", "zeit1"].map(
          (id) => live.clocks[id].end - Date.now(),
        ),
        videos: [...document.querySelectorAll("video")].filter(
          (v) => v.srcObject?.active,
        ).length,
      };
    });
    const saveMs = performance.now() - b;
    assert.ok(state.timers.every((n) => n > 0));
    assert.equal(state.videos, 0);
    const mac = await app.evaluate(({ app }) =>
      app
        .getAppMetrics()
        .map((m) => [m.cpu.percentCPUUsage, m.memory.workingSetSize]),
    );
    const perf = Object.fromEntries(
      (await session.send("Performance.getMetrics")).metrics.map((m) => [
        m.name,
        m.value,
      ]),
    );
    samples.push({
      minute,
      position,
      navMs,
      saveMs,
      ...state,
      cpu: mac.reduce((n, m) => n + m[0], 0),
      rssMiB: mac.reduce((n, m) => n + m[1], 0) / 1024,
      heapMiB: perf.JSHeapUsedSize / 1048576,
      layouts: perf.LayoutCount,
      nodes: perf.Nodes,
      realMs: Date.now() - started,
    });
    console.log(
      "Minute",
      minute,
      "Folie",
      position + 1,
      "Speicherung und Uhren OK",
    );
  }
  await exit("Änderungen übernehmen");
  const saved = await lesson();
  assert.match(saved.slides[0].items.find((o) => o.id === "notiz").html, /81/);
  assert.equal(
    saved.slides[1].items.find((o) => o.id === "rohdaten").table.cells.length,
    13,
  );
  assert.equal(stops, 9);
  assert.deepEqual(errors, []);
  await writeFile(
    join(evidence, "Simulation.json"),
    JSON.stringify({ accelerated: true, stops, samples }, null, 2),
  );
  console.log(
    "PASS 90 simulierte Minuten, 2 Timer, 9 Messungen und Kamerastopps, 90 Speicherprüfungen, Editor",
    Date.now() - started,
    "ms real",
  );
}
