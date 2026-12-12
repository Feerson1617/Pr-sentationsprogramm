import assert from "node:assert/strict";
import {clickInsertTool} from "./insert-tool.mjs";
import {framePress} from "./frame-input.mjs";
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
  await clip.getByRole("textbox").waitFor({timeout:155000});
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
  await nav.getByTitle("Schülerergebnisse zeigen",{exact:true}).click();
  await board.getByLabel("Schülerdateien",{exact:true}).setInputFiles({name:"VERTRAULICH_SCHUELERNAME.docx",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer:Buffer.from("invalid docx")});
  await board.getByRole("alert").waitFor();
  assert.match(await board.getByRole("alert").textContent(),/Ergebnis 1 konnte nicht geöffnet werden/);
  assert.doesNotMatch(await board.getByRole("alert").textContent(),/VERTRAULICH_SCHUELERNAME/);
  await board.getByRole("button",{name:"Schließen",exact:true}).click();
  assert.equal(await paper.locator("[data-item]").count(),count);
  console.log("PASS: flüchtige Schülerergebnisse, Vergleich, lokale Vision-Texterkennung, bewusste Übernahme, Undo und vertrauliche Importfehler");
}

export async function teachingWidgetChecks(page){
  const paper=page.locator(".paper");
  const count=await paper.locator("[data-item]").count();
  await page.getByTitle("Weitere Zeitwerkzeuge",{exact:true}).click();
  await page.getByRole("button",{name:"Stoppuhr",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Stoppuhr",exact:true});
  await dialog.getByRole("button",{name:"Einfügen",exact:true}).click();
  await paper.locator('iframe[title="Stoppuhr"]').waitFor({timeout:30000});
  const iframe=paper.locator('iframe[title="Stoppuhr"]');
  const clock=iframe.contentFrame();
  // The embedded viewport is 480x240 and scaled by the object and the slide.
  // FrameLocator.click can calculate a point in unscaled child CSS pixels.
  // Measure the actual projected center, verify BOTH hit targets and send a
  // real mouse click. Neither force-click nor DOM activation is allowed.
  async function clickProjectedButton(name){
    const button=clock.getByRole("button",{name,exact:true});
    await button.waitFor({state:"visible"});
    const child=await button.evaluate(el=>{
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      const hit=document.elementFromPoint(x,y);
      const token="folio-quality-click";
      el.ownerDocument.documentElement.removeAttribute("data-folio-ci-click");
      el.addEventListener("click",event=>{
        if(event.isTrusted)el.ownerDocument.documentElement.setAttribute("data-folio-ci-click",token);
      },{once:true});
      return {x,y,width:innerWidth,height:innerHeight,hit:hit===el||el.contains(hit)};
    });
    assert.ok(child.hit,"Stoppuhr-Taste ist im eigenen Layout verdeckt: "+name);
    const outer=await iframe.boundingBox();
    assert.ok(outer&&outer.width>0&&outer.height>0);
    const point={x:outer.x+child.x*outer.width/child.width,y:outer.y+child.y*outer.height/child.height};
    const hit=await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.matches('iframe[title="Stoppuhr"]')??false,point);
    assert.ok(hit,"Projizierter Stoppuhr-Klick wird von einem Folienelement verdeckt: "+name);
    await page.mouse.click(point.x,point.y);
    await clock.locator('html[data-folio-ci-click="folio-quality-click"]').waitFor({timeout:3000});
  }
  await clickProjectedButton("Start");
  await clock.getByRole("button",{name:"Pause",exact:true}).waitFor();
  await clickProjectedButton("Pause");
  await clock.getByRole("button",{name:"Weiter",exact:true}).waitFor();
  await clickProjectedButton("Zurücksetzen");
  await clock.getByRole("button",{name:"Start",exact:true}).waitFor();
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
  await clickInsertTool(page.getByTitle("QR-Code einfügen",{exact:true}));
  const dialog=page.getByRole("dialog",{name:"QR-Code für eine Webadresse",exact:true});
  await dialog.getByLabel("Vollständige Webadresse (http/https)",{exact:true}).fill("https://example.org/unterricht");
  await dialog.getByRole("button",{name:"Einfügen",exact:true}).click();
  await page.waitForFunction(count=>document.querySelectorAll(".paper [data-item]").length===count+1,count);
  await page.locator(".live-navigation").getByTitle("Rückgängig",{exact:true}).click();
  await page.waitForFunction(count=>document.querySelectorAll(".paper [data-item]").length===count,count);
  console.log("PASS: lokaler QR-Code mit Ruecklesepruefung und Folien-Undo");
}

export async function presentationFixture(){
  const {default:yazl}=await import("yazl");
  const archive=new yazl.ZipFile(),parts=[];
  const done=new Promise((resolve,reject)=>{archive.outputStream.on("data",c=>parts.push(c));archive.outputStream.on("end",()=>resolve(Buffer.concat(parts)));archive.outputStream.on("error",reject)});
  const p="http://schemas.openxmlformats.org/presentationml/2006/main",a="http://schemas.openxmlformats.org/drawingml/2006/main",r="http://schemas.openxmlformats.org/officeDocument/2006/relationships",ns='xmlns:p="'+p+'" xmlns:a="'+a+'" xmlns:r="'+r+'"';
  const relationship="http://schemas.openxmlformats.org/package/2006/relationships";
  const add=(name,value)=>archive.addBuffer(Buffer.from(value),name);
  add("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>');
  add("ppt/presentation.xml",'<p:presentation '+ns+'><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>');
  add("ppt/_rels/presentation.xml.rels",'<Relationships xmlns="'+relationship+'"><Relationship Id="rId1" Type="'+r+'/slide" Target="slides/slide1.xml"/><Relationship Id="rId2" Type="'+r+'/slide" Target="slides/slide2.xml"/></Relationships>');
  function slide(text){return '<p:sld '+ns+'><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="Text"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="952500" y="952500"/><a:ext cx="5715000" cy="952500"/></a:xfrm><a:prstGeom prst="rect"/></p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="2400" b="1"/><a:t>'+text+'</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'}
  add("ppt/slides/slide1.xml",slide("Zweite Folie"));
  add("ppt/slides/slide2.xml",slide("Erste Folie"));
  archive.end();
  return {name:"Pruef-Praesentation.pptx",mimeType:"application/vnd.openxmlformats-officedocument.presentationml.presentation",buffer:await done};
}
export async function pptxChecks(page){
  const file=await presentationFixture();
  const nav=page.locator(".live-navigation");
  await nav.getByTitle("Schülerergebnisse zeigen",{exact:true}).click();
  const results=page.getByRole("dialog",{name:"Schülerergebnisse",exact:true});
  await results.getByLabel("Schülerdateien",{exact:true}).setInputFiles(file);
  await results.getByText("Erste Folie",{exact:true}).waitFor();
  assert.match(await results.innerText(),/PowerPoint-Grundimport.*PDF/);
  assert.ok(!(await results.innerText()).includes(file.name));
  await results.getByRole("button",{name:"Nächste Seite Ergebnis 1",exact:true}).click();
  await results.getByText("Zweite Folie",{exact:true}).waitFor();
  if(process.env.RUNNER_TEMP){
    const {join}=await import("node:path");
    await page.screenshot({path:join(process.env.RUNNER_TEMP,"folio-evidence","Material-PowerPoint-Vorschau.png")});
  }
  await results.getByRole("button",{name:"Schließen",exact:true}).click();
  assert.equal(await page.locator(".paper").getByText("Zweite Folie",{exact:true}).count(),0);
  console.log("PASS: beide PowerPoint-Seiten in der flüchtigen Materialvorschau, Rückkehr zur Folie ohne Übernahme");
  await page.getByLabel("Arbeitsblatt-Datei",{exact:true}).setInputFiles(file);
  await page.getByRole("dialog",{name:"PowerPoint-Grundimport",exact:true}).getByRole("button",{name:"Importieren",exact:true}).click();
  const paper=page.locator(".paper");
  await paper.getByText("Erste Folie",{exact:true}).waitFor();
  assert.ok(await paper.locator('[data-kind="text"]').count()>0);
  await page.locator(".live-navigation").getByTitle("Nächste Folie",{exact:true}).click();
  await paper.getByText("Zweite Folie",{exact:true}).waitFor();
  console.log("PASS: synthetisches PresentationML-Paket, native editierbare Texte und deklarierte Folienreihenfolge");
}

export async function scormChecks(page,app){
  const {mkdtemp,readFile,rm}=await import("node:fs/promises");
  const {tmpdir}=await import("node:os");
  const {join}=await import("node:path");
  const {createServer}=await import("node:http");
  const {default:yauzl}=await import("yauzl");
  const {default:mime}=await import("mime-types");
  const root=await mkdtemp(join(tmpdir(),"folio-export-ci-")),file=join(root,"lesson.zip");
  let server;
  try{
    const doc={version:2,id:"ci-scorm-doc",name:"SCORM Exportprüfung",width:1280,height:720,media:{},slides:[{
      id:"ci-slide-a",name:"Erste Folie",bg:"#ffffff",notes:"private Lehrkraftnotiz",items:[{id:"ci-text-a",kind:"text",x:80,y:80,w:1100,h:120,rotation:0,locked:false,hidden:false,opacity:1,color:"#26382d",fill:"transparent",html:"SCORM Exportprüfung",size:42,font:"DM Sans",weight:400,align:"left"}]},
      {id:"ci-slide-b",name:"Zweite Folie",bg:"#ffffff",notes:"",items:[]}
    ]};
    await app.evaluate(({dialog},path)=>{globalThis.folioOriginalSaveDialog=dialog.showSaveDialog;dialog.showSaveDialog=async()=>({canceled:false,filePath:path});},file);
    try{await page.evaluate(d=>window.folioDesktop.saveSCORM(d.name,JSON.stringify(d)),doc);}
    finally{await app.evaluate(({dialog})=>{dialog.showSaveDialog=globalThis.folioOriginalSaveDialog;delete globalThis.folioOriginalSaveDialog;});}
    const bytes=await readFile(file),z=await new Promise((ok,fail)=>yauzl.fromBuffer(bytes,{lazyEntries:true},(e,v)=>e?fail(e):ok(v)));
    const content=new Map();
    await new Promise((ok,fail)=>{z.on("error",fail);z.on("end",ok);z.on("entry",e=>z.openReadStream(e,(error,s)=>{if(error)return fail(error);const chunks=[];s.on("data",b=>chunks.push(b));s.on("error",fail);s.on("end",()=>{content.set(e.fileName,Buffer.concat(chunks));z.readEntry()})}));z.readEntry()});
    const manifest=content.get("imsmanifest.xml").toString();
    assert.match(manifest,/adlcp:scormtype="sco"/);assert.match(manifest,/SCORM Exportprüfung/);
    assert.equal(JSON.parse(content.get("pilot.json")).doc.slides[0].notes,"");
    assert.ok(!content.has("examples/Licht-und-Schatten.folio"));
    server=createServer((req,res)=>{
      if(req.url==="/lms"){
        res.setHeader("Content-Type","text/html");
        return res.end('<!doctype html><meta charset="utf-8"><script>window.calls=[];window.API=new Proxy({}, {get:(_,k)=>(...args)=>{calls.push([k,...args]);return "true";}});</script><iframe title="SCORM" allowfullscreen style="width:98vw;height:95vh;border:0" src="index.html"></iframe>');
      }
      const path=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname).slice(1),value=content.get(path);
      if(!value){res.writeHead(404);res.end();return}
      res.setHeader("Content-Type",mime.lookup(path)||"application/octet-stream");res.end(value);
    });
    await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
    const url="http://127.0.0.1:"+server.address().port+"/lms";
    // The local LMS is a separate native window, not a layer of the full-screen
    // Folio editor. Leave simple fullscreen before opening that window.
    await page.evaluate(()=>window.folioDesktop.presentationScreen("leave"));
    await app.evaluate(async({BrowserWindow},url)=>{
      const w=new BrowserWindow({width:1180,height:820,webPreferences:{partition:"folio-scorm-export-ci",sandbox:true,nodeIntegration:false,contextIsolation:true}});
      w.webContents.session.webRequest.onBeforeRequest((rq,cb)=>cb({cancel:/^https?:/.test(rq.url)&&new URL(rq.url).origin!==new URL(url).origin}));
      await w.loadURL(url);
      w.show();w.focus();w.webContents.focus();
    },url);
    const p=app.windows().find(w=>w.url()===url);assert.ok(p);
    await p.bringToFront();
    await p.waitForFunction(()=>document.hasFocus(),{},{timeout:10000});
    const sco=p.frameLocator("iframe[title=SCORM]");
    await sco.locator(".studio.live").waitFor();
    await sco.locator(".paper").getByText("SCORM Exportprüfung",{exact:true}).waitFor();
    const frame=p.frames().find(f=>f.url().endsWith("/index.html"));
    assert.ok(frame);
    // Real projected mouse clicks, including SVG icon descendants. The
    // existing frame helper validates targets at each nesting level.
    await framePress(p,sco.getByTitle("Nächste Folie",{exact:true}));
    await frame.waitForFunction(()=>document.querySelector(".live-navigation>.live-slide-number")?.textContent?.trim()==="2 / 2");
    await sco.locator(".paper [data-item=ci-text-a]").waitFor({state:"detached"});
    await framePress(p,sco.getByTitle("Vorherige Folie",{exact:true}));
    await sco.locator(".paper [data-item=ci-text-a]").waitFor();
    await framePress(p,sco.getByTitle("Nächste Folie",{exact:true}));
    await sco.locator(".paper [data-item=ci-text-a]").waitFor({state:"detached"});
    assert.deepEqual(await frame.evaluate(async()=>await indexedDB.databases()),[]);
    await p.locator("iframe").evaluate(e=>e.src="about:blank");
    await p.waitForFunction(()=>window.calls.some(c=>c[0]==="LMSFinish"));
    assert.deepEqual(await p.evaluate(()=>window.calls),[["LMSInitialize",""],["LMSFinish",""]]);
    await app.evaluate(({BrowserWindow},url)=>{for(const w of BrowserWindow.getAllWindows())if(w.webContents.getURL()===url)w.close();},url);
    console.log("PASS: selbst exportiertes SCORM 1.2, lokaler LMS-Player, Foliennavigation, keine Persistenz, Initialize/Finish");
  }finally{if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok));}await rm(root,{recursive:true,force:true});}
}


