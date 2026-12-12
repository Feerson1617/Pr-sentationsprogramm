import test from "node:test";
import assert from "node:assert/strict";
import {measurementStats,statisticsRows} from "../src/statistics";
import {linearFit} from "../src/linear-fit";
import {chartLayout,validChart,emptyChart} from "../src/chart";
import {makeTable} from "../src/table";
test("Measurements distinguish zero, missing, decimal comma and invalid strings",()=>{
  const s=measurementStats(["1,5","","#NV","0","4,5"]);
  assert.equal(s.n,3);assert.equal(s.missing,1);assert.equal(s.invalid,1);
  assert.equal(s.min,0);assert.equal(s.max,4.5);assert.ok(Math.abs(s.mean!-2)<1e-12);
  assert.equal(s.change,200);assert.equal(measurementStats(["0","2"]).change,null);
  assert.equal(measurementStats(["-2","2"]).change,null);
  assert.equal(measurementStats(["","x"]).mean,null);
  assert.ok(Number.isFinite(measurementStats(["1e308","1e308"]).mean));
});
test("Explicit header choice and selected columns",()=>{
  const t=makeTable(3,2);t.cells=[[{text:"Probe"},{text:"Masse (g)"}],[{text:"1"},{text:"2,0"}],[{text:"2"},{text:"4"}]];
  const rows=statisticsRows(t,true,[1]);assert.equal(rows.length,2);
  assert.equal(rows[1][0],"Masse (g)");assert.equal(rows[1][4],"3");
});
test("Linear fit uses observed X range, rejects degenerate X and preserves constant Y",()=>{
  const f=linearFit([{x:0,y:1},{x:1,y:3},{x:2,y:5}])!;
  assert.ok(Math.abs(f.y1-1)<1e-10&&Math.abs(f.y2-5)<1e-10);
  assert.ok(Math.abs(f.r2!-1)<1e-10);assert.equal(f.n,3);
  assert.equal(linearFit([{x:1,y:2},{x:1,y:3}]),null);
  assert.equal(linearFit([{x:0,y:4},{x:1,y:4}])!.r2,null);
});
test("Chart trend is optional, only numeric axes, invalid property rejected",()=>{
  const c=emptyChart("scatter");c.data=[["x","y"],["1","3"],["2","5"],["","6"]];c.trend=true;
  const layout=chartLayout(c,600,400);
  assert.equal(layout.trends[0]?.n,2);assert.ok(layout.status.some(x=>x.includes("Trendlinie")));
  assert.ok(validChart(c));
  assert.equal(validChart({...c,trend:"yes"} as never),false);
  assert.equal(chartLayout({...c,type:"column"},600,400).trends[0],null);
});

test("Percentage changes have an explicit first valid baseline, never skip zero or negative baseline",()=>{
  const t=makeTable(5,1);t.cells=[["Masse (g)"],[""],["0"],["5"],["10"]].map(r=>r.map(text=>({text})));
  const s=measurementStats(["","0","5","10"]);assert.equal(s.first,0);assert.equal(s.last,10);assert.equal(s.change,null);
  const rows=statisticsRows(t,true,[0]);assert.equal(rows[0][5],"Start → Ende (%)");assert.equal(rows[1][5],"n. b.");assert.equal(rows[1][6],"1 / 0");
  assert.equal(measurementStats(["2","0"]).change,-100);
});
