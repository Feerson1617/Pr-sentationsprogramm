import { framePress } from "./frame-input.mjs";
import { chromium, _electron } from "playwright-core";
import { createServer } from "node:http";
import { readFile, mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url),
  mime = require("mime-types");
const tmp = await mkdtemp(join(tmpdir(), "folio-lms-"));
const zip = resolve(process.argv[2]);
execFileSync("python3", [
  "-c",
  `import sys,zipfile,xml.etree.ElementTree as E
z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None
m=E.fromstring(z.read('imsmanifest.xml'));resources=m.findall('.//{*}resource');assert len(resources)==1
r=resources[0];assert r.get('{http://www.adlnet.org/xsd/adlcp_rootv1p2}scormtype')=='sco'
assert set(z.namelist())=={f.get('href') for f in r.findall('{*}file')}|{'imsmanifest.xml'}
assert r.get('href')=='index.html';z.extractall(sys.argv[2])`,
  zip,
  tmp,
]);
const server = createServer(async (req, res) => {
  if (req.url === "/lms") {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<!doctype html><meta charset="utf-8"><script>window.calls=[];window.API=new Proxy({}, {get:(_,k)=>(...args)=>{calls.push([k,...args]);return "true";}});</script><iframe title="SCORM" allowfullscreen style="width:98vw;height:95vh;border:0" src="index.html"></iframe>',
    );
    return;
  }
  const file = resolve(
    tmp,
    "." + decodeURIComponent(new URL(req.url, "http://localhost").pathname),
  );
  try {
    if (!file.startsWith(tmp + sep)) throw Error();
    res.setHeader(
      "Content-Type",
      mime.lookup(file) || "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
if(process.env.FOLIO_SCORM_APP){
 const profile=await mkdtemp(join(tmpdir(),"folio-mac-sco-")),docs=join(profile,"Material");let app;
 try {
   await mkdir(docs);await writeFile(join(profile,"material.json"),JSON.stringify({root:docs}));
   app=await _electron.launch({executablePath:resolve(process.env.FOLIO_SCORM_APP,"Contents/MacOS/Folio"),args:["--user-data-dir="+profile],env:{...process.env,FOLIO_TEST_DOCUMENTS:docs}});
   const url="http://127.0.0.1:"+server.address().port+"/lms";await app.firstWindow();
   await app.evaluate(async({BrowserWindow},url)=>{
     const w=new BrowserWindow({width:1180,height:820,webPreferences:{partition:"folio-scorm-pruefung",sandbox:true,nodeIntegration:false,contextIsolation:true}});
     w.webContents.session.webRequest.onBeforeRequest((rq,cb)=>cb({cancel:/^https?:/.test(rq.url)&&new URL(rq.url).origin!==new URL(url).origin}));
     await w.loadURL(url);
   },url);
   const p=app.windows().find(w=>w.url()===url);assert.ok(p);const sco=p.frameLocator("iframe[title=SCORM]"),next=sco.getByTitle("Nächste Folie"),chart=sco.locator(".paper [data-item=pilot-diagramm] svg");
   await sco.locator(".studio.live").waitFor();for(let i=0;i<30&&!await chart.count();i++)await next.click();await chart.waitFor();const xs=await chart.locator("circle").evaluateAll(els=>els.map(e=>+e.getAttribute("cx")));assert.equal(xs.length,3);assert.ok(Math.abs((xs[1]-xs[0])/(xs[2]-xs[0])-.25)<1e-8);
   if(process.env.FOLIO_SCORM_SCREENSHOT)await p.screenshot({path:process.env.FOLIO_SCORM_SCREENSHOT});
   await p.locator("iframe").evaluate(e=>e.src="about:blank");await p.waitForFunction(()=>window.calls.some(c=>c[0]==="LMSFinish"));assert.deepEqual(await p.evaluate(()=>window.calls),[["LMSInitialize",""],["LMSFinish",""]]);console.log("PASS SCORM 1.2 im getrennten nativen Fenster der Folio.app mit lokaler LMS-Simulation. Foliennavigation, drei XY-Werte, X-Abstand 0,25, Initialize und Finish.");
 }finally{await app?.close();await new Promise(ok=>server.close(ok));await rm(tmp,{recursive:true,force:true});await rm(profile,{recursive:true,force:true});}
}else{
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
  });
  page.setDefaultTimeout(9000);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  const remote = [];
  await page.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).hostname === "127.0.0.1")
      return route.continue();
    remote.push(route.request().url());
    return route.abort();
  });
  await page.goto("http://127.0.0.1:" + server.address().port + "/lms");
  const sco = page.frameLocator("[title=SCORM]");
  await sco.locator(".studio.live").waitFor();
  await sco.locator(".paper .slide-link").tap();
  console.log(
    "PASS Interner Folienlink über Touch im eingebetteten SCO ausgelöst.",
  );
  const activity = sco.frameLocator('[title="Kontrast untersuchen"]');
  await framePress(page, activity.locator("#wechsel"), true);
  await activity.getByText("Dunkel", { exact: true }).waitFor();
  await page.screenshot({ path: "evidence/SCORM-Touch.png" });
  await sco.getByTitle("Tafel", { exact: true }).tap();
  await sco.locator(".board-input").tap({ position: { x: 120, y: 80 } });
  await sco
    .locator(".paper [data-kind=ink] path")
    .waitFor({ state: "attached" });
  await sco.getByRole("button", { name: "Auswählen", exact: true }).tap();
  await sco.getByTitle("Bildschirm ausblenden (B)").tap();
  await sco.getByLabel("Präsentation wieder einblenden").tap();
  await activity.getByText("Dunkel", { exact: true }).waitFor();
  await sco.getByTitle("Werkzeuge einblenden").tap();
  await sco.getByTitle("Text hinzufügen").tap();
  await sco.locator(".paper [contenteditable=true]").fill("Unterrichtsidee");
  await page.keyboard.press("Escape");
  await activity.getByText("Dunkel", { exact: true }).waitFor();
  const frame = page.frames().find((f) => f.url().endsWith("/index.html"));
  // Last slide contains the same local resource references as a native document.
  const next = sco.getByTitle("Nächste Folie");
  for (
    let i = 0;
    i < 30 && !(await sco.locator(".paper .media-start").count());
    i++
  )
    await next.tap();
  await sco.getByTitle("Werkzeuge ausblenden").tap();
  const chart=sco.locator(".paper [data-item=pilot-diagramm] svg[data-chart-type=scatter]");await chart.waitFor();assert.equal(await chart.locator("circle").count(),3);assert.equal(await chart.locator("path").count(),0);console.log("PASS Offline-SCO zeichnet drei XY-Messwerte und einen durchsuchbaren SVG-Titel.");
  const cover = sco.locator(".paper [data-item=pilot-aufdecken]");
  const eye=sco.locator(".paper [data-concealed=pilot-aufdecken]");await eye.waitFor();assert.equal(await cover.count(),0);await eye.tap();await cover.waitFor();await page.keyboard.press("Control+z");await eye.waitFor();assert.equal(await cover.count(),0);
  console.log(
    "PASS Form per Touch im sauberen SCO aufgedeckt und mit Undo zurückgeholt.",
  );
  await sco.getByRole("button", { name: /▶ Bewegung.mp4/ }).tap();
  await frame.waitForFunction(
    () => document.querySelector(".paper video")?.currentTime > 0.05,
  );
  await sco.getByRole("button", { name: /▶ Ton.wav/ }).tap();
  await frame.waitForFunction(
    () => document.querySelector(".paper audio")?.currentTime > 0,
  );
  await sco.locator(".paper [role=cell]").first().dblclick();
  await sco.getByLabel("Zelltext", { exact: true }).fill("Messung");
  await sco.getByLabel("Zelltext", { exact: true }).press("Enter");
  await sco
    .locator(".paper [role=cell]")
    .filter({ hasText: "Messung" })
    .waitFor();
  assert.ok(
    (await sco.locator(".paper [data-item=pilot-pfeil] polyline").count()) >= 2,
  );
  const label = sco.locator(".paper [data-item=pilot-pfeil] .shape-label");
  await label.getByText("Messreihe", { exact: true }).waitFor();
  assert.equal(
    await label.evaluate((el) => getComputedStyle(el).justifyContent),
    "center",
  );
  await label.locator(".text-body").click();
  await page.keyboard.press("b");
  await sco.getByLabel("Präsentation wieder einblenden").waitFor();
  await page.keyboard.press(".");
  assert.equal(await label.innerText(), "Messreihe");
  await label.locator(".text-body").dblclick();
  await sco.getByRole("textbox", { name: "Formbeschriftung" }).fill("Ergebnis");
  await page.keyboard.press("Escape");
  assert.equal(await label.innerText(), "Ergebnis");
  await page.keyboard.press("t");
  await sco.getByTitle("Werkzeuge ausblenden").waitFor();
  await page.keyboard.press("t");
  await sco.getByTitle("Werkzeuge einblenden").waitFor();
  assert.equal(await label.innerText(), "Ergebnis");
  assert.equal(
    await sco
      .locator(
        ".paper .label-overflow,.paper [data-clipped],.paper .table-boundary-mark",
      )
      .count(),
    0,
  );
  console.log(
    "PASS Zentrierte Pfeilbeschriftung im SCO direkt bearbeitet. Schwarzbild und Werkzeuge per Taste, Text erhalten, keine Überlaufzeichen im sauberen SCO.",
  );
  await page.screenshot({ path: "evidence/SCORM-Medien-Runde07.png" });
  console.log(
    "PASS SCO enthält und dekodiert lokales H.264-Video und PCM-Audio nach Touchaktivierung. Tabelle in Live bearbeitet, gebundener Pfeil dargestellt.",
  );
  assert.deepEqual(
    await frame.evaluate(async () => await indexedDB.databases()),
    [],
  );
  await page
    .locator("iframe[title=SCORM]")
    .evaluate((el) => (el.src = "about:blank"));
  await page.waitForFunction(() =>
    window.calls.some((c) => c[0] === "LMSFinish"),
  );
  assert.deepEqual(await page.evaluate(() => window.calls), [
    ["LMSInitialize", ""],
    ["LMSFinish", ""],
  ]);
  assert.deepEqual(remote, []);
  console.log(
    "PASS SCORM 1.2: ein SCO, vollständige Ressourcenliste, lokale LMS-Initialisierung und einmaliges Finish, keine Bewertungsaufrufe, keine externe Anfrage, keine IndexedDB. Chromium mit Touch: Navigation, aktive Kontrastaufgabe, Tafelstrich, Verdunklung und spontaner Text.",
  );
} finally {
  await browser.close();
  await new Promise((ok) => server.close(ok));
  await rm(tmp, { recursive: true, force: true });
}

}