export async function boardAndPDFChecks(page,app){
  const nav=page.locator(".live-navigation"),paper=page.locator(".canvas-region .paper");
  const width=await paper.evaluate(el=>el.getBoundingClientRect().width);
  const items=()=>paper.locator("[data-item]").evaluateAll(els=>els.map(e=>({id:e.getAttribute("data-item"),style:e.getAttribute("style")})));
  const before=await items();
  await nav.getByTitle("Tafelansicht",{exact:true}).click();
  await page.getByTitle("Ansicht vergrößern",{exact:true}).click();
  await page.locator(".canvas-region.zoomed-board").waitFor();
  await page.waitForFunction(w=>document.querySelector(".canvas-region .paper").getBoundingClientRect().width>w*1.35,width);
  await nav.getByTitle("Ansicht verschieben",{exact:true}).click();
  await paper.locator(".pan-shield").waitFor();
  assert.equal(await nav.getByTitle("Ansicht verschieben",{exact:true}).getAttribute("aria-pressed"),"true");
  await page.keyboard.press("Escape");
  await paper.locator(".pan-shield").waitFor({state:"detached"});
  assert.equal(await page.getByRole("dialog",{name:"Live-Präsentation beenden",exact:true}).count(),0);
  await nav.getByTitle("Ansicht verschieben",{exact:true}).click();
  await paper.locator(".pan-shield").waitFor();
  await nav.getByTitle("Zur Gesamtansicht",{exact:true}).click();
  await paper.locator(".pan-shield").waitFor({state:"detached"});
  await page.waitForFunction(w=>Math.abs(document.querySelector(".canvas-region .paper").getBoundingClientRect().width-w)<1,width);
  assert.deepEqual(await items(),before);
  const group=page.locator('.live-tool-group[data-insert-group="board"]');
  if(await group.getAttribute("open")===null)await group.locator("summary").click();
  await page.getByTitle("Tafelbausteine einfügen",{exact:true}).click();
  await page.getByRole("dialog",{name:"Tafelbausteine",exact:true}).getByRole("button",{name:"Weiter",exact:true}).click();
  await page.getByRole("dialog",{name:"Koordinatensystem",exact:true}).getByRole("button",{name:"Einfügen",exact:true}).click();
  await page.waitForFunction(n=>document.querySelectorAll(".canvas-region .paper [data-item]").length===n+28,before.length);
  await nav.getByTitle("Rückgängig",{exact:true}).click();
  await page.waitForFunction(n=>document.querySelectorAll(".canvas-region .paper [data-item]").length===n,before.length);
  console.log("PASS: Tafelansicht, Pan-Modus, Gesamtansicht und Koordinatenbaustein mit Undo");

  const {mkdtemp,readFile,rm}=await import("node:fs/promises");
  const {tmpdir}=await import("node:os");
  const {join}=await import("node:path");
  const {PDFDocument}=await import("pdf-lib");
  const root=await mkdtemp(join(tmpdir(),"folio-handout-ci-")),file=join(root,"handout.pdf");
  try{
    await app.evaluate(({dialog},path)=>{globalThis.folioOriginalSaveDialog=dialog.showSaveDialog;dialog.showSaveDialog=async()=>({canceled:false,filePath:path});},file);
    try{
      await nav.getByTitle("Dateiausgabe",{exact:true}).click();
      await page.getByRole("button",{name:"PDF exportieren",exact:true}).click();
      const dlg=page.getByRole("dialog",{name:"Als PDF exportieren",exact:true});
      await dlg.getByLabel("Folien (leer für alle)",{exact:true}).fill("1-3");
      await dlg.getByLabel("Fassung",{exact:true}).selectOption("student");
      await dlg.getByLabel("Seitenlayout",{exact:true}).selectOption("2");
      await dlg.getByRole("button",{name:"Exportieren",exact:true}).click();
      let bytes;
      for(let i=0;i<200;i++){
        try{bytes=await readFile(file);if(bytes.length)break;}catch(e){if(e.code!=="ENOENT")throw e;}
        await new Promise(resolve=>setTimeout(resolve,150));
      }
      assert.ok(bytes?.length,"Handout muss tatsächlich gespeichert worden sein");
      const pdf=await PDFDocument.load(bytes);
      assert.equal(pdf.getPageCount(),2);
      for(const p of pdf.getPages()){
        const {width:w,height:h}=p.getSize();
        assert.ok(Math.abs(w-595.28)<2&&Math.abs(h-841.89)<2,"Handout muss A4-Hochformat sein");
      }
    }finally{await app.evaluate(({dialog})=>{dialog.showSaveDialog=globalThis.folioOriginalSaveDialog;delete globalThis.folioOriginalSaveDialog;});}
  }finally{await rm(root,{recursive:true,force:true});}
  console.log("PASS: tatsächlicher PDF-Handout-Export der Schülerfassung");
}
