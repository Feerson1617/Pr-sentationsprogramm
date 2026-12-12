import test from "node:test";
import assert from "node:assert/strict";
import {item} from "../src/model";
import {labelBox,lineLabelPlacement} from "../src/shape-label";
test("Arrow captions are centered on their actual path, not their bounding box alignment",()=>{
  const arrow=item("shape",{shape:"arrow",w:400,h:200,rotation:0,verticalAlign:"top",
    connection:{route:"straight",head:"end",ends:[{x:.05,y:.15},{x:.95,y:.75}]}});
  const p=lineLabelPlacement(arrow),b=labelBox(arrow);
  assert.equal(p.x,200);assert.equal(p.y,90);
  assert.equal(b.x+b.w/2,p.x);assert.equal(b.y+b.h/2,p.y);
  assert.ok(p.angle>0&&p.angle<45);
  const reverse=item("shape",{...arrow,connection:{route:"straight",head:"end",ends:[{x:.95,y:.75},{x:.05,y:.15}]}});
  assert.ok(Math.abs(lineLabelPlacement(reverse).angle-p.angle)<1e-8);
});
test("Elbow captions stay on a real segment and vertical arrows keep readable lettering",()=>{
  const arrow=item("shape",{shape:"arrow",w:400,h:100,connection:{route:"elbow",head:"end",ends:[{x:0,y:0},{x:1,y:1}]}});
  const p=lineLabelPlacement(arrow);
  assert.equal(p.x,100);assert.equal(p.y,0);
  assert.equal(p.angle,0);
  const vertical=item("shape",{shape:"arrow",w:40,h:300,connection:{route:"straight",head:"end",ends:[{x:.5,y:0},{x:.5,y:1}]}});
  assert.equal(lineLabelPlacement(vertical).angle,0);
});
