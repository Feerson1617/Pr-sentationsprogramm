import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { exerciseValueSquare } from "./value-square-ui.mjs";
const port=4137,dir=process.env.FOLIO_EVIDENCE_ROOT||"evidence-wertequadrat-browser";
await mkdir(dir,{recursive:true});
const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],{stdio:"inherit"});
let browser;
try{
  let ready=false;
  for(let i=0;i<80;i++){
    if(server.exitCode!==null)throw Error("Vite beendet");
    try{if((await fetch("http://127.0.0.1:"+port)).ok){ready=true;break;}}catch{}
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  assert.ok(ready);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
  const context=await browser.newContext({viewport:{width:Number(process.env.FOLIO_VIEW_WIDTH)||1440,height:Number(process.env.FOLIO_VIEW_HEIGHT)||900},hasTouch:true});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(7500);
  page.on("pageerror",error=>errors.push(String(error)));
  await page.goto("http://127.0.0.1:"+port);
  await page.locator('[data-mode="editor"]').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const methods=page.locator('.method-koffer[data-insert-group="methods"]');
  if(await page.getByTitle("Seitenleiste einblenden",{exact:true}).isVisible())
    await page.getByTitle("Seitenleiste einblenden",{exact:true}).click();
  await methods.waitFor();
  assert.equal(await methods.getAttribute("open"),null);
  assert.equal(await page.locator(".live-primary-tools button.tool").count(),6);
  await methods.locator("summary").click();
  await methods.getByTitle("Wertequadrat einfügen",{exact:true}).click();
  const editorBoard=page.locator(".paper [data-value-board]");
  await editorBoard.waitFor();
  assert.equal(await page.locator('.paper [data-kind="valueLegend"]').count(),1);
  await page.screenshot({path:dir+"/Methodenkoffer-Editor.png"});
  await page.locator(".paper").focus();await page.keyboard.press("Control+z");
  await editorBoard.waitFor({state:"detached"});
  await methods.locator("summary").click();
  assert.equal(await methods.getAttribute("open"),null);
  await page.getByRole("button",{name:"Live präsentieren",exact:true}).click();
  const nav=page.locator(".live-navigation");
  await nav.getByTitle("Werkzeuge einblenden",{exact:true}).click();
  await nav.getByTitle("Neue Folie",{exact:true}).click();
  await exerciseValueSquare(page,n=>page.screenshot({path:dir+"/"+n+".png"}),(x,y)=>page.touchscreen.tap(x,y));
  assert.deepEqual(errors,[]);
  console.log("PASS Wertequadrat: reale Chromium-Touch- und Mauseingaben, 12 Gruppen, Farb-/Legenden-Synchronisierung, Schraffur, Undo, Folienwechsel.");
}finally{
  await browser?.close();
  server.kill();
}
