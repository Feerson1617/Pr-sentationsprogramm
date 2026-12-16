import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  appendFile,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { blank, item } from "../src/model.ts";
import { emptyChart } from "../src/chart.ts";
import assert from "node:assert/strict";
const [bundle, phase = "nachher"] = process.argv.slice(2),
  tmp = await mkdtemp(join(tmpdir(), "folio-start-")),
  root = join(tmp, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE_ROOT ?? "evidence/runde092", phase),
  run = Date.now(),
  log = join(out, "Livephasen-" + run + ".jsonl");
await mkdir(root);
await mkdir(out, { recursive: true });
await writeFile(join(tmp, "material.json"), JSON.stringify({ root }));
const base = blank("Startversuch"),
  warn = blank("Warnversuch"),
  mess = blank("Messversuch"),
  pdf = JSON.parse(
    await readFile(process.env.FOLIO_LOAD_PDF ?? "evidence/runde08/material/material-1.folio", "utf8"),
  );
pdf.name = "PDF-Versuch";
const c = emptyChart("line");
c.data = [
  ["Zeit (s)", "Wert (g)"],
  ["0", "1"],
  ["10", "5"],
];
mess.slides[0].items = [item("chart", { chart: c })];
warn.slides[0].items = [
  item("text", {
    w: 90,
    h: 28,
    size: 48,
    html: "Langer lesbarer Arbeitsauftrag für die Klasse",
  }),
];
for (let i = 0; i < 320; i++)
  await writeFile(
    join(root, "Kurs" + i + ".folio"),
    JSON.stringify({ ...base, id: "kurs-" + i, name: "Kurs " + i }),
  );
for (const d of [base, warn, mess, pdf])
  await writeFile(join(root, d.name + ".folio"), JSON.stringify(d));
let app;
try {
  app = await _electron.launch({
    executablePath: resolve(bundle, "Contents/MacOS/Folio"),
    args: ["--user-data-dir=" + tmp],
    env: { ...process.env, FOLIO_TEST_DOCUMENTS: root },
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(12000);
  await p.locator(".paper").waitFor({timeout:60000});
  await p.evaluate(() => {
    window.measurements = [];
    const mark = (s, extra = {}) =>
      window.measurements.push({ s, ms: performance.now(), ...extra });
    window.addEventListener("folio:live-phase", (e) => mark(e.detail));
    for (const [obj, k] of [
      [Element.prototype, "requestFullscreen"],
      [Document.prototype, "exitFullscreen"],
    ]) {
      const original = obj[k];
      obj[k] = function (...args) {
        mark(k);
        return original.apply(this, args).then(
          (v) => {
            mark(k + " fertig");
            return v;
          },
          (e) => {
            mark(k + " fehlgeschlagen");
            throw e;
          },
        );
      };
    }
    const fd = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(document.fonts),
      "ready",
    );
    if (fd?.get)
      Object.defineProperty(document.fonts, "ready", {
        configurable: true,
        get() {
          mark("Schriften angefordert");
          return fd.get.call(this).then((v) => {
            mark("Schriften geladen");
            return v;
          });
        },
      });
    let old = "";
    const check = () => {
      const dialogs = [...document.querySelectorAll("dialog[open]")].map(
        (e) => {
          const b = e.getBoundingClientRect();
          return [
            e.getAttribute("aria-label") || e.querySelector("h2")?.textContent,
            e.contains(
              document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
            ),
          ];
        },
      );
      const v = JSON.stringify([
        !!document.fullscreenElement,
        document.querySelector(".studio")?.dataset.mode,
        dialogs,
      ]);
      if (v !== old) {
        mark("Fensterzustand", { v });
        old = v;
      }
    };
    new MutationObserver(check).observe(document.body, {
      subtree: true,
      attributes: true,
      childList: true,
    });
    document.addEventListener("fullscreenchange", check);
  });
  let failures = 0;
  for (const d of [base, pdf, warn, mess]) {
    await p
      .getByRole("button", { name: "Materialbibliothek", exact: true })
      .click();
    await p
      .locator(".library input[type=search],input[placeholder*='uchen']")
      .first()
      .fill(d.name);
    await p
      .locator(".library-list article .lib-name button")
      .filter({ hasText: d.name })
      .first()
      .click();
    await p.locator(".crumb-doc").filter({ hasText: d.name }).waitFor();
    for (let i = 0; i < 3; i++) {
      await p.evaluate(() => {
        window.measurements = [
          { s: "Startanforderung", ms: performance.now() },
        ];
      });
      let error = null;
      try {
        await p
          .getByRole("button", { name: "Live präsentieren", exact: true })
          .click();
        const live = p.locator(".studio.live"),
          yes = p.getByRole("button", {
            name: "Trotzdem präsentieren",
            exact: true,
          });
        await live.or(yes).first().waitFor();
        if (await yes.isVisible()) await yes.click();
        await live.waitFor();
        if (phase !== "vorher")
          assert.ok(
            await app.evaluate(({ BrowserWindow }) =>
              BrowserWindow.getAllWindows()[0].isSimpleFullScreen(),
            ),
            "Mac-Fenster tatsächlich im Vollbild",
          );
        await p.getByTitle("Live-Präsentation beenden").click();
        await p.locator(".studio.editor").waitFor();
        assert.equal(await p.getByRole("button",{name:"Änderungen verwerfen",exact:true}).count(),0);
        await p.locator(".studio.editor").waitFor();
        if (phase !== "vorher")
          assert.equal(
            await app.evaluate(({ BrowserWindow }) =>
              BrowserWindow.getAllWindows()[0].isSimpleFullScreen(),
            ),
            false,
            "Mac-Fenster tatsächlich zurück",
          );
        assert.ok(
          await p.evaluate(async () => {
            window.measurements.push({
              s: "Speichern angefordert",
              ms: performance.now(),
            });
            const ok = await window.folioFlushForClose();
            window.measurements.push({
              s: "Speichern abgeschlossen",
              ms: performance.now(),
            });
            return ok;
          }),
        );
      } catch (e) {
        error = String(e);
        failures++;
        await p.screenshot({
          path: join(out, "Startfehler-" + run + "-" + d.id + "-" + i + ".png"),
        });
      }
      const row = {
        type: d.name,
        attempt: i + 1,
        error,
        events: await p.evaluate(() => window.measurements),
      };
      await appendFile(log, JSON.stringify(row) + "\n");
      console.log(d.name, i + 1, error ?? "OK", row.events.at(-1)?.s);
      if (error) throw Error(error);
    }
  }
  assert.equal(failures, 0);
  console.log(
    "324 Projekte, vier Präsentationstypen, je drei Start-Ende-Speicher-Zyklen.",
  );
} finally {
  await app?.close();
  await rm(tmp, { recursive: true, force: true });
}
