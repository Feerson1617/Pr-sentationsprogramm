import test from "node:test";
import assert from "node:assert/strict";
import {blank,item,slide,placeItem} from "../src/model";
import {makeTable} from "../src/table";
import {bind} from "../src/chart";
import {preferredStatisticsColumns} from "../src/statistics";
test("Vorauswahl lässt bekannte X- und Kennungsspalten aus",()=>{
  const doc=blank(),t=item("table",{table:makeTable(3,3)});
  [["Zeit (s)","Pflanze A","ID"],["0","1","1"],["10","2","2"]].forEach((row,r)=>row.forEach((v,c)=>t.table!.cells[r][c].text=v));
  doc.slides[0].items=[t,item("chart",{chart:bind(t,"scatter",0,[1],0,undefined,true)})];
  assert.deepEqual(preferredStatisticsColumns(doc,t,true),[1]);
});
test("Platzierung berücksichtigt globale Elemente und lässt Originale unverändert",()=>{
  const doc=blank();doc.slides.push(slide("zweite"));
  const global=item("shape",{global:true,x:0,y:0,w:doc.width*.5,h:doc.height});
  doc.slides[0].items=[global];
  const next=item("shape",{x:10,y:10,w:doc.width*.25,h:doc.height*.2});
  const placed=placeItem(next,doc.slides[1],doc);
  assert.ok(placed.x>=global.w);
  assert.equal(placed.w,next.w);assert.equal(global.x,0);assert.equal(next.x,10);
});
