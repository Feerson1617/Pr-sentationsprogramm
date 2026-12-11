import test from "node:test";
import assert from "node:assert/strict";
import {blank} from "../src/model";
import {coordinateBoard,timeBoard,relationBoard} from "../src/board-generators";
import {validGeometry} from "../src/geometry";
import {validConnection} from "../src/connectors";
test("Coordinate grid is scaled, grouped and finite; invalid ranges are rejected",()=>{
  const d=blank(),params={xmin:-5,xmax:5,ymin:-2,ymax:8,ticks:5,xLabel:"Zeit (s)",yLabel:"Masse (g)"};
  const items=coordinateBoard(d,params);assert.equal(items.length,28);
  assert.equal(new Set(items.map(i=>i.group)).size,1);
  assert.ok(items.every(i=>validGeometry(i)&&(!i.connection||validConnection(i.connection))));
  assert.throws(()=>coordinateBoard(d,{...params,xmax:-5}));
  assert.throws(()=>coordinateBoard(d,{...params,ticks:99}));
});
test("Reversed geological timeline retains actual equal intervals",()=>{
  const result=timeBoard(blank(),100,0,5,"Mio. Jahre");
  assert.ok(result.some(i=>i.html==="100"));
  assert.ok(result.some(i=>i.html==="0"));
  assert.ok(result.some(i=>i.html==="20"));
});
test("Relations remain individually editable with native bound connectors",()=>{
  const result=relationBoard(blank()),cards=result.filter(i=>i.shape==="round"),arrows=result.filter(i=>i.connection);
  assert.equal(cards.length,3);assert.equal(arrows.length,2);
  assert.equal(arrows[0].connection!.ends[0].target,cards[0].id);
  assert.equal(arrows[0].connection!.ends[1].target,cards[1].id);
  assert.ok(cards.every(i=>!i.group));
});
