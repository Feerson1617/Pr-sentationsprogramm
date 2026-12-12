import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
async function widget(name,ids,initial={},hash=""){
  const html=await readFile(new URL("../public/unterricht/"+name+".html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/<script[^>]+src=|https?:\/\/|localStorage|sessionStorage|fetch\(|getUserMedia/);
  const elements=Object.fromEntries([...ids,"accent","sound","form0","form1","form2","planHint","readyPlan","editPlan"].map(id=>[id,{value:initial[id]||"",textContent:"",hidden:false,disabled:false,click(){this.onclick?.()}}]));
  let now=0;
  vm.runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{document:{getElementById:id=>elements[id],documentElement:{style:{setProperty(){}}}},location:{hash},performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame(){},setInterval:()=>1,clearInterval(){},Date:{now:()=>now}});
  return {elements,setNow:n=>{now=n}};
}
test("stopwatch start/pause/reset",async()=>{const {elements:e,setNow}=await widget("stoppuhr",["time","start","reset"]);e.start.click();setNow(12500);e.start.click();assert.equal(e.time.textContent,"00:12.5");e.reset.click();assert.equal(e.time.textContent,"00:00.0")});
test("groups: no duplicate draw until reset; balanced group sizes; clear names",async()=>{const {elements:e}=await widget("gruppen",["names","size","result","notice","draw","group","again","clear"],{names:"A\nB\nC\nD\nE",size:"2"});const drawn=[];for(let i=0;i<5;i++){e.draw.click();drawn.push(e.result.textContent)}assert.equal(new Set(drawn).size,5);e.draw.click();assert.match(e.notice.textContent,/Alle Namen/);e.group.click();const groups=e.result.textContent.split("\n").map(line=>line.split(": ")[1].split(", "));assert.deepEqual(groups.map(g=>g.length).sort(),[1,2,2]);e.clear.click();assert.equal(e.names.value,"");assert.equal(e.result.textContent,"")});
test("phase transitions require deliberate advance",async()=>{const {elements:e,setNow}=await widget("arbeitsphasen",["p0","p1","p2","m0","m1","m2","settings","phase","time","progress","start","next","reset","notice"],{p0:"A",p1:"B",p2:"",m0:"1",m1:"2",m2:"5",form1:"Plenum"});e.start.click();setNow(60000);e.start.click();assert.match(e.phase.textContent,/A/);e.next.click();assert.match(e.phase.textContent,/B · Plenum/);assert.equal(e.time.textContent,"02:00");e.reset.click();assert.equal(e.settings.hidden,false)});

test("Prepared phase data is validated, applied before start, and never starts a clock automatically",async()=>{
  const plan={version:1,phases:[{name:"Messen",minutes:7,form:"Partnerarbeit"},{name:"Sichern",minutes:4,form:"Plenum"}],color:"#245bb0",sound:false};
  const ids=["p0","p1","p2","m0","m1","m2","settings","phase","time","progress","start","next","reset","notice"];
  const hash="#folio-phase="+encodeURIComponent(JSON.stringify(plan));
  const {elements:e,setNow}=await widget("arbeitsphasen",ids,{},hash);
  assert.equal(e.p0.value,"Messen");assert.equal(e.m0.value,"7");assert.equal(e.form0.value,"Partnerarbeit");assert.equal(e.p2.value,"");
  assert.equal(e.accent.value,"#245bb0");assert.equal(e.sound.checked,false);assert.equal(e.settings.hidden,true);
  assert.equal(e.time.textContent,"07:00");assert.match(e.readyPlan.textContent,/Sichern · Plenum · 4 min/);setNow(5000);assert.equal(e.time.textContent,"07:00");
  e.editPlan.click();assert.equal(e.settings.hidden,false);e.editPlan.click();assert.equal(e.settings.hidden,true);setNow(0);
  e.start.click();assert.equal(e.phase.textContent,"1/2 · Messen · Partnerarbeit");assert.equal(e.time.textContent,"07:00");
  setNow(420000);e.start.click();assert.equal(e.start.disabled,true);assert.match(e.notice.textContent,/Zeit abgelaufen/);
  e.next.click();assert.equal(e.time.textContent,"04:00");assert.equal(e.start.textContent,"Start");
  e.reset.click();assert.equal(e.settings.hidden,true);assert.equal(e.p0.value,"Messen");assert.equal(e.time.textContent,"07:00");
  const invalid=await widget("arbeitsphasen",ids,{},"#folio-phase="+encodeURIComponent(JSON.stringify({...plan,phases:[{name:"",minutes:0,form:"Plenum"}]})));
  assert.equal(invalid.elements.start.disabled,true);assert.match(invalid.elements.notice.textContent,/konnte nicht gelesen/);
  invalid.elements.start.click();invalid.elements.reset.click();assert.equal(invalid.elements.start.disabled,true);
});
