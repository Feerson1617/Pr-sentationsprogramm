import test from "node:test";
import assert from "node:assert/strict";
import {blank,item} from "../src/model";
import {emptyChart,bind} from "../src/chart";
import {makeTable} from "../src/table";
import {appendMeasurement,convertMeasurement,measurementUnits,usesNumericX,measurementTargets} from "../src/live-measurements";
const reading=(x:string,y:string,xUnit="s",yUnit="g",series=1)=>({x:{value:x,unit:xUnit},y:{value:y,unit:yUnit},series});
test("Empty graph gets decimal values and units, not an additional empty row",()=>{
  const d=blank(),it=item("chart",{chart:emptyChart("line")});
  d.slides[0].items=[it];assert.ok(usesNumericX(it.chart!));
  appendMeasurement(d,it.id,reading("10,3","2,5"));
  assert.deepEqual(it.chart!.data,[["X (s)","Messwert (g)"],["10,3","2,5"]]);
  appendMeasurement(d,it.id,reading("20","1200","s","mg"));
  assert.deepEqual(it.chart!.data[2],["20","1,2"]);
  const before=JSON.stringify(d);
  assert.throws(()=>appendMeasurement(d,it.id,reading("20","12","s","cm")),/Einheit/);
  assert.equal(JSON.stringify(d),before);
  assert.equal(convertMeasurement("0,25","kg","g"),"250");
  assert.equal(convertMeasurement("200","nm","µm"),"0,2");
});
test("No retroactive relabelling of unknown values; categorical charts use text labels",()=>{
  const d=blank(),it=item("chart",{chart:{...emptyChart("column"),data:[["Gruppe","Masse"],["A","12"]]}});
  d.slides[0].items=[it];assert.deepEqual(measurementUnits(d,it,1).choices,[""]);
  appendMeasurement(d,it.id,{...reading("0","13","",""),category:"B"});
  assert.deepEqual(it.chart!.data[2],["B","13"]);
  assert.throws(()=>appendMeasurement(d,it.id,{...reading("0","13","","g"),category:"C"}),/Einheit/);
});
test("Linked chart appends a genuine row, preserves row identity and refuses a locked source",()=>{
  const d=blank(),table=item("table",{table:makeTable(2,2)});
  table.table!.cells[0][0].text="Zeit (s)";table.table!.cells[0][1].text="Masse (g)";
  table.table!.cells[1][0].text="0";table.table!.cells[1][1].text="1";
  const it=item("chart",{chart:bind(table,"scatter",0,[1],0,[1],true)});
  d.slides[0].items=[table,it];
  const old=table.table!.rowIds![1];
  appendMeasurement(d,it.id,reading("10,3","20","s","mg"));
  assert.equal(table.table!.rowIds![1],old);
  assert.equal(table.table!.rows.length,3);
  assert.deepEqual(table.table!.cells[2].map(c=>c.text),["10,3","0,02"]);
  assert.deepEqual(it.chart!.data[2],["10,3","0,02"]);
  assert.ok(it.chart!.source!.rows!.includes(table.table!.rowIds![2]));
  table.locked=true;
  assert.throws(()=>appendMeasurement(d,it.id,reading("12","1")),/fixiert/);
});

test("Parallel independent series fill an explicit empty cell, not a repeated measurement",()=>{
  const d=blank(),it=item("chart",{chart:{...emptyChart("scatter"),data:[["Zeit (s)","A (g)","B (g)"],["10","2",""],["10,0","3",""]]}});
  d.slides[0].items=[it];
  const input=reading("10","4","s","g",2);
  assert.deepEqual(measurementTargets(d,it,input).map(t=>t.key),["1","2"]);
  appendMeasurement(d,it.id,{...input,targetRow:"2"});
  assert.deepEqual(it.chart!.data,[["Zeit (s)","A (g)","B (g)"],["10","2",""],["10,0","3","4"]]);
  const before=JSON.stringify(d);
  assert.throws(()=>appendMeasurement(d,it.id,{...input,targetRow:"2"}),/nicht mehr frei/);
  assert.equal(JSON.stringify(d),before);
  appendMeasurement(d,it.id,input);
  assert.deepEqual(it.chart!.data[3],["10","","4"]);
});
test("Linked row completion preserves the other cells, stable row ID and selection",()=>{
  const d=blank(),table=item("table",{table:makeTable(3,4)});
  const values=[["Zeit (s)","A (g)","B (g)","Notiz"],["60","2","","Gruppe 1"],["60","3","","Gruppe 2"]];
  values.forEach((row,r)=>row.forEach((v,c)=>table.table!.cells[r][c].text=v));
  const it=item("chart",{chart:bind(table,"scatter",0,[1,2],0,[1],true)});
  d.slides[0].items=[table,it];
  const input=reading("1","4500","min","mg",2),key=table.table!.rowIds![1];
  assert.deepEqual(measurementTargets(d,it,input).map(t=>t.key),[key]);
  appendMeasurement(d,it.id,{...input,targetRow:key});
  assert.deepEqual(table.table!.cells[1].map(c=>c.text),["60","2","4,5","Gruppe 1"]);
  assert.deepEqual(table.table!.cells[2].map(c=>c.text),values[2]);
  assert.deepEqual(it.chart!.data[1],["60","2","4,5"]);
  assert.equal(table.table!.rows.length,3);
  assert.equal(table.table!.rowIds![1],key);
  assert.deepEqual(measurementTargets(d,it,input),[]);
});

test("A chart of a derived statistics table is read-only for raw measurements",()=>{
  const d=blank(),t=item("table",{table:makeTable(2,2),statisticsSource:{table:"raw",columns:["one"]}});
  t.table!.cells[0][0].text="Zeit (s)";t.table!.cells[0][1].text="Masse (g)";
  const chart=item("chart",{chart:bind(t,"scatter",0,[1],0,undefined,true)});
  d.slides[0].items=[t,chart];
  const before=JSON.stringify(d);
  assert.throws(()=>appendMeasurement(d,chart.id,reading("1","2")),/Auswertung/);
  assert.equal(JSON.stringify(d),before);
  assert.deepEqual(measurementTargets(d,chart,reading("1","2")),[]);
});
