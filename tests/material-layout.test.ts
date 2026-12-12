import test from "node:test";
import assert from "node:assert/strict";
import {blank,item,slide} from "../src/model";
import {adoptMaterial,cropPixels,rasterPage,resultCells,selectionFraction} from "../src/material-layout";
test("Comparison cells stay on slide and do not overlap",()=>{
  for(let n=1;n<=4;n++){
    const cells=resultCells(1280,720,n);
    assert.equal(cells.length,n);
    for(const [i,a] of cells.entries()){
      assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=1280&&a.y+a.h<=720);
      for(const b of cells.slice(i+1))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    }
  }
});
test("Reversed crop gestures clamp to source; invalid and tiny selections rejected",()=>{
  const r=selectionFraction({x:.9,y:1.2},{x:.2,y:.4});
  assert.deepEqual(cropPixels(r,100,100),{x:20,y:40,w:70,h:60});
  assert.throws(()=>cropPixels({x:0,y:0,w:0,h:1},100,100));
  assert.throws(()=>cropPixels({x:.9,y:.9,w:.2,h:.2},100,100));
});
test("Explicit material adoption copies visible page only; no full original PDF or unshown assets",()=>{
  const d=blank(),target=blank();
  d.media.img="data:image/png;base64,abc";d.media.source="data:application/pdf;base64,otherpages";d.media.other="private";
  d.slides[0].items=[item("image",{asset:"img",pdfAsset:"source",pdfPage:2,w:400,h:600,x:100,y:40}),item("text",{hidden:true,html:"private"})];
  d.slides.push({...slide(),items:[item("image",{asset:"other"})]});
  const before=JSON.stringify(d),out=adoptMaterial([{doc:d,slide:d.slides[0]}],target);
  assert.equal(out.items.length,1);assert.equal(out.items[0].pdfAsset,undefined);
  assert.deepEqual(Object.values(out.media),[d.media.img]);
  assert.notEqual(out.items[0].id,d.slides[0].items[0].id);
  assert.equal(JSON.stringify(d),before);
  assert.deepEqual(target.media,{});
  assert.equal(rasterPage({doc:d,slide:d.slides[0]}),d.media.img);
});

test("The synchronous material raster path never returns an uncropped original",()=>{
  const d=blank(),image=item("image",{asset:"img",cropRect:{x:.3,y:.1,w:.4,h:.5}});
  d.media.img="private outside crop";d.slides[0].items=[image];
  assert.equal(rasterPage({doc:d,slide:d.slides[0]}),undefined);
  delete image.cropRect;image.cropZoom=2;
  assert.equal(rasterPage({doc:d,slide:d.slides[0]}),undefined);
});
