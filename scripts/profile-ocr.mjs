import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {statSync} from "node:fs";
import {join,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {createCanvas} from "@napi-rs/canvas";
import {createHash} from "node:crypto";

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
const worksheet=process.argv[4]==="worksheet";
const rows=worksheet?[
  "Arbeitsblatt: Wärme und Verdunstung",
  "Vergleiche die Messwerte für beide Gefäße.",
  "1. Bestimme die Änderung der Masse in Prozent.",
  "Probe A: 2000 mg → 2001 mg",
  "Probe B: 12,25 g → 11,85 g",
  "2. Begründe den Unterschied mit eigenen Worten.",
  "Temperatur außen: −2,5 °C",
  "Temperatur innen: 21,3 °C",
  "Fläche: 36 cm²",
  "Messdauer: 1,5 h",
  "Relative Änderung: 0,05 %",
  "Kontrollwert: 0,000017 kg",
  "3. Prüfe, ob die Ergebnisse zu deiner Vermutung passen.",
]:["Messung Licht","Pflanze A: 2,05 g","Versuchszeit: 30 s","Lösung: 0,05 %","Temperatur: 21,3 °C","Wasseraufnahme und Zellmembran"];
const canvas=createCanvas(1400,worksheet?1040:600),g=canvas.getContext("2d");
g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);
if(worksheet){
  g.translate(32,10);g.rotate(.012);
  rows.forEach((s,i)=>{
    const y=60+i*74;
    g.fillStyle=i===0?"#23523e":"#202524";
    g.font=i===0?"bold 40px Arial":i===1||/^\d\./.test(s)?"31px Georgia":"26px Arial";
    g.fillText(s, i<2||/^\d\./.test(s)?10:56,y);
    if(i===0||i===4||i===11){g.fillStyle="#adbdb5";g.fillRect(10,y+18,1250,2);}
  });
}else{
  g.fillStyle="#17221c";g.font="44px Arial";rows.forEach((s,i)=>g.fillText(s,48,70+i*81));
}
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
  const exactRows=rows.filter(s=>actual.includes(normalize(s))).length;
  const orderedRows=rows.filter((s,i)=>normalize(result[i]??"")===normalize(s)).length;
  const quantities=s=>s.match(/[−-]?\d+(?:,\d+)?\s*(?:mg|kg|g|°C|cm²|h|s|%)/gu)??[];
  measurements.push({run:n+1,elapsedMS,stagesMS:stages,exactRows,orderedRows,totalRows:rows.length,
    differences:rows.flatMap((s,i)=>normalize(result[i]??"")===normalize(s)?[]:[{line:i+1,expected:s,actual:result[i]??""}]),
    quantitiesMatch:JSON.stringify(quantities(actual))===JSON.stringify(quantities(expected)),
    characterErrors:distance(expected,actual),expectedCharacters:Array.from(expected).length});
}
console.log(JSON.stringify({mode,fixture:worksheet?"synthetic-worksheet-de-v1":"synthetic-de-en-v1",
  pngSHA256:createHash("sha256").update(png).digest("hex"),
  note:"Je Durchgang ein neuer Hilfsprozess. Systemcache nicht zurückgesetzt.",measurements},null,2));
