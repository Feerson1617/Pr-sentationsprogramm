import assert from "node:assert/strict";
export async function inspectViews({
  app,
  p,
  shot,
  live,
  action,
  btn,
  dlg,
  exit,
}) {
  const toolbar = p.getByRole("toolbar", { name: "Element einfügen" });
  const layouts = [
    [1440, 900, "light"],
    [1024, 680, "dark"],
  ];
  let titles;
  for (const [w, h, mode] of layouts) {
    await app.evaluate(
      ({ BrowserWindow, nativeTheme }, [w, h, mode]) => {
        nativeTheme.themeSource = mode;
        BrowserWindow.getAllWindows()[0].setContentSize(w, h);
      },
      [w, h, mode],
    );
    await p.emulateMedia({ colorScheme: mode });
    await p.waitForFunction(
      (mode) =>
        matchMedia("(prefers-color-scheme: dark)").matches ===
        (mode === "dark"),
      mode,
    );
    if (!(await toolbar.isVisible()))
      await p.getByTitle("Seitenleiste einblenden").click();
    const direct = toolbar.locator(".live-primary-tools button.tool");
    assert.equal(await direct.count(), 6);
    titles = await direct.evaluateAll((es) => es.map((e) => e.title));
    assert.ok(titles.every(Boolean));
    const sizes = await direct.evaluateAll((es) =>
      es.map((e) => [
        e.getBoundingClientRect().width,
        e.getBoundingClientRect().height,
      ]),
    );
    assert.ok(
      sizes.every(([w, h]) => w >= 24 && h >= 24),
      "Direkte Werkzeuge erreichbar",
    );
    for (const selector of [".time-split .tool", '[title="Anwendung einfügen"]']) {
      const label = toolbar.locator(selector + " span");
      const fits = await label.evaluate((span) => {
        const range = document.createRange();
        range.selectNodeContents(span);
        const text = range.getBoundingClientRect();
        const button = span.closest("button").getBoundingClientRect();
        return range.getClientRects().length === 1 && text.left >= button.left && text.right <= button.right;
      });
      assert.ok(fits, `${await label.textContent()} bei ${w} px vollständig in einer Zeile`);
    }
    await shot("Editor-" + mode + "-" + w);
    const group = toolbar.locator('[data-insert-group="materials"]');
    await group.locator(":scope > summary").click();
    await p.getByTitle("Datei einfügen", { exact: true }).hover();
    assert.equal(
      await p
        .getByTitle("Datei einfügen", { exact: true })
        .evaluate((e) => e.matches(":hover")),
      true,
    );
    await group.locator(":scope > summary").click();
    await p.getByTitle("Form hinzufügen", { exact: true }).click();
    await p.getByRole("menu", { name: "Form auswählen" }).waitFor();
    await p.keyboard.press("Escape");
    assert.equal(
      await p.getByRole("menu", { name: "Form auswählen" }).count(),
      0,
    );
  }
  await live();
  await action("Werkzeuge einblenden");
  assert.deepEqual(
    await toolbar
      .locator(".live-primary-tools button.tool")
      .evaluateAll((es) => es.map((e) => e.title)),
    titles,
  );
  assert.equal(await p.locator(".inspector").count(), 0);
  await toolbar.locator('[data-insert-group="materials"] > summary').click();
  await shot("Live-dunkel-Werkzeuge");
  const opened = app.waitForEvent("window");
  await action("Referentenansicht öffnen");
  await opened;
  const displays = await app.evaluate(({ BrowserWindow, screen }) => {
    const teaching = BrowserWindow.getAllWindows().find(
      (w) =>
        w.webContents.getURL().startsWith("folio://studio") &&
        !w.webContents.getURL().includes("referent") &&
        !w.getParentWindow(),
    );
    const all = BrowserWindow.getAllWindows(),
      other = all.find((w) => w !== teaching);
    if (!teaching || !other) throw Error("Zweites Fenster fehlt");
    const first = screen.getDisplayMatching(teaching.getBounds()),
      target = screen.getAllDisplays().find((d) => d.id !== first.id);
    if (!target) return 1;
    const { x, y, width, height } = target.workArea;
    other.setBounds({
      x: x + 10,
      y: y + 10,
      width: Math.min(800, width - 20),
      height: Math.min(550, height - 20),
    });
    return screen.getDisplayMatching(other.getBounds()).id !== first.id ? 2 : 0;
  });
  assert.ok(displays >= 1);
  console.log(
    "Physische Displays mit getrennten Präsentationsfenstern:",
    displays,
  );
  await action("Nächste Folie");
  await exit();
}
export async function inspectDerived({
  p,
  live,
  action,
  itemMenu,
  obj,
  btn,
  dlg,
  shot,
  exit,
}) {
  await live();
  await btn("Messwert hinzufügen", await itemMenu("statdiagramm")).click();
  const dialog = dlg("Messwert hinzufügen");
  assert.match(
    await dialog.getByRole("alert").innerText(),
    /Auswertung.*Rohdatentabelle/,
  );
  assert.equal(await dialog.getByRole("spinbutton").count(), 0);
  assert.ok(await btn("Übernehmen", dialog).isDisabled());
  await shot("Statistik-Schreibschutz");
  await btn("Fertig", dialog).click();
  await btn("Messwerte auswerten", await itemMenu("rohdaten")).click();
  const stat = dlg("Messwerte auswerten");
  await stat.locator("summary").click();
  assert.match(await stat.innerText(), /positiv/);
  assert.match(await stat.innerText(), /n\. b\./);
  await shot("Statistik-Bezugswerte");
  await btn("Schließen", stat).click();
  await btn(
    "Auswertung entkoppeln (Momentaufnahme)",
    await itemMenu("auswertung"),
  ).click();
  await btn("Momentaufnahme erstellen",dlg("Auswertung entkoppeln?")).click();
  await btn("Messwert hinzufügen", await itemMenu("statdiagramm")).click();
  assert.ok((await dialog.getByRole("spinbutton").count()) > 0);
  await btn("Fertig", dialog).click();
  await action("Rückgängig");
  await exit();
}
