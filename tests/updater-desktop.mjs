import assert from "node:assert/strict";
import { _electron } from "playwright-core";
import { mkdtemp, mkdir, writeFile, rm, readFile, readdir, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";

const [testBundle, productBundle, outfile] = process.argv.slice(2);
const temp = await realpath(await mkdtemp(join(tmpdir(), "folio-kanal-abnahme-")));
const home = join(temp, "Benutzer"), prodProfile = join(temp, "Altprofil"), prodMaterial = join(temp, "Altmaterial");
const decoy = join(temp, "Kommandozeilenprofil");
const prodCopy = join(temp, "Folio.app");
const dedicated = join(home, "Library/Application Support/FolioTest-Profil");
for (const path of [prodProfile, prodMaterial, decoy, join(home,"Library/Application Support")])
  await mkdir(path,{recursive:true});
await writeFile(join(prodProfile,"material.json"),JSON.stringify({root:prodMaterial}));
const file = join(prodMaterial,"Nur-Altfassung.folio");
const doc = {version:2,id:"prod-marker",name:"Nur Altfassung",width:1280,height:720,media:{},slides:[{id:"s",name:"",notes:"",bg:"#fff",items:[]}]};
await writeFile(file,JSON.stringify(doc));
execFileSync("/usr/bin/ditto",[resolve(productBundle),prodCopy]);
const env={...process.env,HOME:home,CFFIXED_USER_HOME:home,FOLIO_TEST_DOCUMENTS:prodMaterial};
const apps=[];
try{
  const open=async(bundle,binary,profile)=>{
    const app=await _electron.launch({executablePath:join(bundle,"Contents/MacOS",binary),args:["--user-data-dir="+profile],env});
    apps.push(app);
    const page=await app.firstWindow();
    await page.locator(".paper").waitFor();
    return {app,page};
  };
  const pathInfo = (app)=>app.evaluate(({app})=>({name:app.getName(),root:app.getPath("userData"),session:app.getPath("sessionData")}));
  const probe = (page)=>page.evaluate(async()=> {
    const {path,workspace}=await window.folioDesktop.open();
    const actions = {};
    for(const action of ["open","restore"]){
      try{await window.folioDesktop.manage(action);actions[action]="erlaubt";}
      catch(e){actions[action]=e.message;}
    }
    return {path,names:workspace.entries.map(e=>e.doc.name),actions};
  });
  const test = await open(resolve(testBundle),"FolioTest",decoy);
  const identity=await pathInfo(test.app);
  console.log("Test-Profil:",identity);
  assert.equal(identity.name,"FolioTest");
  assert.equal(identity.root,dedicated);
  assert.equal(identity.session,dedicated);
  const testLib=await probe(test.page);
  assert.equal(testLib.path,join(dedicated,"Materialbibliothek"));
  assert.ok(testLib.names.every((name)=>name!=="Nur Altfassung"));
  assert.match(testLib.actions.open,/feste, getrennte Testbibliothek/);
  assert.match(testLib.actions.restore,/feste, getrennte Testbibliothek/);
  assert.deepEqual(await readdir(decoy),[]);
  const prod=await open(prodCopy,"Folio",prodProfile);
  const prodInfo=await pathInfo(prod.app);
  assert.equal(prodInfo.root,prodProfile);
  const liveProd=await prod.page.evaluate(async()=>{const r=await window.folioDesktop.open();return {path:r.path,names:r.workspace.entries.map(x=>x.doc.name)};});
  assert.equal(liveProd.path,prodMaterial);
  assert.ok(liveProd.names.includes("Nur Altfassung"));
  console.log("Beide nativen Prozesse gleichzeitig. Getrennte userData-, sessionData- und Materialpfade. Fremde Settings und --user-data-dir von FolioTest ignoriert.");
  assert.deepEqual(JSON.parse(await readFile(file)),doc);
  await test.page.getByRole("button",{name:"Live präsentieren",exact:true}).click();
  await test.page.locator(".studio.live").waitFor();
  await test.page.getByTitle("Werkzeuge einblenden",{exact:true}).click();
  for(const [width,height] of [[1280,720],[900,620]]){
    await test.page.setViewportSize({width,height});
    const palette=test.page.locator(".live .live-insert-panel");
    await palette.getByRole("toolbar",{name:"Element einfügen"}).waitFor();
    assert.equal(await test.page.locator(".live .inspector").count(),0);
    const box=await palette.evaluate(el=>{
      const a=el.getBoundingClientRect(),b=el.offsetParent.getBoundingClientRect();
      return {right:b.right-a.right,bottom:b.bottom-a.bottom,top:a.top,h:a.height};
    });
    assert.ok(Math.abs(box.right)<2);
    assert.ok(Math.abs(box.bottom-60)<2);
    assert.ok(box.top>=0 && box.h<=Math.min(height*.65,height-65)+1);
    console.log("Live-Einfügepalette",width,height,box);
  }
  if(outfile) await test.page.screenshot({path:outfile});
  assert.ok(await test.page.evaluate(()=>window.folioFlushForClose()));
  await test.app.close();apps.shift();
  const next=await open(resolve(testBundle),"FolioTest",decoy);
  assert.deepEqual(await pathInfo(next.app),identity);
  assert.equal(await next.page.locator(".studio.live").count(),1);
  console.log("Separates Testprofil behält Live-Sitzung nach Neustart.");
} finally {
  for(const app of apps.reverse()) await app.close().catch(()=>{});
  await rm(temp,{recursive:true,force:true});
}
