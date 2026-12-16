import test from "node:test";
import assert from "node:assert/strict";
import {blank,item} from "../src/model";
import {coordinateBoard,timeBoard,relationBoard,extendRelation,relationCard,canStartRelation,connectRelation} from "../src/board-generators";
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

test("Any relation card can grow multiple independent bound branches without moving existing cards",()=>{
  const d=blank(),items=relationBoard(d),first=items.find(i=>i.relationNode)!;
  const before=JSON.stringify(items);
  const [a,b]=extendRelation(d,items,first);
  assert.equal(JSON.stringify(items),before);
  assert.equal(a.connection!.ends[0].target,first.id);
  assert.equal(a.connection!.ends[1].target,b.id);
  assert.ok(b.relationNode&&validConnection(a.connection!)&&validGeometry(b));
  const [c,e]=extendRelation(d,[...items,a,b],first);
  assert.notDeepEqual([b.x,b.y],[e.x,e.y]);
  assert.equal(c.connection!.ends[0].target,first.id);
  assert.equal(c.connection!.ends[1].target,e.id);
  for(const card of [b,e])assert.ok(card.x>=0&&card.y>=0&&card.x+card.w<=d.width&&card.y+card.h<=d.height);
  const old={...first,relationNode:undefined};
  assert.ok(relationCard(old,items));assert.equal(relationCard({...old,locked:true},items),false);
});

test("Ordinary labelled forms can become a connected diagram; directed feedback preserves both cards",()=>{
  const d=blank(),a=item("shape",{html:"A",x:60,y:70,w:180,h:80}),b=item("shape",{html:"B",x:450,y:70,w:180,h:80});
  assert.equal(relationCard(a,[a,b]),false);
  assert.equal(canStartRelation(a,[a,b]),true);
  assert.equal(canStartRelation({...a,html:"<p>&nbsp;</p>"},[a,b]),false);
  const old=JSON.stringify([a,b]);
  const edge=connectRelation(d,[a,b],a,b);
  assert.deepEqual(edge.connection!.ends.map(e=>e.target),[a.id,b.id]);
  assert.ok(relationCard(a,[a,b,edge])&&validConnection(edge.connection!));
  const reverse=connectRelation(d,[a,b,edge],b,a);
  assert.deepEqual(reverse.connection!.ends.map(e=>e.target),[b.id,a.id]);
  assert.notDeepEqual(reverse.connection!.ends[0].anchor,edge.connection!.ends[1].anchor);
  assert.equal(JSON.stringify([a,b]),old);
  assert.throws(()=>connectRelation(d,[a,b,edge],a,b),/bereits vorhanden/);
  assert.throws(()=>connectRelation(d,[a,b],a,a),/unterschiedliche/);
  assert.throws(()=>connectRelation(d,[a,b],a,{...b,locked:true}),/bearbeitbare/);
  assert.ok(extendRelation(d,[a,b],a)[1].relationNode);
});

import {vertices, world, syncLines} from "../src/connectors";
import {documentVersion} from "../src/model";
test("Curved effects keep both anchors and a separate sign through a move",()=>{
  const doc=blank(), objects=doc.slides[0].items=relationBoard(doc);
  const [arrow,,source,target]=objects;
  assert.equal(documentVersion(doc),2);
  Object.assign(arrow.connection!,{route:"curve",effect:"−"});
  assert.equal(documentVersion(doc),3);
  assert.ok(validConnection(arrow.connection!));
  source.rotation=28; target.y+=90;
  syncLines(doc);
  const curve=vertices(doc.slides[0].items[0]);
  assert.ok(curve.length>10);
  const first=doc.slides[0].items[0];
  const end=world(first,{x:curve[0].x/first.w,y:curve[0].y/first.h});
  const anchor=world(source,{x:1,y:.5}); assert.ok(Math.hypot(end.x-anchor.x,end.y-anchor.y)<1e-8);
  assert.equal(first.connection!.effect,"−");
  assert.ok(!validConnection({...first.connection!,effect:"bad" as "+"}));
});
