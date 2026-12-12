import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {statSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {createCanvas} from "@napi-rs/canvas";

// Native diagnostics only. Uses one synthetic PNG, never personal documents.
// Run accurate first on a cold machine if possible, then comparison variants.
// The first process invocation is not itself proof of a cold system cache.
assert.equal(process.platform,"darwin","OCR-Profiling muss unter macOS laufen.");
const bundle=process.argv[2];
assert.ok(bundle?.endsWith("/Folio.app"),"Pfad zur geprüften Folio.app angeben.");
const mode=process.argv[3]??"accurate",commands={accurate:"ocr-profile",fast:"ocr-profile-fast","fixed-languages":"ocr-profile-fixed-languages"};
assert.ok(Object.hasOwn(commands,mode),"Modus accurate, fast oder fixed-languages");
const helper=join(resolve(bundle),"Contents/Resources/folio-mac-image");
assert.ok(statSync(helper).isFile());
const rows=["Messung Licht","Pflanze A: 2,05 g","Versuchszeit: 30 s","Lösung: 0,05 %","Temperatur: 21,3 °C","Wasseraufnahme und Zellmembran"];
const canvas=createCanvas(1400,600),g=canvas.getContext("2d");
g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);
g.fillStyle="#17221c";g.font="44px Arial";rows.forEach((s,i)=>g.fillText(s,48,70+i*81));
const png=canvas.toBuffer("image/png");
const normalize=s=>s.normalize("NFC").replace(/\s+/gu," ").trim();
function distance(a,b){
  const aa=Array.from(a),bb=Array.from(b);let prev=bb.map((_,i)=>i+1);prev.unshift(0);
  for(let i=1;i<=aa.length;i++){const next=[i];for(let j=1;j<=bb.length;j++)next[j]=Math.min(next[j-1]+1,prev[j]+1,prev[j-1]+Number(aa[i-1]!==bb[j-1]));prev=next;}
  return prev[bb.length];
}
const measurements=[];
for(let n=0;n<3;n++){
  const start=performance.now(),run=spawnSync(helper,[commands[mode]],{input:png,encoding:"utf8",timeout:180000,maxBuffer:8*1024*1024});
  const elapsedMS=Math.round(performance.now()-start);
  assert.equal(run.status,0,"OCR-Hilfsprozess fehlerhaft oder Zeitlimit erreicht: "+mode);
  const marker=run.stderr.split("\n").find(s=>s.startsWith("FOLIO_OCR_TIMINGS "));
  assert.ok(marker,"Messwerte der OCR-Stufen fehlen");
  const stages=JSON.parse(marker.slice("FOLIO_OCR_TIMINGS ".length));
  for(const key of ["decodeMS","requestMS","languagesMS","visionMS","resultMS"])assert.ok(Number.isFinite(stages[key])&&stages[key]>=0,key);
  const result=JSON.parse(run.stdout);assert.ok(Array.isArray(result)&&result.every(s=>typeof s==="string"));
  const expected=normalize(rows.join(" ")),actual=normalize(result.join(" "));
  measurements.push({run:n+1,elapsedMS,stagesMS:stages,exactRows:rows.filter(s=>actual.includes(normalize(s))).length,totalRows:rows.length,characterErrors:distance(expected,actual),expectedCharacters:Array.from(expected).length});
}
console.log(JSON.stringify({mode,fixture:"synthetic-de-en-v1",note:"Erste Prozessausführung; Systemcache nicht automatisch zurückgesetzt.",measurements},null,2));
