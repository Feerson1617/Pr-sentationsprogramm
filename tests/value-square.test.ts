import test from "node:test";
import assert from "node:assert/strict";
import {blank,item,copyItems,slide} from "../src/model";
import {emptyValueSquare,changeValueSquare,validValueSquare,valueGeometry,valueLayout,valueControlPositions,valueSegments,valueSegmentPath,valueMarkers,valueHatchRegions,pickValueAxis,applyValueAction,valueSource,includeValueLegends} from "../src/value-square";
import {captureSlides,selectionProject} from "../src/slide-transfer";
import {hiddenDataSources} from "../src/cover";
import {studentPDF} from "../src/pdf-editions";
test("Wertequadrat: independent axis positions, default blue, no hatch, names and corrections",()=>{
  let p=emptyValueSquare();
  p=changeValueSquare(p,{type:"axis",axis:"top",text:"Naturschutz"});
  p=changeValueSquare(p,{type:"add",x:-.7,y:.6});
  p=changeValueSquare(p,{type:"add",x:-.7,y:.6});
  assert.equal(p.positions.length,2);
  assert.ok(p.positions.every(q=>q.color==="#2864b5"&&!q.hatch));
  p=changeValueSquare(p,{type:"color",id:1,color:"#b28705"});
  p=changeValueSquare(p,{type:"name",id:1,text:"Tourismusverband"});
  p=changeValueSquare(p,{type:"hatch",id:1,value:true});
  assert.equal(p.positions[1].hatch,false);
  p=changeValueSquare(p,{type:"allHatch",value:true});assert.ok(p.positions.every(q=>q.hatch));
  p=changeValueSquare(p,{type:"correct",id:1,axis:"y",value:-.25});
  assert.equal(p.positions[0].x,-.7);assert.equal(p.positions[0].y,-.25);
  p=changeValueSquare(p,{type:"remove",id:1});assert.equal(p.positions[0].id,2);
  assert.ok(validValueSquare(p));assert.equal(validValueSquare({...p,positions:[{...p.positions[0],color:"url(evil)"}]}),false);
});
test("All quadrants and coincident positions keep geometry and distinct controls",()=>{
  let p=emptyValueSquare();
  for(let n=0;n<10;n++)p=changeValueSquare(p,{type:"add",x:.6,y:.7});
  const g=valueLayout(760,610),q=valueGeometry(760,610,{x:-.6,y:-.7});
  assert.ok(q.x<g.cx&&q.y>g.cy&&q.rect.w>0&&q.rect.h>0);
  assert.equal(valueGeometry(760,610,{x:0,y:0}).rect.w,0);
  const pts=valueControlPositions(760,610,p.positions,44);
  assert.equal(pts.size,10);assert.equal(new Set([...pts.values()].map(q=>q.x+","+q.y)).size,10);
  const segments=valueSegments(p.positions);
  assert.equal(segments.length,2);
  assert.ok(segments.every(s=>s.members.length===10));
  assert.equal(valueSegmentPath(760,610,segments.find(s=>s.axis==="x")!),`M${g.cx} ${g.cy-.7*g.span} H${g.cx+.6*g.span}`);
  assert.equal(valueMarkers(p.positions).length,3);
});
test("Legend has separate geometry and a single source, grows, remaps and respects concealment",()=>{
  const d=blank(),board=item("valueSquare"),legend=item("valueLegend",{valueSource:board.id,x:12,y:12});
  d.slides[0].items=[board,legend];
  const h=legend.h;
  for(let n=0;n<8;n++)applyValueAction(d,board.id,{type:"add",x:.2,y:.4});
  assert.ok(legend.h>h);assert.equal(legend.x,12);
  assert.equal(valueSource(d,legend),board);
  assert.equal(includeValueLegends(d.slides[0].items,new Set([board.id])).length,2);
  const [b,l]=copyItems([board,legend],0,new Set(),false);
  assert.equal(l.valueSource,b.id);assert.notEqual(b.id,board.id);
  const copy=selectionProject(captureSlides(d,[d.slides[0].id]));
  assert.equal(copy.slides[0].items[1].valueSource,copy.slides[0].items[0].id);
  board.cover=true;assert.ok(hiddenDataSources(d,d.slides[0],new Set()).has(legend.id));
  assert.equal(studentPDF(d).slides[0].items.length,0);
  const orphan=copyItems([legend],0,new Set(),false)[0];assert.equal(orphan.valueSource,undefined);
});

