import test from "node:test";
import assert from "node:assert/strict";
import {blank,item,slide} from "../src/model";
import {projectionHints,contrastHintRatio} from "../src/projection-hints";
test("Projection hints are relative, conservative and never mutate lessons",()=>{
  const d=blank(),a=item("shape",{html:"Antwort",size:18,color:"#777",fill:"#888",cover:true,global:true});
  d.slides[0].items=[a,item("text",{html:"Versteckt",size:8,hidden:true}),item("shape",{html:"Guter Kontrast",size:35,color:"#000",fill:"#fff"}),item("shape",{html:"Transparent",size:35,color:"#fff",fill:"transparent"})];
  d.slides.push(slide());
  const before=JSON.stringify(d),h=projectionHints(d);
  assert.equal(h.length,4);assert.match(h[0],/Folie 1 · 1 Text-/);assert.match(h[1],/1 Formbeschriftung/);
  assert.match(h[2],/Folie 2/);assert.equal(JSON.stringify(d),before);
  assert.equal(contrastHintRatio("#fff","#000"),21);
  assert.equal(contrastHintRatio("white","transparent"),null);
  const bigger={...d,height:d.height*2,slides:d.slides.map(s=>({...s,items:s.items.map(i=>({...i,size:i.size===undefined?undefined:i.size*2}))}))};
  assert.deepEqual(projectionHints(bigger),h);
});

test("Projection findings identify the affected slide and a unique element",()=>{
  const d=blank(),a=item("text",{size:12,html:"Klein"});
  d.slides.push({...slide(),items:[a]});
  const found:{severity:string;message:string;slideId?:string;itemId?:string}[]=[];
  assert.equal(projectionHints(d,f=>found.push(f)).length,1);
  assert.equal(found[0].slideId,d.slides[1].id);
  assert.equal(found[0].itemId,a.id);
  assert.equal(found[0].severity,"hint");
});
