import assert from "node:assert/strict";

// Run against the actual unpacked native bundle in the existing isolated CI profile.
export async function liveInteractionChecks(page) {
  const paper = page.locator(".paper");
  const nav = page.locator(".live-navigation");
  const geometry = (locator) => locator.evaluate((el) => ({
    x: parseFloat(el.style.left), y: parseFloat(el.style.top),
    w: parseFloat(el.style.width), h: parseFloat(el.style.height),
  }));
  await page.getByRole("button", { name: "Live präsentieren", exact: true }).click();
  await page.locator(".studio.live").waitFor();
  await nav.getByTitle("Nächste Folie", { exact: true }).click();
  const image = paper.locator('[data-kind="image"]').first();
  await image.waitFor();
  const id = await image.getAttribute("data-item");
  assert.ok(id);
  const object = paper.locator('[data-item="' + id + '"]');
  const quick = paper.locator('[data-quick-for="' + id + '"]');
  const frame = paper.locator(".transform-frame");
  assert.equal(await page.locator(".insert-tools").count(), 0);
  await object.click();
  await frame.waitFor();
  assert.ok(await object.evaluate(el=>el.classList.contains("selected")));
  const initial = await geometry(object);
  const box = await object.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width * .45, box.y + box.height * .45);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .45 + 32, box.y + box.height * .45 + 13, {steps: 8});
  await page.mouse.up();
  const moved = await geometry(object);
  assert.ok(moved.x > initial.x + 5, "Direct drag without opening the sidebar");
  const grip = await frame.locator('[data-grip="se"]').boundingBox();
  assert.ok(grip);
  await page.mouse.move(grip.x + grip.width/2, grip.y + grip.height/2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width/2 - 35, grip.y + grip.height/2 - 35, {steps: 8});
  await page.mouse.up();
  const resized = await geometry(object);
  assert.ok(resized.w < moved.w - 5, "Direct resize without opening the sidebar");
  await quick.click();
  const menu = page.getByRole("menu", {name: "Elementaktionen"});
  await menu.waitFor();
  await menu.getByRole("button", {name: "Fixieren", exact: true}).click();
  await quick.click();
  await menu.waitFor();
  assert.ok(await menu.getByRole("button",{name:"Löschen",exact:true}).isDisabled(), "Locked objects cannot be deleted");
  await menu.getByRole("button",{name:"Entsperren",exact:true}).click();
  await quick.click();
  await menu.getByRole("button",{name:"Löschen",exact:true}).click();
  await object.waitFor({state:"detached"});
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  await object.waitFor();
  assert.deepEqual(await geometry(object),resized);
  assert.equal(await page.locator(".insert-tools").count(),0);
  // A working timer must still be operable; its controls must not start a drag.
  await nav.getByTitle("Nächste Folie",{exact:true}).click();
  await nav.getByTitle("Nächste Folie",{exact:true}).click();
  const timer = paper.locator('[data-kind="timer"]');
  await timer.waitFor();
  const timerBefore = await geometry(timer);
  const start = timer.getByTitle("Starten",{exact:true});
  await start.click();
  await timer.getByTitle("Pausieren",{exact:true}).waitFor();
  await timer.getByTitle("Pausieren",{exact:true}).click();
  assert.deepEqual(await geometry(timer),timerBefore);
  console.log("Live ohne Seitenleiste: Auswahl, Verschieben, Skalieren, Objekt-Plus, Fixieren/Entsperren, Löschen, Undo und Timerbedienung PASS");
}