test("Exact geometry preserves near and identical evaluations, including shared partial segments",()=>{
  let p=emptyValueSquare();
  for(let n=0;n<11;n++)p=changeValueSquare(p,{type:"add",x:.6,y:.7});
  p=changeValueSquare(p,{type:"add",x:.6,y:.69});
  const segments=valueSegments(p.positions);
  assert.equal(segments.length,4);
  const vertical=segments.filter(s=>s.axis==="y");
  assert.ok(vertical.every(s=>s.fixed===.6));
  assert.deepEqual(vertical.map(s=>[s.from,s.to,s.members.length]),[[0,.69,12],[.69,.7,11]]);
  assert.deepEqual(segments.filter(s=>s.axis==="x").map(s=>s.fixed).sort(),[.69,.7]);
  const full=valueSegments(p.positions.filter(g=>g.id===12));
  assert.ok(full.every(s=>s.fixed===(s.axis==="x"?.69:.6)));
  assert.equal(valueSegments([{...p.positions[0],x:0,y:0}]).length,0);
});
test("Hatches form a disjoint union; neither identical nor nested areas multiply density",()=>{
  let p=emptyValueSquare();
  for(let n=0;n<11;n++)p=changeValueSquare(p,{type:"add",x:.6,y:.7});
  p=changeValueSquare(p,{type:"add",x:.6,y:.69});
  p=changeValueSquare(p,{type:"allHatch",value:true});
  const h=valueHatchRegions(p.positions),tiles=h.flatMap(r=>r.tiles);
  assert.equal(h.length,2);
  assert.deepEqual(h.map(r=>r.members.length).sort((a,b)=>a-b),[11,12]);
  assert.ok(Math.abs(tiles.reduce((sum,t)=>sum+(t.right-t.left)*(t.top-t.bottom),0)-.42)<1e-12);
  for(const [i,t] of tiles.entries())for(const other of tiles.slice(i+1))assert.ok(t.right<=other.left||t.left>=other.right||t.top<=other.bottom||t.bottom>=other.top);
  assert.equal(valueHatchRegions(p.positions.slice(0,11)).length,1);
  assert.equal(valueHatchRegions(p.positions.map(g=>({...g,hatch:false}))).length,0);
});
test("Axis selection uses actual nearest axis, including points near the origin and axis ends",()=>{
  const w=760,h=610,g=valueLayout(w,h),hit=44;
  for(const n of [-1,-.04,-.01,.01,.04,1]){
    assert.deepEqual(pickValueAxis(w,h,{x:g.cx,y:g.cy-n*g.span},hit,"x"),{axis:"y",value:n});
    assert.deepEqual(pickValueAxis(w,h,{x:g.cx+n*g.span,y:g.cy},hit,"y"),{axis:"x",value:n});
  }
  assert.deepEqual(pickValueAxis(w,h,{x:g.cx,y:g.cy},hit,"y"),{axis:"y",value:0});
  assert.deepEqual(pickValueAxis(w,h,{x:g.cx,y:g.cy},hit,"x"),{axis:"x",value:0});
  assert.equal(pickValueAxis(w,h,{x:g.cx+100,y:g.cy+100},hit),undefined);
});
test("Numbered controls clear the true contours of twelve identical or nearly coincident groups",()=>{
  for(const [w,h,diameter] of [[953.6,669.6,62.5],[953.6,669.6,32],[760,610,44]]){
    for(const delta of [0,.02]){
      let plan=emptyValueSquare();
      for(let n=0;n<12;n++)plan=changeValueSquare(plan,{type:"add",x:.61,y:.66-(n===11?delta:0)});
      const points=valueControlPositions(w,h,plan.positions,diameter);
      for(const point of points.values())for(const p of plan.positions){
        const q=valueGeometry(w,h,p);
        const dx=Math.max(q.cx-point.x,0,point.x-q.x);
        const dy=Math.max(q.y-point.y,0,point.y-q.cy);
        const distance=Math.min(Math.hypot(dx,point.y-q.y),Math.hypot(dy,point.x-q.x));
        assert.ok(distance>=diameter*.41+Math.min(w,h)*.0085,JSON.stringify({w,h,diameter,point,distance}));
      }
    }
  }
});
