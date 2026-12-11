import assert from "node:assert/strict";
export async function materialToolsChecks(page){
  const paper=page.locator(".paper"),nav=page.locator(".live-navigation");
  const count=await paper.locator("[data-item]").count();
  const snapshots=await page.evaluate(()=>{
    const c=document.createElement("canvas");c.width=1200;c.height=640;
    const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,1200,640);
    ctx.fillStyle="#000";ctx.font="bold 80px Arial";ctx.fillText("FOLIO UNTERRICHT",80,280);
    const a=c.toDataURL("image/png").split(",")[1];ctx.fillStyle="#fff";ctx.fillRect(0,0,1200,640);
    ctx.fillStyle="#000";ctx.font="bold 80px Arial";ctx.fillText("ZWEITES ERGEBNIS",80,280);
    return [a,c.toDataURL("image/png").split(",")[1]];
  });
  const fixtures=snapshots.map((s,i)=>({name:"privat-"+i+".png",mimeType:"image/png",buffer:Buffer.from(s,"base64")}));
  await nav.getByTitle("Schülerergebnisse zeigen",{exact:true}).click();
  const board=page.getByRole("dialog",{name:"Schülerergebnisse",exact:true});
  await board.getByLabel("Schülerdateien",{exact:true}).setInputFiles(fixtures);
  await board.locator("[data-material-result]").nth(1).waitFor();
  assert.equal(await paper.locator("[data-item]").count(),count);
  assert.equal(await board.getByText("privat-0.png",{exact:false}).count(),0);
  await board.getByRole("button",{name:"Bildvergleich",exact:true}).click();
  const compare=page.getByRole("dialog",{name:"Bildvergleich",exact:true});
  await compare.waitFor();
  await compare.getByRole("slider").fill("75");
  assert.match(await compare.locator(".image-compare img").nth(1).getAttribute("style"),/25%/);
  await compare.getByRole("button",{name:"Schließen",exact:true}).click();
  await board.locator("[data-material-result]").first().getByRole("button",{name:"Ausschnitt",exact:true}).click();
  const clip=page.getByRole("dialog",{name:"Ausschnitt und Texterkennung",exact:true});
  await clip.locator(".clip-selection").waitFor();
  await clip.getByRole("button",{name:"Text lokal erkennen",exact:true}).click();
  await clip.getByRole("textbox").waitFor({timeout:60000});
  assert.match(await clip.getByRole("textbox").inputValue(),/FOLIO\s+UNTERRICHT/i);
  await clip.getByRole("button",{name:"Schließen",exact:true}).click();
  await board.getByRole("button",{name:"Schließen",exact:true}).click();
  assert.equal(await paper.locator("[data-item]").count(),count);
  await nav.getByTitle("Schülerergebnisse zeigen",{exact:true}).click();
  await board.getByLabel("Schülerdateien",{exact:true}).setInputFiles(fixtures);
  await board.locator("[data-material-result]").nth(1).waitFor();
  await board.getByRole("button",{name:"Auf aktuelle Folie übernehmen",exact:true}).click();
  await board.waitFor({state:"detached"});
  assert.equal(await paper.locator("[data-item]").count(),count+2);
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  assert.equal(await paper.locator("[data-item]").count(),count);
  console.log("PASS: flüchtige Schülerergebnisse, Vergleich, lokale Vision-Texterkennung, bewusste Übernahme und Undo");
}

export async function teachingWidgetChecks(page){
  const paper=page.locator(".paper");
  const count=await paper.locator("[data-item]").count();
  await page.getByTitle("Unterrichtswerkzeuge einfügen",{exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Unterrichtswerkzeuge",exact:true});
  await dialog.getByRole("button",{name:"Einfügen",exact:true}).click();
  await paper.locator('iframe[title="Stoppuhr"]').waitFor({timeout:30000});
  const clock=page.frameLocator('iframe[title="Stoppuhr"]');
  await clock.getByRole("button",{name:"Start",exact:true}).click();
  await clock.getByRole("button",{name:"Pause",exact:true}).click();
  await clock.getByRole("button",{name:"Zurücksetzen",exact:true}).click();
  assert.equal(await clock.locator("output").textContent(),"00:00.0");
  assert.equal(await paper.locator("[data-item]").count(),count+1);
  await page.locator(".live-navigation").getByTitle("Rückgängig",{exact:true}).click();
  await paper.locator('iframe[title="Stoppuhr"]').waitFor({state:"detached"});
  assert.equal(await paper.locator("[data-item]").count(),count);
  console.log("PASS: eingebautes Unterrichtswerkzeug, isolierte App-Ressourcen, Bedienung und Undo");
}

export async function qrChecks(page){
  const paper=page.locator(".paper"),count=await paper.locator("[data-item]").count();
  const png=await page.evaluate(async()=>Array.from(await window.folioDesktop.generateQR("https://example.org/unterricht?q=1")));
  assert.deepEqual(png.slice(0,8),[137,80,78,71,13,10,26,10]);
  await assert.rejects(page.evaluate(()=>window.folioDesktop.generateQR("file:///private/secret")));
  await page.getByTitle("QR-Code einfügen",{exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"QR-Code für eine Webadresse",exact:true});
  await dialog.getByLabel("Vollständige Webadresse (http/https)",{exact:true}).fill("https://example.org/unterricht");
  await dialog.getByRole("button",{name:"Einfügen",exact:true}).click();
  await page.waitForFunction(count=>document.querySelectorAll(".paper [data-item]").length===count+1,count);
  await page.locator(".live-navigation").getByTitle("Rückgängig",{exact:true}).click();
  await page.waitForFunction(count=>document.querySelectorAll(".paper [data-item]").length===count,count);
  console.log("PASS: lokaler QR-Code mit Ruecklesepruefung und Folien-Undo");
}
