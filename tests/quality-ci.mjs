// Independent scenario on the actual release bundle, with synthetic local data.
// Do not point this script at a teacher's profile or material library.
import { _electron } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir,mkdtemp,realpath,writeFile,rm,readFile } from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {PDFDocument,StandardFonts} from "pdf-lib";
import {blank,item,slide} from "../src/model.ts";

const bundle=process.env.FOLIO_APP;
if(!bundle||!bundle.endsWith("/Folio.app"))throw Error("Isoliertes reguläres Folio-Bundle erforderlich.");
const temp=await realpath(await mkdtemp(join(tmpdir(),"folio-qualitaet-ci-")));
const home=join(temp,"home"),profile=join(temp,"profile"),documents=join(temp,"documents"),root=join(documents,"Folio-Materialbibliothek");
const backup=join(temp,"backup"),restore=join(temp,"restore");
const evidence=join(process.env.RUNNER_TEMP??temp,"folio-evidence");
for(const path of [join(home,"Library/Application Support"),profile,root,backup,restore,evidence])await mkdir(path,{recursive:true});
await writeFile(join(profile,"material.json"),JSON.stringify({root}));
const d=blank("Qualitätsprüfung – synthetisches Material");
d.version=1; // backward-compatible unlabelled timers from the older document schema
d.slides=Array.from({length:24},(_,i)=>({...slide("Prüffolie "+(i+1)),
  items:[item("text",{id:"heading-"+i,html:"Prüffolie "+(i+1),x:65,y:35,w:1150,h:70,size:36,font:"DM Sans"})]}));
