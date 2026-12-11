import test from "node:test";
import assert from "node:assert/strict";
import "./library-adapter";
import { blank, item, copyItems, type Kind } from "../src/model";
import { coverBatches, concealed, revealIds, shownAt, canTransformSelection } from "../src/cover";
import { readDoc } from "../src/validation";
import { strokeItem } from "../src/board";

const kinds: Kind[] = ["text","shape","image","timer","app","ink","camera","audio","video","chart","table"];
test("Cover semantics are independent of element kind, preserve editor and hidden/reveal state", () => {
  for (const kind of kinds) {
    const obj = item(kind,{cover:true});
    assert.equal(concealed(obj),false);
    assert.equal(concealed(obj,new Set()),true);
    assert.equal(concealed(obj,new Set([obj.id])),false);
    assert.deepEqual(revealIds([obj],obj.id,[],0),[obj.id]);
    assert.deepEqual(revealIds([obj],obj.id,[obj.id],0),[]);
    assert.equal(shownAt({...obj,hidden:true},0),false);
    assert.deepEqual(revealIds([{...obj,reveal:2}],obj.id,[],1),[]);
  }
});

test("One grouped reveal respects distinct groups, existing reveal order and hidden members", () => {
  const a=item("shape",{group:"g",cover:true}),b=item("timer",{group:"g",cover:true}),
    c=item("camera",{group:"g",cover:true,reveal:2}),d=item("shape",{group:"g",cover:true,hidden:true}),
    e=item("shape",{group:"g"}), f=item("image",{cover:true});
  const items=[a,b,c,d,e,f];
  assert.deepEqual(coverBatches(items,new Set(),0).map(g=>g.map(x=>x.id)),[[a.id,b.id],[f.id]]);
  const first=revealIds(items,b.id,[],0);
  assert.deepEqual(first,[a.id,b.id]);
  assert.deepEqual(revealIds(items,c.id,first,1),[]);
  assert.deepEqual(revealIds(items,c.id,first,2),[c.id]);
  assert.deepEqual(revealIds(items,d.id,first,2),[]);
  assert.deepEqual(coverBatches(items,new Set(first),0).map(g=>g.map(x=>x.id)),[[f.id]]);
  assert.ok(copyItems([a,b]).every(obj=>obj.cover));
});

test("Production schema accepts boolean cover on all non-text resource types and rejects non-booleans", () => {
  const doc=blank();
  const asset="test-image";
  doc.media[asset]="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR+0AAAAASUVORK5CYII=";
  const resource=(entry:string)=>({id:crypto.randomUUID(),rev:"a".repeat(64),name:"Test",entry});
  doc.slides[0].items=[
    item("shape",{cover:true}),item("image",{asset,cover:true}),item("timer",{cover:true}),
    item("app",{app:resource("index.html"),cover:true}),item("camera",{cover:true}),
    item("audio",{app:resource("clip.wav"),cover:true}),item("video",{app:resource("clip.mp4"),cover:true}),
    item("chart",{cover:true}),item("table",{cover:true}),
    {...strokeItem([[10,10],[40,40]],"pen","#245bb0",3),cover:true},
  ];
  const checked=readDoc(JSON.parse(JSON.stringify(doc)));
  assert.equal(checked.slides[0].items.length,10);
  assert.ok(checked.slides[0].items.every(obj=>obj.cover===true));
  for (const obj of doc.slides[0].items) {
    const d=structuredClone(doc);
    Object.assign(d.slides[0].items.find(x=>x.id===obj.id)!,{cover:"false"});
    assert.throws(()=>readDoc(d),/Abdeckung/);
  }
});

test("Live geometry requires all group members to be visible; editor groups retain their behavior", () => {
  const a=item("shape",{group:"g"}),b=item("timer",{group:"g",cover:true});
  assert.equal(canTransformSelection([a,b]),true);
  assert.equal(canTransformSelection([a,b],new Set(),0),false);
  assert.equal(canTransformSelection([a,b],new Set([b.id]),0),true);
  assert.equal(canTransformSelection([a,{...b,reveal:2}],new Set([b.id]),0),false);
  assert.equal(canTransformSelection([a,{...b,hidden:true}]),true);
  assert.equal(canTransformSelection([a,{...b,hidden:true}],new Set([b.id]),0),false);
  assert.equal(canTransformSelection([],new Set(),0),false);
});
