import { _electron } from "playwright-core";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
import { blank, item, slide } from "../src/model.ts";
import { turnSelected, objectMenu } from "./direct-object.mjs";
import { nativeScreenshot } from "./native-screenshot.mjs";
const profile = await mkdtemp(join(tmpdir(), "folio-eigenschaften-")),
  material = join(profile, "Material"),
  out = resolve(process.env.FOLIO_EVIDENCE ?? "evidence/runde081/nachher");
await mkdir(material);
await mkdir(out, { recursive: true });
await writeFile(
  join(profile, "material.json"),
  JSON.stringify({ root: material }),
);
const d = blank("Licht im Unterricht"),
  sl = d.slides[0],
  ziel = slide("Rückblick");
d.slides.push(ziel);
sl.items = [
  item("shape", {
    id: "karte",
    x: 130,
    y: 125,
    w: 250,
    h: 145,
    html: "Lösung",
    cover: true,
    link: ziel.id,
  }),
  item("text", {
    id: "frage",
    x: 620,
    y: 120,
    w: 340,
    h: 130,
    html: "Vermutung",
  }),
  item("shape", {
    id: "kreis",
    x: 270,
    y: 500,
    w: 210,
    h: 130,
    shape: "ellipse",
  }),
];
const filename = join(material, "Licht im Unterricht.folio");
await writeFile(filename, JSON.stringify(d));
const app = await _electron.launch({
  executablePath: resolve(
    process.argv[2] || "release/Folio-darwin-arm64/Folio.app",
    "Contents/MacOS/Folio",
  ),
  args: ["--user-data-dir=" + profile],
  env: { ...process.env, FOLIO_TEST_DOCUMENTS: material },
});
try {
  const screen = await app.evaluate(({ screen, BrowserWindow }) => {
    const s = screen.getPrimaryDisplay();
    const w = BrowserWindow.getAllWindows()[0];
    w.setBounds({
      x: 10,
      y: s.workArea.y,
      width: Math.min(1280, s.workArea.width),
      height: Math.min(750, s.workArea.height),
    });
    return {
      work: s.workAreaSize,
      scale: s.scaleFactor,
      content: w.getContentSize(),
    };
  });
  console.log("Primärdisplay und tatsächlich benutzter Fensterinhalt", screen);
  const p = await app.firstWindow();
  p.setDefaultTimeout(7500);
  const paper = p.locator(".paper"),
    obj = (id) => paper.locator('[data-item="' + id + '"]'),
    side = p.locator(".inspector-scroll"),
    toggle = side.getByLabel("Zu Beginn verdeckt"),
    link = p.getByRole("menu").getByLabel("Zielfolie"),
    btn = (n) => p.getByRole("button", { name: n, exact: true }),
    menu = p.getByRole("menu");
  const teaching = async () => {
    await objectMenu(p);
    await menu
      .getByText("Einblendschritt und Folienlink", { exact: true })
      .click();
  };
  const eye = (id) => paper.locator("[data-concealed=" + id + "]");
  const angle = (id) =>
    obj(id).evaluate((el) => parseFloat(el.style.transform.slice(7)));
  const toolsVisible = async () => {
    const result = await side.evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      return [
        ...el.querySelectorAll(
          ".teaching-fields input,.teaching-fields select,.appearance-row input,.kind-properties input[type=color]",
        ),
      ]
        .slice(0, 7)
        .map((c) => {
          const r = c.getBoundingClientRect();
          return [
            c.getAttribute("aria-label") ||
              c.closest("label")?.textContent?.trim().slice(0, 30),
            Math.round(r.top - bounds.top),
            Math.round(bounds.bottom - r.bottom),
            el.scrollTop,
            el.scrollWidth - el.clientWidth,
          ];
        });
    });
    console.log(
      "Überbreite Inhalte",
      await side.evaluate((el) =>
        [...el.querySelectorAll("*")]
          .filter(
            (e) =>
              e.getBoundingClientRect().right >
              el.getBoundingClientRect().left + el.clientWidth + 1,
          )
          .map((e) => [e.tagName, e.className, e.getAttribute("aria-label")])
          .slice(0, 12),
      ),
    );
    console.log(
      "Sichtbare Eigenschaften (oben, unten, Scrollposition, horizontaler Überhang)",
      result,
    );
    for (const [, top, bottom, scroll, over] of result) {
      assert.ok(top >= 0 && bottom >= 0);
      assert.equal(scroll, 0);
      assert.equal(over, 0);
    }
  };
  await obj("karte").click();
  assert.ok(await toggle.isChecked());
  await teaching();
  assert.ok(await link.isEnabled());
  assert.equal(await link.inputValue(), ziel.id);
  await p.keyboard.press("Escape");
  assert.equal(await obj("karte").locator(".cover-mark").count(), 1);
  for (const label of [
    "Größe und Position",
    "Anordnen",
    "Weitere Optionen",
    "Abdeckung hinzufügen",
  ])
    assert.equal(await side.getByText(label, { exact: true }).count(), 0);
  await side.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  assert.ok(await side.evaluate((el) => el.scrollTop >= 0));
  await obj("frage").click();
  assert.equal(await side.evaluate((el) => el.scrollTop), 0);
  await obj("karte").click();
  await toolsVisible();
  await nativeScreenshot(app, join(out, "Seitenleiste-13-Zoll.png"));
  await toggle.uncheck();
  await teaching();
  assert.ok(await link.isEnabled());
  assert.equal(await link.inputValue(), ziel.id);
  await p.keyboard.press("Escape");
  await toggle.check();
  await turnSelected(p, 29, true);
  assert.equal(await angle("karte"), 30);
  await p.keyboard.press("Meta+z");
  assert.equal(await angle("karte"), 0);
  await p.keyboard.press("Meta+Shift+z");
  assert.equal(await angle("karte"), 30);
  await p.keyboard.press("Meta+z");
  await obj("karte").click();
  await turnSelected(p, 32, false);
  assert.ok(Math.abs((await angle("karte")) - 32) < 1);
  await p.keyboard.press("Meta+z");
  await obj("karte").click();
  await objectMenu(p);
  assert.equal(await menu.getByText("Links ausrichten").count(), 0);
  await p.keyboard.press("Escape");
  await obj("frage").click({ modifiers: ["Shift"] });
  await objectMenu(p);
  assert.ok(await menu.getByText("Links ausrichten").isVisible());
  assert.equal(await menu.getByText("Horizontal verteilen").count(), 0);
  await p.keyboard.press("Escape");
  await obj("kreis").click({ modifiers: ["Shift"] });
  await objectMenu(p);
  assert.ok(await menu.getByText("Horizontal verteilen").isVisible());
  await menu.getByText("Gruppieren", { exact: true }).click();
  await turnSelected(p, 15, true);
  for (const id of ["karte", "frage", "kreis"])
    assert.equal(await angle(id), 15);
  await p.keyboard.press("Meta+z");
  await obj("karte").click();
  await p.keyboard.press("Meta+Shift+g");
  await paper.click({ position: { x: 12, y: 12 } });
  await obj("frage").click();
  assert.ok(!(await toggle.isChecked()));
  await toggle.check();
  await teaching();
  await menu.getByLabel("Einblendschritt", { exact: true }).fill("1");
  await p.keyboard.press("Escape");
  await obj("kreis").click();
  const alpha = side.getByLabel("Deckkraft", { exact: true });
  assert.equal(await alpha.count(), 0);
  const cdp = await p.context().newCDPSession(p);
  const touch = async (id) => {
    const r = await eye(id).boundingBox(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
  assert.ok(await p.evaluate(() => window.folioFlushForClose()));
  const baseline = await readFile(filename);
  await btn("Live präsentieren").click();
  await p.locator(".studio.live").waitFor();
  assert.equal(await paper.locator(".cover-mark").count(), 0);
  assert.equal(await obj("karte").count(), 0);
  assert.equal(await eye("frage").count(), 0);
  await eye("karte").click();
  await obj("karte").waitFor();
  assert.equal(await obj("kreis").count(), 1);
  await p.keyboard.press("Meta+z");
  await eye("karte").waitFor();
  await p.keyboard.press("Meta+Shift+z");
  await obj("karte").waitFor();
  await p.keyboard.press("PageDown");
  await eye("frage").waitFor();
  await touch("frage");
  await obj("frage").waitFor();
  await p.keyboard.press("Meta+z");
  await eye("frage").waitFor();
  await p.getByTitle("Tafel", { exact: true }).click();
  const r = await eye("frage").boundingBox();
  await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  assert.equal(await obj("frage").count(), 0);
  await btn("Auswählen").click();
  await btn("Live-Präsentation beenden").click();
  if (await btn("Änderungen verwerfen").isVisible())
    await btn("Änderungen verwerfen").click();
  await p.locator(".studio.live").waitFor({ state: "detached" });
  assert.deepEqual(await readFile(filename), baseline);
  await btn("Live präsentieren").click();
  await eye("karte").waitFor();
  assert.equal(await paper.locator(".cover-mark").count(), 0);
  console.log(
    "PASS Migration, ein Klick/Touch, unabhängiger Einblendschritt, Linkschutz, Tafelpriorität, flüchtiges Undo/Redo, unveränderte Projektdatei und Neustart. Drehgriff einzeln und für Gruppe, Einrasten und Alt, bedingte Kontextbefehle.",
  );
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true });
}
