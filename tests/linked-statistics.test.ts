import test from "node:test";
import assert from "node:assert/strict";
import {blank,item,copyItems,slide} from "../src/model";
import {makeTable,structure} from "../src/table";
import {bindStatistics,syncStatistics,statisticsRows,validStatisticsSource} from "../src/statistics";
import {captureSlides,insertSlides,selectionProject} from "../src/slide-transfer";
import {studentPDF} from "../src/pdf-editions";
function fixture(){
  const doc=blank(),raw=item("table",{table:makeTable(4,3)});
  const values=[["Zeit (s)","A (g)","B (g)"],["0","2",""],["10","4","5"],["20","6","falsch"]];
  values.forEach((row,r)=>row.forEach((v,c)=>raw.table!.cells[r][c].text=v));
  const result=item("table",{statisticsSource:bindStatistics(raw,true,[1,2]),table:makeTable(3,7)});
  doc.slides[0].items=[raw,result];syncStatistics(doc);return {doc,raw,result};
}
const values=(it:ReturnType<typeof item>)=>it.table!.cells.map(row=>row.map(c=>c.text));
test("Derived statistics equal the original calculation and update from the raw table without replacing formatting",()=>{
  const {doc,raw,result}=fixture();
  assert.deepEqual(values(result),statisticsRows(raw.table!,true,[1,2]));
  result.table!.cells[1][4].fill="#123456";
  raw.table!.cells[3][1].text="9";syncStatistics(doc);
  assert.deepEqual(values(result),statisticsRows(raw.table!,true,[1,2]));
  assert.equal(result.table!.cells[1][4].fill,"#123456");
  assert.equal(result.table!.cells[1][4].text,"5");
  assert.equal(result.table!.cells[2][6].text,"1 / 1");
});
test("Column identity survives movement and missing columns or headers never display old computed data",()=>{
  const {doc,raw,result}=fixture(),t=raw.table!;
  for(const list of [t.cols,t.colIds!,...t.cells]){const temp=list[1];list[1]=list[2] as never;list[2]=temp as never;}
  syncStatistics(doc);assert.equal(result.table!.cells[1][0].text,"A (g)");
  raw.table=structure(t,"cols",2,-1);syncStatistics(doc);
  assert.equal(result.table!.cells[1][0].text,"Messreihe entfernt");assert.equal(result.table!.cells[1][4].text,"—");
  raw.table=structure(raw.table,"rows",0,-1);syncStatistics(doc);
  assert.equal(result.table!.cells[2][0].text,"Kopfzeile fehlt");assert.equal(result.table!.cells[2][4].text,"—");
});
test("Copies remap both objects; absent source never leaves stale derived values",()=>{
  const {doc,raw,result}=fixture();
  const copied=copyItems([raw,result],0,new Set(),false);
  assert.equal(copied[1].statisticsSource!.table,copied[0].id);
  const partial=copyItems([result],0,new Set(),false)[0];
  assert.equal(partial.statisticsSource,undefined);
  assert.equal(partial.table!.cells[1][4].text,"—");
  doc.slides[0].items=[result];syncStatistics(doc);
  assert.equal(result.table!.cells[1][0].text,"Quelldaten fehlen");
});
test("Transfer through slide templates remaps statistical links; pupil export removes covered dependencies",()=>{
  const {doc,raw,result}=fixture();
  const other=blank();insertSlides(other,captureSlides(doc,[doc.slides[0].id]),1);
  const items=other.slides[1].items;
  assert.equal(items[1].statisticsSource!.table,items[0].id);
  raw.cover=true;const student=studentPDF(doc);
  assert.equal(student.slides[0].items.length,0);
  assert.equal(doc.slides[0].items.length,2);
  raw.cover=false;const second=slide();
  doc.slides.push(second);doc.slides[0].items=[raw];second.items=[result];
  const isolated=selectionProject(captureSlides(doc,[second.id]));
  assert.equal(isolated.slides[0].items[0].table!.cells[1][4].text,"—");
});
test("Malformed or circular derived source is not accepted; explicit detachment freezes the result",()=>{
  const {doc,raw,result}=fixture();
  assert.equal(validStatisticsSource({table:raw.id,columns:[]}),false);
  assert.equal(validStatisticsSource({table:raw.id,columns:["a","a"]}),false);
  assert.throws(()=>bindStatistics(result,true,[1]),/Rohdatentabelle/);
  const before=values(result);delete result.statisticsSource;raw.table!.cells[1][1].text="100";syncStatistics(doc);
  assert.deepEqual(values(result),before);
});

test("Projection hides derived tables and charts until the original data is visible", async () => {
  const { hiddenDataSources } = await import("../src/cover");
  const { bind } = await import("../src/chart");
  const { doc, raw, result } = fixture();
  const chart = item("chart", { chart: bind(result, "bar", 0, [1], 0, undefined, false) });
  const first = doc.slides[0], second = slide();
  doc.slides.push(second);
  first.items = [raw];
  second.items = [result, chart];
  raw.cover = true;
  raw.reveal = 1;
  const blocked = () => hiddenDataSources(doc, second, new Set([raw.id]), 2);
  assert.deepEqual(blocked(), new Set([result.id, chart.id]));
  raw.global = true;
  assert.equal(blocked().size, 0);
  assert.deepEqual(hiddenDataSources(doc, second, new Set(), 2), new Set([result.id, chart.id]));
  raw.hidden = true;
  assert.deepEqual(blocked(), new Set([result.id, chart.id]));
});
