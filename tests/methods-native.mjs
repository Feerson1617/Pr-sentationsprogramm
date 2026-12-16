import {createCanvas} from "@napi-rs/canvas";
import assert from "node:assert/strict";
import {mkdir,mkdtemp,realpath,rm,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {_electron} from "playwright-core";
import {blank,item,slide} from "../src/model.ts";
import {workshop,newCard} from "../src/workshop.ts";
import {nativeScreenshot} from "./native-screenshot.mjs";

const mode=process.argv[2]??"Wippe",base=process.env.FOLIO_APP,dir=join(process.env.RUNNER_TEMP,"Methoden");
assert.ok(base?.endsWith("/Folio.app"));
const tmp=await realpath(await mkdtemp(join(tmpdir(),"folio-methoden-"))),home=join(tmp,"home"),profile=join(tmp,"Profil"),root=join(tmp,"Dokumente","Folio-Materialbibliothek");
for(const folder of [dir,profile,root,join(home,"Library/Application Support")])await mkdir(folder,{recursive:true});
await writeFile(join(profile,"material.json"),JSON.stringify({root}));
const doc=blank("Gemeinsam abwägen");
doc.slides[0].name="Ergebnisse";
if(mode==="Stapel"){
 const b=workshop("balance");b.title="Welche Gründe überzeugen uns?";
 b.cards=Array.from({length:50},(_,i)=>({...newCard("Argument "+(i+1)+"\n"+["Kurze Wege","Platz zum Spielen und für Begegnung","Lärm in den Nachbarstraßen","Kosten","Sicherheit auf dem Schulweg"][i%5]),position:i%3===0?-.63:i%2?.63:.631,color:i%3?"#397658":"#3769ac"}));
 doc.slides[0].items=[item("workshop",{x:25,y:18,w:1230,h:684,workshop:b})];doc.version=3;
}
if(mode==="Lebendig"){
 for(let i=0;i<2;i++){
  const c=createCanvas(800,500),g=c.getContext("2d");
  g.fillStyle="#e3edeb";g.fillRect(0,0,800,500);g.fillStyle="#62987b";
  g.beginPath();g.moveTo(0,440);
  for(let x=0;x<=800;x+=10)g.lineTo(x,320-115*Math.sin(x/118+i*3)-45*Math.cos(x/44));
  g.lineTo(800,500);g.lineTo(0,500);g.fill();
  g.font="bold 44px Arial";g.fillStyle="#213c31";g.fillText(i?"Profil B":"Profil A",38,70);
  doc.media["profil"+i]=c.toDataURL("image/png");
  doc.slides[0].items.push(item("image",{asset:"profil"+i,id:"bild"+i,x:390+i*430,y:26,w:392,h:245}));
 }
 doc.slides[0].items.push(item("chart",{x:510,y:335,w:590,h:295,chart:{type:"line",numeric:false,xScale:"auto",data:[["Station","Temperatur (°C)"],["A","14"],["B","9"],["C","16"]]}}));
}
doc.slides.push(slide("Ausblick"));
await writeFile(join(root,"Unterricht.folio"),JSON.stringify(doc));
let app,p,cast=false;
const errors=[];
const paper=()=>p.locator(".paper");
const btn=(name,within=p)=>within.getByRole("button",{name,exact:true});
const title=(name,within=p)=>within.getByTitle(name,{exact:true});
const wait=ms=>p.waitForTimeout(ms);
async function shot(name){await wait(250);await nativeScreenshot(app,join(dir,name+".png"));}
async function start(){
 app=await _electron.launch({executablePath:join(base,"Contents/MacOS/Folio"),args:["--user-data-dir="+profile,"--use-fake-device-for-media-stream"],env:{...process.env,HOME:home,CFFIXED_USER_HOME:home,FOLIO_TEST_DOCUMENTS:join(tmp,"Dokumente")}});
 p=await app.firstWindow();p.setDefaultTimeout(4500);p.on("pageerror",e=>errors.push(e.message));
 await paper().waitFor();
 assert.equal(await app.evaluate(({app})=>app.getPath("userData")),profile);
 assert.equal(await p.evaluate(async()=>(await window.folioDesktop.open()).path),root);
}
async function live(){await btn("Live präsentieren").click();await p.locator(".live-navigation").waitFor();await wait(450)}
async function insert(id,next=false){
 const methods=p.locator(".method-koffer");
 if(!await methods.isVisible())await title("Seitenleiste einblenden").click();
 if(await methods.getAttribute("open")===null)await methods.locator("summary").click();
 const method=methods.locator('[data-method="'+id+'"]');
 await method.scrollIntoViewIfNeeded();
 if(id==="balance")await shot("Koffer");
 await method.locator("button").nth(+next).click();
}
async function read(){
 assert.ok(await p.evaluate(()=>window.folioFlushForClose()));
 return p.evaluate(async id=>(await window.folioDesktop.project(id)).doc,doc.id);
}
async function drag(el,x,y,touch=false,steps=22){
 const r=await el.boundingBox(),sx=r.x+r.width/2,sy=r.y+r.height/2;
 if(touch){
 const c=await p.context().newCDPSession(p);
 const send=(type,x,y)=>c.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y,id:1}]});
 await send("touchStart",sx,sy);
 for(let i=1;i<=steps;i++)await send("touchMove",sx+(x-sx)*i/steps,sy+(y-sy)*i/steps);
 await send("touchEnd");await c.detach();
 }else{
 await p.mouse.move(sx,sy);await p.mouse.down();await p.mouse.move(x,y,{steps});await p.mouse.up();
 }
 await wait(140);
}
async function add(text){
 await paper().locator(".add-work-card").click();
 await p.getByLabel("Kartentext",{exact:true}).fill(text);
 await btn("Fertig",p.locator(".method-popup")).click();
}
async function balance(){
 const board=paper().locator(".card-board");
 const cards=board.locator(".work-card");
 if(mode==="Stapel"){
 await live();await shot("Stapel-50");
 const page=board.locator(".method-pages span").first(),initial=await page.innerText();
 await title("Stapel weiter").click();assert.notEqual(initial,await page.innerText());await shot("Stapel-weiter");
 const mid=cards.nth(2),r=await board.boundingBox();
 const start=performance.now();await drag(mid,r.x+r.width*.19,r.y+r.height*.5,true,42);
 console.log("50 Karten, 42 Touch-Schritte inkl. Wartezeit (ms)",Math.round(performance.now()-start));
 await shot("Stapel-Entnahme");return;
 }
 await insert("balance");
 await board.getByLabel("Leitfrage").fill("Eine autofreie Schulstraße?");
 await add("Mehr Platz für Fußgänger");
 await add("Längere Lieferwege");
 const r=await board.boundingBox();
 assert.ok(await board.evaluate(b=>Math.abs(b.firstChild.getBoundingClientRect().width-b.getBoundingClientRect().width)<1));
 await drag(cards.first(),r.x+r.width*.15,r.y+r.height*.54);
 assert.ok(Number(await cards.first().getAttribute("data-position"))<0);
 await shot("Wippe-Editor");
 const saved=await read();assert.equal(saved.slides[0].items[0].workshop.cards.length,2);
 await live();
 const a=await board.boundingBox();
 await drag(cards.nth(1),a.x+a.width*.71,a.y+a.height*.6,true);
 assert.ok(Number(await cards.nth(1).getAttribute("data-position"))>0);
 await add("Weniger Lärm vor den Klassenräumen");
 await drag(cards.last(),a.x+a.width*.15,a.y+a.height*.6);
 await shot("Wippe-Live");
 await drag(cards.last(),a.x+a.width*.64,a.y+a.height*.6,false,42);
 await shot("Wippe-Neigung");
 await cards.last().click();await title("Fett",p.locator(".method-popup")).click();await btn("Duplizieren").click();
 assert.equal(await cards.count(),4);
 await paper().focus();await p.keyboard.press("Meta+z");await wait(250);assert.equal(await cards.count(),3);
 await p.keyboard.press("Meta+Shift+z");await wait(200);assert.equal(await cards.count(),4);
}
async function living(){
 const pic=paper().locator('[data-item="bild0"]');
 const menu=async el=>{await el.click({button:"right",position:{x:26,y:28}});return p.getByRole("menu",{name:"Kontextmenü"})};
 await paper().focus();await p.keyboard.press("Meta+a");
 await btn("In lebendige Methode umwandeln",await menu(pic)).click();
 const dock=paper().locator(".living-dock");await dock.waitFor();
 const state=(await read()).slides[0];assert.equal(state.items.filter(i=>i.living).length,3);
 await btn("Aussage",dock).click();
 const field=paper().locator('[contenteditable="true"]');await field.fill("Hier steigt das Gelände an.");
 await p.keyboard.press("Escape");await wait(160);
 const card=paper().locator('[data-kind="shape"]:not([data-line])').first();
 await btn("Punkt oder Bereich zuordnen",await menu(card)).click();
 const r=await pic.boundingBox();
 await p.mouse.move(r.x+r.width*.5,r.y+r.height*.28);await p.mouse.down();
 await p.mouse.move(r.x+r.width*.78,r.y+r.height*.82,{steps:10});await p.mouse.up();
 const mark=paper().locator(".reference-mark>div>div");await mark.waitFor();await shot("Lebendig-Zuordnung");
 const before=await mark.boundingBox();
 await drag(pic,r.x+r.width/2+45,r.y+r.height/2+30);
 assert.ok((await mark.boundingBox()).x>before.x+20);
 await title("Gesamte Methode auswählen",dock).click();
 await shot("Lebendig-Gesamt");
 await paper().focus();await p.keyboard.press("Meta+d");await wait(350);
 const copies=(await read()).slides[0].items;
 assert.equal(copies.length,12);
 const second=copies.slice(6);assert.ok(second.find(i=>i.connection).connection.ends.every(e=>second.some(i=>i.id===e.target)));
 await p.keyboard.press("Meta+z");await wait(200);
 await live();await shot("Lebendig-Live");
 const b=await pic.boundingBox();
 await drag(pic,b.x+b.width/2-34,b.y+b.height/2+48,true);
 await shot("Lebendig-Verschoben");
}
try{
 await start();
 if(process.env.FOLIO_DEMO){await p.screencast.start({path:join(dir,mode+".webm"),size:{width:1100,height:710}});cast=true;}
 if(mode==="Lebendig")await living();else await balance();
 assert.deepEqual(errors,[]);console.log("PASS",mode);
}catch(e){console.error(errors);if(p)await shot(mode+"-Fehler").catch(()=>{});throw e}
finally{if(cast)await p.screencast.stop().catch(()=>{});await app?.close();await rm(tmp,{recursive:true,force:true})}