d.slides[0].items.push(
  item("timer",{id:"timer-a",x:90,y:200,w:310,h:300,seconds:600,global:true}),
  item("timer",{id:"timer-b",x:720,y:200,w:310,h:300,seconds:900})
);
d.slides[1].items.push(item("text",{id:"small-text",html:"Kleine Schrift – zur Prüfung",size:14,x:200,y:200,w:500,h:80}));
const fixture=join(root,"Unterricht.folio");
await writeFile(fixture,JSON.stringify(d));
const metrics={environment:process.platform+" "+process.arch+", reguläres Bundle, synthetische Daten",slides:d.slides.length,slideSwitchMs:[],previewMs:[],rendererErrors:[]};
let app,page;
const memory=()=>app.evaluate(({app})=>Math.round(app.getAppMetrics().reduce((n,m)=>n+m.memory.workingSetSize,0)/1024));
async function launch(){
  const start=performance.now();
  app=await _electron.launch({executablePath:join(bundle,"Contents/MacOS/Folio"),args:["--user-data-dir="+profile],
    env:{...process.env,HOME:home,CFFIXED_USER_HOME:home,FOLIO_TEST_DOCUMENTS:documents},timeout:30000});
  page=await app.firstWindow({timeout:30000});page.setDefaultTimeout(15000);
  page.on("pageerror",e=>metrics.rendererErrors.push(String(e.message??e)));
  await page.locator(".paper [data-item=timer-a]").waitFor({timeout:30000});
  assert.equal(await app.evaluate(({app})=>app.getPath("userData")),profile);
  await app.evaluate(({session})=>{
    globalThis.folioBlockedNetwork=0;
    session.defaultSession.webRequest.onBeforeRequest({urls:["http://*/*","https://*/*"]},(_details,cb)=>{
      globalThis.folioBlockedNetwork++;cb({cancel:true});
    });
  });
  return Math.round(performance.now()-start);
}
const object=id=>page.locator('.paper [data-item="'+id+'"]');
const nav=()=>page.locator(".live-navigation");
const caption=id=>object(id).locator(".timer-caption");
const clock=id=>object(id).locator(".ring-column>svg");
const count=()=>page.locator(".paper [data-item]").count();
const color=id=>object(id).locator(".countdown").evaluate(e=>getComputedStyle(e).color);
const btn=name=>page.getByRole("button",{name,exact:true});
const title=name=>page.getByTitle(name,{exact:true});
async function nameTimer(id,name,colorName){
  // On the CI Mac the usable window may be narrower than 1040 CSS pixels.
  // Folio deliberately hides the inspector at that width. Use the actual
  // exposed toolbar command, not a DOM override or an enlarged test viewport.
  const sidebar=page.locator(".inspector");
  if(!await sidebar.isVisible()){
    await title("Seitenleiste einblenden").click();
    await sidebar.waitFor({state:"visible"});
  }
  // Match the already passing native timer test: click the display, not a
  // transport button or resize edge, then verify the real selection.
  await clock(id).click({position:{x:12,y:12}});
  await page.waitForFunction(id=>document.querySelector('.paper [data-item="'+id+'"]')?.classList.contains("selected"),id);
  const field=sidebar.getByRole("textbox",{name:"Timername",exact:true});
  await field.fill(name);await field.press("Enter");
  await caption(id).getByText(name,{exact:true}).waitFor();
  if(colorName)await sidebar.getByRole("button",{name:"Farbe "+colorName,exact:true}).click();
}
async function snapshot(id){
  return object(id).evaluate(el=>({x:el.style.left,y:el.style.top,w:el.style.width,h:el.style.height}));
}
async function chooseDirectories(paths){
  await app.evaluate(({dialog},paths)=>{
    if(!globalThis.folioQualityOpenDialog)globalThis.folioQualityOpenDialog=dialog.showOpenDialog;
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[paths.shift()]});
  },paths);
}
async function restoreDialog(){
  await app.evaluate(({dialog})=>{if(globalThis.folioQualityOpenDialog){dialog.showOpenDialog=globalThis.folioQualityOpenDialog;delete globalThis.folioQualityOpenDialog;}});
}
async function lesson(){
  assert.ok(await page.evaluate(()=>window.folioFlushForClose()));
  return await page.evaluate(async(id)=>(await window.folioDesktop.project(id)).doc,d.id);
}
try{
  metrics.initialLaunchMs=await launch();
  metrics.initialMemoryMiB=await memory();
  metrics.initialViewport=await page.evaluate(()=>({width:innerWidth,height:innerHeight,inspectorVisible:!!document.querySelector(".inspector")}));
  console.log("Qualitätslauf Start:",JSON.stringify(metrics.initialViewport));
  const originalA=await snapshot("timer-a");
  assert.equal(await caption("timer-a").count(),0);
  await nameTimer("timer-a","Gruppe 1","Blau");
  await nameTimer("timer-b","Experiment B","Rot");
  assert.equal(await color("timer-a"),"rgb(36, 91, 176)");
  assert.equal(await color("timer-b"),"rgb(173, 55, 68)");
  assert.deepEqual(await snapshot("timer-a"),originalA);
  // Optional report links to the real affected slide and element.
  await title("Mehr").click();await btn("Unterrichtsbereitschaft prüfen").click();
  const review=page.getByRole("dialog",{name:"Unterrichtsbereitschaft",exact:true});
  const target=review.locator("[data-quality-finding=hint]").filter({hasText:"Folie 2 · 1 Text-/Tabellenelement"});
  await target.waitFor();
  await target.getByRole("button",{name:"Zur Folie 2 und Element",exact:true}).click();
  await object("small-text").waitFor();
  assert.ok(await object("small-text").evaluate(el=>el.classList.contains("selected")));
  await page.getByRole("navigation",{name:"Foliennavigation",exact:true}).getByRole("button",{name:"Folie 1",exact:true}).click();
  await object("timer-a").waitFor();
  // Check real visible navigation at two desktop window sizes, not a physical smartboard.
  metrics.windowSizes=[];
  for(const [w,h] of [[1000,650],[1350,850]]){
    await app.evaluate(({BrowserWindow},size)=>BrowserWindow.getAllWindows()[0].setContentSize(...size),[w,h]);
    await page.waitForTimeout(150);
    const layout=await page.evaluate(()=>{
      const b=document.querySelector(".present-btn").getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,presentReachable:b.left>=0&&b.top>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1};
    });
    assert.ok(layout.presentReachable,"Live-Start muss bei schmalem Fenster erreichbar sein");
    metrics.windowSizes.push(layout);
  }
  await btn("Live präsentieren").click();await page.locator(".studio.live").waitFor();
  await object("timer-a").getByTitle("Starten",{exact:true}).click();
  await object("timer-b").getByTitle("Starten",{exact:true}).click();
  await object("timer-a").getByTitle("Pausieren",{exact:true}).waitFor();
  await object("timer-b").getByTitle("Pausieren",{exact:true}).waitFor();
  await page.screenshot({path:join(evidence,"Qualitaet-01-zwei-Timer.png")});
  // Real repeated navigation while one timer stays global and continues.
  const before=await clock("timer-a").getAttribute("aria-label");
  const switches=process.env.FOLIO_LONG_SESSION==="1"?240:24;
  metrics.navigationMemoryMiB=[];
  for(let i=0;i<switches;i++){
    if(i%24===0)metrics.navigationMemoryMiB.push(await memory());
    const direction=i%12<6?"Nächste Folie":"Vorherige Folie";
    const old=await nav().locator(":scope>.live-slide-number").textContent(),start=performance.now();
    await nav().getByTitle(direction,{exact:true}).click();
    await page.waitForFunction(old=>document.querySelector(".live-navigation>.live-slide-number")?.textContent!==old,old);
    metrics.slideSwitchMs.push(Math.round(performance.now()-start));
    await object("timer-a").getByTitle("Pausieren",{exact:true}).waitFor();
    if(i===0)assert.equal(await object("timer-b").count(),0);
  }
  await object("timer-b").getByTitle("Pausieren",{exact:true}).waitFor();
  await page.waitForTimeout(1100);
  assert.notEqual(await clock("timer-a").getAttribute("aria-label"),before,"Globaler Countdown muss weiterlaufen");
  await object("timer-a").getByTitle("Pausieren",{exact:true}).click();
  await object("timer-a").getByTitle("Starten",{exact:true}).waitFor();
  assert.ok(await object("timer-b").getByTitle("Pausieren",{exact:true}).isVisible(),"Andere Uhr läuft unabhängig weiter");
  await object("timer-b").getByTitle("Pausieren",{exact:true}).click();
  // Repeated flüchtige image/PDF views, no adoption and no doc mutation.
  const image=await page.evaluate(()=>{
    const c=document.createElement("canvas");c.width=1800;c.height=1000;
    const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,1800,1000);
    ctx.font="70px Arial";ctx.fillStyle="#203629";ctx.fillText("Synthetisches Schülerergebnis",70,200);
    return c.toDataURL("image/png").split(",")[1];
  });
  const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica);
  for(let n=0;n<3;n++)pdf.addPage([600,800]).drawText("Testseite "+(n+1),{x:60,y:650,size:32,font});
  const pdfBytes=Buffer.from(await pdf.save());
  const files=[{name:"synthetisch.png",mimeType:"image/png",buffer:Buffer.from(image,"base64")},{name:"synthetisch.pdf",mimeType:"application/pdf",buffer:pdfBytes}];
  const initialCount=await count();
  metrics.previewMemoryBeforeMiB=await memory();
  for(let i=0;i<6;i++){
    const start=performance.now();
    await nav().getByTitle("Schülerergebnisse zeigen",{exact:true}).click();
    const modal=page.getByRole("dialog",{name:"Schülerergebnisse",exact:true});
    await modal.getByLabel("Schülerdateien",{exact:true}).setInputFiles([files[i%2]]);
    await modal.locator("[data-material-result]").waitFor();
    metrics.previewMs.push(Math.round(performance.now()-start));
    await modal.getByRole("button",{name:"Schließen",exact:true}).click();
    assert.equal(await count(),initialCount,"Flüchtige Ansicht darf Unterrichtsfolie nicht verändern");
  }
  metrics.previewMemoryAfterMiB=await memory();
  metrics.networkAttempts=await app.evaluate(()=>globalThis.folioBlockedNetwork);
  assert.equal(metrics.networkAttempts,0,"Lokaler Unterricht darf keine HTTP-Anfrage benötigen");
  await nav().getByTitle("Live-Präsentation beenden",{exact:true}).click();
  assert.equal(await page.getByRole("dialog",{name:"Live-Präsentation beenden",exact:true}).count(),0,"Reine Uhrzustände benötigen keine Speicherentscheidung");
  await page.locator(".studio.live").waitFor({state:"detached"});
  const flushStart=performance.now(),saved=await lesson();
  metrics.saveMs=Math.round(performance.now()-flushStart);
  const a=saved.slides[0].items.find(i=>i.id==="timer-a"),b=saved.slides[0].items.find(i=>i.id==="timer-b");
  assert.equal(a.timerName,"Gruppe 1");assert.equal(a.color,"#245bb0");
  assert.equal(b.timerName,"Experiment B");assert.equal(b.color,"#ad3744");
  assert.equal(a.seconds,600);assert.equal(b.seconds,900);
  await chooseDirectories([backup]);
  const copied=await page.evaluate(()=>window.folioDesktop.manage("backup"));
  await restoreDialog();assert.equal(typeof copied,"string");
  await chooseDirectories([copied,restore]);
  const restored=await page.evaluate(()=>window.folioDesktop.manage("restore"));
  await restoreDialog();assert.ok(restored.token);
  const entry=restored.workspace.entries.find(e=>e.doc.id===d.id);
  assert.deepEqual(entry.doc,saved,"Sicherung/Wiederherstellung muss die vollständige Präsentation erhalten");
  await page.evaluate(token=>window.folioDesktop.restored(token),restored.token);
  // Original old-format fixture is never rewritten by the backup copy.
  assert.equal(JSON.parse(await readFile(fixture,"utf8")).id,d.id);
  await app.close();app=undefined;
  metrics.restartMs=await launch();
  await caption("timer-a").getByText("Gruppe 1",{exact:true}).waitFor();
  await caption("timer-b").getByText("Experiment B",{exact:true}).waitFor();
  assert.deepEqual(await lesson(),saved);
  assert.equal(metrics.rendererErrors.length,0,metrics.rendererErrors.join("\n"));
  await page.screenshot({path:join(evidence,"Qualitaet-02-wiederhergestellt.png")});
  const sorted=[...metrics.slideSwitchMs].sort((a,b)=>a-b);
  metrics.slideSwitchP95Ms=sorted[Math.ceil(sorted.length*.95)-1];
  await writeFile(join(evidence,"Qualitaet-Messungen.json"),JSON.stringify(metrics,null,2));
  console.log("PASS: ältere Folio-Datei, zwei benannte/gefärbte Timer, Unterrichtsbereitschaft mit Ziel, Folienwechsel mit Zeit- und RAM-Messung, sechs Materialvorschauen, Offlineblockade, Sicherung und Wiederöffnung");
  console.log(JSON.stringify(metrics));
} catch(error){
  if(page)await page.screenshot({path:join(evidence,"Qualitaet-FEHLER.png"),timeout:5000}).catch(()=>{});
  await writeFile(join(evidence,"Qualitaet-Messungen.json"),JSON.stringify(metrics,null,2)).catch(()=>{});
  throw error;
} finally {
  if(app)await app.close().catch(()=>{});
  await rm(temp,{recursive:true,force:true});
}
