import assert from "node:assert/strict";

// Run against the actual unpacked native bundle in the existing isolated CI profile.
export async function liveInteractionChecks(page) {
  const paper = page.locator(".paper");
  const nav = page.locator(".live-navigation");
  const geometry = (locator) => locator.evaluate((el) => ({
    x: parseFloat(el.style.left), y: parseFloat(el.style.top),
    w: parseFloat(el.style.width), h: parseFloat(el.style.height),
  }));
  // The filmstrip intentionally allows long presses on thumbnail buttons,
  // unlike teaching controls. Preserve that existing behavior.
  const film = page.getByRole("navigation", {name:"Foliennavigation",exact:true});
  const first = film.getByRole("button",{name:"Folie 1",exact:true});
  const second = film.getByRole("button",{name:"Folie 2",exact:true});
  await first.click();
  const filmTouch = await page.context().newCDPSession(page);
  async function tapThumbnail(thumb, hold = false) {
    const b = await thumb.boundingBox();
    assert.ok(b);
    await filmTouch.send("Input.dispatchTouchEvent",{
      type:"touchStart",touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2,id:5}],
    });
    try {
      if (hold) {
        const slideContext = page.getByRole("menu",{name:"Kontextmenü",exact:true});
        await slideContext.locator(".slide-actions").waitFor({timeout:4000});
      }
    } finally {
      await filmTouch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    }
  }
  try {
    await tapThumbnail(first,true);
    await page.keyboard.press("Escape");
    await page.getByRole("menu",{name:"Kontextmenü",exact:true}).waitFor({state:"detached"});
    // Let the intentional post-hold click suppression expire.
    await page.waitForTimeout(1000);
    await tapThumbnail(second);
    await film.locator('[data-slide="1"][aria-current="page"]').waitFor();
    await tapThumbnail(first);
    await film.locator('[data-slide="0"][aria-current="page"]').waitFor();
  } finally {
    await filmTouch.detach();
  }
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
  // Exercise native Chromium touch input in the actual packaged app, not
  // synthetic DOM pointer events. A tap and a cancelled drag must not mutate
  // the saved object geometry.
  const touch = await page.context().newCDPSession(page);
  async function touchDrag(dx, dy, cancel = false) {
    const b = await object.boundingBox();
    assert.ok(b);
    const x = b.x + b.width * .45, y = b.y + b.height * .45;
    await touch.send("Input.dispatchTouchEvent", {
      type:"touchStart", touchPoints:[{x,y,id:7}],
    });
    for (let n=1;n<=4;n++) {
      await touch.send("Input.dispatchTouchEvent", {
        type:"touchMove", touchPoints:[{x:x+dx*n/4,y:y+dy*n/4,id:7}],
      });
    }
    await touch.send("Input.dispatchTouchEvent", {
      type:cancel ? "touchCancel" : "touchEnd", touchPoints:[],
    });
  }
  try {
    await touchDrag(2, 1);
    assert.deepEqual(await geometry(object), moved, "Touch tap must not nudge an object");
    await touchDrag(-27, 0);
    const touchMoved = await geometry(object);
    assert.ok(touchMoved.x < moved.x - 5, "Direct touch drag must move the object");
    await touchDrag(30, 8, true);
    assert.deepEqual(await geometry(object), touchMoved, "Cancelled touch drag must restore geometry");
    // A hold on the image opens the normal context menu, without moving it.
    const b = await object.boundingBox();
    assert.ok(b);
    await touch.send("Input.dispatchTouchEvent", {
      type:"touchStart", touchPoints:[{x:b.x+b.width*.45,y:b.y+b.height*.45,id:7}],
    });
    try {
      await page.getByRole("menu",{name:"Kontextmenü",exact:true}).waitFor({timeout:4000});
    } finally {
      await touch.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
    }
    await page.keyboard.press("Escape");
    assert.deepEqual(await geometry(object), touchMoved, "Object hold must not mutate geometry");
    await page.getByRole("menu",{name:"Kontextmenü",exact:true}).waitFor({state:"detached"});
  } finally {
    await touch.detach();
  }
  const grip = await frame.locator('[data-grip="se"]').boundingBox();
  assert.ok(grip);
  assert.ok(grip.width > 24 && grip.height > 24, "Live grip target must extend beyond the visual marker");
  const inset = Math.min(14, grip.width/2-2, grip.height/2-2);
  const x = grip.x + grip.width/2 - inset, y = grip.y + grip.height/2 - inset;
  assert.equal(await page.evaluate(({x,y}) => document.elementFromPoint(x,y)?.closest("[data-grip]")?.getAttribute("data-grip"), {x,y}), "se", "Off-centre point must hit the resize grip even with mouse input");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 35, y - 35, {steps: 8});
  await page.mouse.up();
  const resized = await geometry(object);
  assert.ok(resized.w < moved.w - 5, "Direct resize without opening the sidebar");
  await quick.click();
  const menu = page.getByRole("menu", {name: "Elementaktionen"});
  await menu.waitFor();
  assert.equal(await menu.getByRole("button",{name:"Fixieren",exact:true}).count(),0);
  await menu.getByRole("button",{name:"Mehr",exact:true}).click();
  const contextMenu=page.getByRole("menu",{name:"Kontextmenü",exact:true});
  await contextMenu.getByRole("button", {name: "Fixieren", exact: true}).click();
  await quick.click();
  await contextMenu.waitFor();
  assert.equal(await menu.count(),0);
  assert.ok(await contextMenu.getByRole("button",{name:"Löschen",exact:true}).isDisabled(), "Locked objects cannot be deleted");
  await contextMenu.getByRole("button",{name:"Entsperren",exact:true}).click();
  await quick.click();
  await menu.getByRole("button",{name:"Löschen",exact:true}).click();
  await object.waitFor({state:"detached"});
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  await object.waitFor();
  assert.deepEqual(await geometry(object),resized);
  assert.equal(await page.locator(".insert-tools").count(),0);
  // Cover a real text element using the existing live properties control.
  // Its reveal button was previously not excluded from the hold-to-menu hook.
  const text = paper.locator('[data-kind="text"]').nth(1);
  const textId = await text.getAttribute("data-item");
  assert.ok(textId);
  await paper.locator('[data-quick-for="'+textId+'"]').click();
  await menu.getByRole("button",{name:"Verdecken",exact:true}).click();
  assert.equal(await page.locator(".studio.live .inspector").count(),0);
  assert.equal(await page.locator(".live-insert-panel").count(),0);
  const eye = paper.locator('[data-concealed="'+textId+'"]');
  await eye.waitFor();
  const eyeTouch = await page.context().newCDPSession(page);
  try {
    const b = await eye.boundingBox();
    assert.ok(b);
    const point = {x:b.x+b.width/2,y:b.y+b.height/2,id:9};
    await eyeTouch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    try {
      await page.waitForTimeout(720);
      assert.equal(await page.getByRole("menu",{name:"Kontextmenü",exact:true}).count(),0,
        "Holding a reveal control must not open object actions");
    } finally {
      await eyeTouch.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    }
    await eye.waitFor();
    await eyeTouch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await eyeTouch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await paper.locator('[data-item="'+textId+'"]').waitFor();
  } finally {
    await eyeTouch.detach();
  }
  assert.equal(await eye.count(),0);
  assert.equal(await page.locator(".insert-tools").count(),0);
  // A mixed image/text group uses a single eye and a single undo action.
  const textObject = paper.locator('[data-item="'+textId+'"]');
  await object.click();
  await textObject.click({modifiers:["Shift"]});
  await page.keyboard.press("Control+g");
  assert.ok(await object.evaluate(el=>el.classList.contains("selected")));
  assert.ok(await textObject.evaluate(el=>el.classList.contains("selected")));
  await quick.click();
  await menu.getByRole("button",{name:"Verdecken",exact:true}).click();
  assert.equal(await page.locator(".studio.live .inspector").count(),0);
  assert.equal(await page.locator(".live-insert-panel").count(),0);
  const groupEye = paper.getByRole("button",{name:"Gruppe aufdecken",exact:true});
  await groupEye.waitFor();
  assert.equal(await groupEye.count(),1);
  assert.equal(await object.count(),0);
  assert.equal(await textObject.count(),0);
  await groupEye.click();
  await object.waitFor();
  await textObject.waitFor();
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  await groupEye.waitFor();
  assert.equal(await object.count(),0);
  assert.equal(await textObject.count(),0);
  await page.keyboard.press("Control+Shift+z");
  await object.waitFor();
  await textObject.waitFor();
  assert.equal(await groupEye.count(),0);
  // A working timer must still be operable; its controls must not start a drag.
  await nav.getByTitle("Nächste Folie",{exact:true}).click();
  await nav.getByTitle("Nächste Folie",{exact:true}).click();
  const timer = paper.locator('[data-kind="timer"]');
  await timer.waitFor();
  const timerBefore = await geometry(timer);
  const start = timer.getByTitle("Starten",{exact:true});
  const timerTouch = await page.context().newCDPSession(page);
  try {
    const b = await start.boundingBox();
    assert.ok(b);
    const point = {x:b.x+b.width/2,y:b.y+b.height/2,id:11};
    await timerTouch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    try {
      // Deliberately exceed the 520 ms menu threshold.
      await page.waitForTimeout(720);
      assert.equal(await page.getByRole("menu",{name:"Kontextmenü",exact:true}).count(),0,
        "Holding a timer control must not open object actions");
    } finally {
      await timerTouch.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    }
    assert.deepEqual(await geometry(timer),timerBefore);
    await start.waitFor();
    await timerTouch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await timerTouch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await timer.getByTitle("Pausieren",{exact:true}).waitFor();
  } finally {
    await timerTouch.detach();
  }
  await timer.getByTitle("Pausieren",{exact:true}).waitFor();
  await timer.getByTitle("Pausieren",{exact:true}).click();
  assert.deepEqual(await geometry(timer),timerBefore);
  // Retain the established mouse path as well as native touch.
  await timer.getByTitle("Fortsetzen",{exact:true}).or(timer.getByTitle("Starten",{exact:true})).click();
  await timer.getByTitle("Pausieren",{exact:true}).click();
  assert.deepEqual(await geometry(timer),timerBefore);
  console.log("Live ohne Seitenleiste: Auswahl, Maus/Touch-Verschieben, Touch-Abbruch, Objekt-Langdruck, große Skaliergriffe, Objekt-Plus, Fixieren/Entsperren, Löschen, Undo, Touch-Aufdecken und Maus/Touch-Timerbedienung PASS");
  // The actual live insert panel must never turn into an inspector.
  await nav.getByTitle("Werkzeuge einblenden",{exact:true}).click();
  const insert=page.locator(".live-insert-panel");
  await insert.waitFor();
  await timer.locator(".ring-column > svg").click({position:{x:12,y:12}});
  assert.equal(await page.locator(".studio.live .inspector").count(),0);
  assert.equal(await insert.locator(".panel-title").innerText(),"Einfügen");
  const timerId=await timer.getAttribute("data-item");
  // The insertion palette is an optional overlay. Close it before using a
  // control on the far right of the projected slide.
  await nav.getByTitle("Werkzeuge ausblenden",{exact:true}).click();
  await paper.locator('[data-quick-for="'+timerId+'"]').click();
  await menu.getByRole("button",{name:"Timer einstellen",exact:true}).click();
  const settings=page.getByRole("dialog",{name:"Timer einstellen",exact:true});
  await settings.getByRole("textbox",{name:"Timername",exact:true}).fill("Gruppe 1");
  await settings.getByRole("button",{name:"Farbe Blau",exact:true}).click();
  await settings.getByRole("checkbox",{name:"Signalton",exact:true}).check();
  assert.equal(await settings.getByLabel("Dauer (Sekunden)",{exact:true}).count(),0);
  await settings.getByRole("button",{name:"Übernehmen",exact:true}).click();
  await timer.locator(".timer-caption").getByText("Gruppe 1",{exact:true}).waitFor();
  assert.equal(await timer.locator(".countdown").evaluate(e=>getComputedStyle(e).color),"rgb(36, 91, 176)");
  const captionBox=await timer.locator(".timer-caption").boundingBox(),bodyBox=await timer.locator(".countdown").boundingBox();
  assert.ok(captionBox&&bodyBox&&captionBox.y>=bodyBox.y+bodyBox.height-1,"Name must be below timer body");
  assert.deepEqual(await geometry(timer),timerBefore,"Renaming and coloring do not alter timer geometry");
  assert.equal(await page.locator(".studio.live .inspector").count(),0);
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  await timer.locator(".timer-caption").waitFor({state:"detached"});
  await page.waitForFunction(()=>getComputedStyle(document.querySelector(".paper [data-kind=timer] .countdown")).color!=="rgb(36, 91, 176)");
  await nav.getByTitle("Werkzeuge einblenden",{exact:true}).click();
  await insert.waitFor();
  const timersBefore=await paper.locator('[data-kind="timer"]').count();
  await insert.getByTitle("Countdown hinzufügen",{exact:true}).click();
  await page.waitForFunction(n=>document.querySelectorAll('.paper [data-kind="timer"]').length===n+1,timersBefore);
  assert.equal(await insert.locator(".panel-title").innerText(),"Einfügen");
  assert.equal(await page.locator(".studio.live .inspector").count(),0);
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  await page.waitForFunction(n=>document.querySelectorAll('.paper [data-kind="timer"]').length===n,timersBefore);
  console.log("PASS: drei Timer-Einstellungen über Objekt-Plus, Einfügepalette bleibt beim Einfügen Einfügepalette, Geometrie und ein Undo");
  await page.getByLabel("MysteryBoard-Datei",{exact:true}).setInputFiles("tests/fixtures/mysteryboard-source.mysteryboard");
  await paper.getByText("Erster Teil: 12,5 °C.",{exact:false}).waitFor();
  await paper.getByText("Welche Grenzen haben die Messwerte?",{exact:false}).waitFor();
  assert.ok(await paper.locator('[data-kind="shape"]').count()>=2,"Cards must be individually represented");
  assert.ok(await paper.locator('[data-kind="text"]').count()>=4,"Card text must remain editable");
  console.log("MysteryBoard-Import einer authentischen Version-3-Datei in die laufende App PASS");
  // Generate a genuine two-part worksheet, then import it through the native UI.
  const worksheet=await page.evaluate(()=>{
    const c=document.createElement("canvas");c.width=400;c.height=500;
    const ctx=c.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,400,500);
    ctx.fillStyle="#253525";ctx.fillRect(20,25,360,170);ctx.fillRect(20,300,360,175);
    return c.toDataURL("image/png").split(",")[1];
  });
  await page.getByLabel("Arbeitsblatt-Datei",{exact:true}).setInputFiles({name:"Pruef-Arbeitsblatt.png",mimeType:"image/png",buffer:Buffer.from(worksheet,"base64")});
  await paper.locator('[data-kind="image"]').nth(1).waitFor();
  assert.equal(await paper.locator('[data-kind="image"]').count(),2);
  const regions=await paper.locator('[data-kind="image"]').evaluateAll(els=>els.map(e=>({id:e.getAttribute("data-item"),y:parseFloat(e.style.top),h:parseFloat(e.style.height)})));
  assert.equal(new Set(regions.map(r=>r.id)).size,2);
  assert.ok(Math.abs(regions[0].y+regions[0].h-regions[1].y)<1);
  console.log("Arbeitsblatt-Bausteine: zwei unabhängige Bildausschnitte ohne Lücke PASS");
  await page.getByLabel("Arbeitsblatt-Datei",{exact:true}).setInputFiles("tests/fixtures/worksheet-source.docx");
  await page.getByRole("dialog",{name:"Word-Inhalte übernehmen"}).getByRole("button",{name:"Importieren",exact:true}).click();
  await paper.getByText("Karte 1: Beobachtung 1",{exact:true}).waitFor();
  await paper.getByText("Information 1: Der Messwert beträgt 1,5 g bei 12,5 °C.",{exact:true}).waitFor();
  assert.ok(await paper.locator('[data-kind="text"]').count()>1);
  console.log("Word-Import: authentische DOCX-Absätze als einzeln editierbare Folio-Elemente PASS");
  const {PDFDocument}=await import("pdf-lib");
  const {default:yazl}=await import("yazl");
  const pdf=await PDFDocument.create();pdf.addPage([300,400]);
  const pdfBytes=Buffer.from(await pdf.save());
  const archive=new yazl.ZipFile(),parts=[];
  const completed=new Promise((resolve,reject)=>{
    archive.outputStream.on("data",chunk=>parts.push(chunk));
    archive.outputStream.on("end",()=>resolve(Buffer.concat(parts)));
    archive.outputStream.on("error",reject);
  });
  archive.addBuffer(pdfBytes,"Ordner/01-Notizen.pdf");
  archive.addBuffer(pdfBytes,"Ordner/02-Arbeitsblatt.pdf");archive.end();
  await page.getByLabel("Arbeitsblatt-Datei",{exact:true}).setInputFiles({name:"Goodnotes-PDF-Export.zip",mimeType:"application/zip",buffer:await completed});
  await paper.locator('[data-kind="image"]').waitFor();
  assert.equal(await paper.locator('[data-kind="image"]').count(),1);
  await nav.getByTitle("Nächste Folie",{exact:true}).click();
  await paper.locator('[data-kind="image"]').waitFor();
  assert.equal(await paper.locator('[data-kind="image"]').count(),1);
  console.log("PDF-Ordnerexport: zwei Original-PDF-Seiten als Folien PASS");
}
