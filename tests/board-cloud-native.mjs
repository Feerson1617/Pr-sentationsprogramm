import { _electron } from "playwright-core";
import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  realpath,
  readFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { makeTable } from "../src/table.ts";
import { blank, item } from "../src/model.ts";

const home = await realpath(await mkdtemp(join(tmpdir(), "folio-board-")));
const profile = join(home, "Profil"),
  root = join(home, "Material");
const cloud = join(home, "Library", "Mobile Documents", "com~apple~CloudDocs");
const errors = [];
let session;
try {
  await Promise.all(
    [profile, root, cloud].map((dir) => mkdir(dir, { recursive: true })),
  );
  const config = join(profile, "material.json");
  await writeFile(config, JSON.stringify({ root }));
  const doc = blank("Versuch");
  doc.slides[0].items = [
    item("shape", {
      id: "karte",
      x: 145,
      y: 520,
      w: 285,
      h: 120,
      fill: "#dceada",
      html: "Versuch",
    }),
    item("table", {
      id: "messung", x: 60, y: 80, w: 420, h: 150,
      table: makeTable(2, 2),
    }),
  ];
  const file = join(root, "Versuch.folio");
  await writeFile(file, JSON.stringify(doc));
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
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  const card = p.locator('.paper [data-item="karte"]');
  const keys = p.locator("[data-board-keyboard]");
  const button = (name) => p.getByRole("button", { name, exact: true });
  await card.waitFor();
  assert.deepEqual(
    await session.evaluate(({ app }, home) => {
      app.setPath("home", home);
      return [app.getPath("home"), app.getPath("userData")];
    }, home),
    [home, profile],
  );
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 3,
  });
  const wait = () => p.waitForTimeout(100);
  async function drag(mode, type) {
    const b = await card.boundingBox();
    const x = Math.round(b.x + b.width / 2),
      y = Math.round(b.y + b.height / 2);
    const touch = (type, dx) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: dx === undefined ? [] : [{ x: x + dx, y, id: 1 }],
      });
    await card.evaluate((el) =>
      el.addEventListener(
        "pointerdown",
        (e) => {
          el.dataset.lastPointer = String(e.pointerId);
        },
        { once: true },
      ),
    );
    await touch("touchStart", 0);
    for (const d of [14, 33, 66, 95]) await touch("touchMove", d);
    await wait();
    const preview = (await card.boundingBox()).x;
    assert.ok(preview - b.x > 75, "Form folgt Finger");
    if (type === "zurück") await touch("touchMove", 0);
    if (type === "kurzer Fokuswechsel")
      await p.evaluate(() => {
        if (!document.hasFocus()) throw Error("Fokus fehlt");
        window.dispatchEvent(new Event("blur"));
      });
    if (type === "Startkoordinate")
      await card.evaluate(
        (el, { x, y }) => {
          el.dispatchEvent(
            new PointerEvent("pointerup", {
              clientX: x,
              clientY: y,
              isPrimary: true,
              pointerType: "touch",
              pointerId: Number(el.dataset.lastPointer),
              bubbles: true,
            }),
          );
        },
        { x, y },
      );
    await touch(type === "Abbruch" ? "touchCancel" : "touchEnd");
    await wait();
    const end = (await card.boundingBox()).x;
    console.log(
      mode,
      type,
      "Vorschau",
      Math.round(preview - b.x),
      "Ende",
      Math.round(end - b.x),
    );
    assert.ok(
      Math.abs(
        end - (type === "zurück" || type === "Abbruch" ? b.x : preview),
      ) < (type === "zurück" ? 6 : 2),
    );
    if (type === "Startkoordinate") {
      await p.keyboard.press("Meta+z");
      await wait();
      assert.ok(Math.abs((await card.boundingBox()).x - b.x) < 2);
      await p.keyboard.press("Meta+Shift+z");
      await wait();
      assert.ok(Math.abs((await card.boundingBox()).x - end) < 2);
    }
  }
  await p.waitForTimeout(600);
  const toggle = p.getByRole("switch", {
    name: "Gesamte Folio-Bibliothek automatisch in iCloud speichern",
  });
  async function switchLibrary(enable, expected) {
    await button("Materialbibliothek").click();
    await p.locator(".storage-options summary").click();
    assert.equal(await toggle.getAttribute("aria-checked"), String(!enable));
    try {
      await Promise.all([p.waitForEvent("load"), toggle.click()]);
    } catch (e) {
      console.log(await p.locator("dialog").allInnerTexts());
      throw e;
    }
    await card.waitFor();
    assert.equal(JSON.parse(await readFile(config, "utf8")).root, expected);
    assert.deepEqual(
      await p.evaluate(async () => {
        const state = await window.folioDesktop.open(true);
        return [state.path, state.icloud];
      }),
      [expected, enable],
    );
    console.log(
      "Bibliothekswechsel ohne Ordnerauswahl",
      enable ? "iCloud" : "lokal",
    );
    await p.waitForTimeout(500);
  }
  const original = await readFile(file);
  await switchLibrary(true, join(cloud, "Folio"));
  for (const mode of ["Editor", "Live"]) {
    if (mode === "Live") {
      assert.equal(await p.evaluate(() => window.folioFlushForClose()), true);
      const saved = await p.evaluate(
        async (id) =>
          (await window.folioDesktop.project(id)).doc.slides[0].items[0].x,
        doc.id,
      );
      assert.ok(saved > doc.slides[0].items[0].x + 120);
      assert.deepEqual(await readFile(file), original);
      await switchLibrary(false, join(home, "Folio-Materialbibliothek"));
      assert.equal(
        await p.evaluate(
          async (id) =>
            (await window.folioDesktop.project(id)).doc.slides[0].items[0].x,
          doc.id,
        ),
        saved,
      );
      await button("Live präsentieren").click();
      await p.locator(".live-navigation").waitFor();
      await p.waitForTimeout(550);
    }
    // Commit immediately after input, including changing an existing value.
    const cell = p.locator('.paper [data-item="messung"] [data-cell="1-0"]');
    const field = cell.locator("textarea");
    for (let n = 0; n < 12; n++) {
      const value = (mode === "Live" ? n + 20 : n) + ",5";
      await cell.dblclick();
      await field.fill(value);
      await p.keyboard.press(n % 2 ? "Enter" : "Tab");
      assert.equal(await cell.textContent(), value);
    }
    await cell.dblclick();
    await field.fill("verwerfen");
    await p.keyboard.press("Escape");
    const expected = mode === "Live" ? "31,5" : "11,5";
    assert.equal(await cell.textContent(), expected);
    assert.equal(await p.evaluate(() => window.folioFlushForClose()), true);
    const stored = await p.evaluate(async ({ id, live }) => {
      const doc = live
        ? (await window.folioDesktop.open()).workspace.live.doc
        : (await window.folioDesktop.project(id)).doc;
      return doc.slides[0].items.find(o => o.id === "messung").table.cells[1][0].text;
    }, { id: doc.id, live: mode === "Live" });
    assert.equal(stored, expected);
    console.log("PASS", mode, "Zellwerte mit Enter, Tab, Abbruch und Speicherung");
    await drag(mode, "Abbruch");
    await drag(mode, "zurück");
    await drag(mode, "Startkoordinate");
    await drag(mode, "kurzer Fokuswechsel");
    await card.dblclick();
    if (mode === "Editor") await button("Tastatur einblenden").click();
    for (let i = 0; i < 2; i++) {
      await button("Tastatur ausblenden").waitFor();
      await wait();
      const bottom = await keys.evaluate(
        (el) => innerHeight - el.getBoundingClientRect().bottom,
      );
      console.log(mode, "Tastatur Abstand unten", bottom);
      assert.ok(bottom >= 0 && bottom <= 8);
      if (await p.evaluate(() => innerWidth >= 1280)) {
        const box = await card.boundingBox(),
          keyboard = await keys.boundingBox();
        const mid = box.x + box.width / 2;
        assert.ok(
          mid < keyboard.x ||
            mid > keyboard.x + keyboard.width ||
            box.y + box.height < keyboard.y,
          "Formmitte bleibt beim Tippen sichtbar",
        );
      }
      if (!i) {
        const grip = await keys
          .getByTitle("Tastatur verschieben")
          .boundingBox();
        const x = grip.x + grip.width / 2,
          y = grip.y + grip.height / 2;
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(x, y - 90, { steps: 5 });
        await p.mouse.up();
        assert.ok(
          await keys.evaluate(
            (el) => innerHeight - el.getBoundingClientRect().bottom > 70,
          ),
        );
      }
      await button("Tastatur ausblenden").click();
      if (!i) await button("Tastatur einblenden").click();
    }
    await p.keyboard.press("Escape");
    await wait();
  }
  assert.deepEqual(errors, []);
} finally {
  await session?.close();
  await rm(home, { recursive: true, force: true });
}
