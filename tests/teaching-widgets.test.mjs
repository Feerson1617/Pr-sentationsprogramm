import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
async function widget(name,ids,initial={}){
  const html=await readFile(new URL("../public/unterricht/"+name+".html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/<script[^>]+src=|https?:\/\/|localStorage|sessionStorage|fetch\(|getUserMedia/);
  const elements=Object.fromEntries([...ids,"accent","sound","form0","form1","form2"].map(id=>[id,{value:initial[id]||"",textContent:"",hidden:false,disabled:false,click(){this.onclick?.()}}]));
  let now=0;
  vm.runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1],{document:{getElementById:id=>elements[id]},performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame(){},setInterval:()=>1,clearInterval(){},Date:{now:()=>now}});
  return {elements,setNow:n=>{now=n}};
}
test("stopwatch start/pause/reset",async()=>{const {elements:e,setNow}=await widget("stoppuhr",["time","start","reset"]);e.start.click();setNow(12500);e.start.click();assert.equal(e.time.textContent,"00:12.5");e.reset.click();assert.equal(e.time.textContent,"00:00.0")});
test("groups: no duplicate draw until reset; balanced group sizes; clear names",async()=>{const {elements:e}=await widget("gruppen",["names","size","result","notice","draw","group","again","clear"],{names:"A\nB\nC\nD\nE",size:"2"});const drawn=[];for(let i=0;i<5;i++){e.draw.click();drawn.push(e.result.textContent)}assert.equal(new Set(drawn).size,5);e.draw.click();assert.match(e.notice.textContent,/Alle Namen/);e.group.click();const groups=e.result.textContent.split("\n").map(line=>line.split(": ")[1].split(", "));assert.deepEqual(groups.map(g=>g.length).sort(),[1,2,2]);e.clear.click();assert.equal(e.names.value,"");assert.equal(e.result.textContent,"")});
test("phase transitions require deliberate advance",async()=>{const {elements:e,setNow}=await widget("arbeitsphasen",["p0","p1","p2","m0","m1","m2","settings","phase","time","progress","start","next","reset","notice"],{p0:"A",p1:"B",p2:"",m0:"1",m1:"2",m2:"5",form1:"Plenum"});e.start.click();setNow(60000);e.start.click();assert.match(e.phase.textContent,/A/);e.next.click();assert.match(e.phase.textContent,/B · Plenum/);assert.equal(e.time.textContent,"02:00");e.reset.click();assert.equal(e.settings.hidden,false)});
