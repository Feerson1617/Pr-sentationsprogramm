import test from "node:test";
import assert from "node:assert/strict";
import {packageTarget,pptxFrame} from "../src/pptx-layout";
test("PPTX package relationship resolves only bounded local parts",()=>{
  assert.equal(packageTarget("ppt/slides/slide2.xml","../media/image1.png"),"ppt/media/image1.png");
  assert.equal(packageTarget("ppt/presentation.xml","slides/slide2.xml"),"ppt/slides/slide2.xml");
  assert.equal(packageTarget("ppt/presentation.xml","/ppt/slides/slide2.xml"),"ppt/slides/slide2.xml");
  for(const p of ["../../secret","https://example.org/a","..\\a","%2e%2e/a","a#b"])assert.throws(()=>packageTarget("ppt/presentation.xml",p));
});
test("PPTX source proportions, position, and rotation survive target fitting",()=>{
  const f=pptxFrame({w:10000000,h:5000000},{width:1000,height:1000},{x:1000000,y:1000000,w:2000000,h:1000000,rotation:5400000});
  assert.equal(f.x,100);assert.equal(f.y,350);assert.equal(f.w,200);assert.equal(f.h,100);assert.equal(f.rotation,90);
  assert.throws(()=>pptxFrame({w:1,h:5},{width:1000,height:1000},{x:0,y:0,w:1,h:1}));
});
