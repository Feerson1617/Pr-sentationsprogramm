import test from "node:test";
import assert from "node:assert/strict";
import {blank,item} from "../src/model";
import {exportCropPlan,isolatedCrop,needsSealedImage,sealExportImages,visibleImageData} from "../src/export-images";
test("Sealed crop contains only visible source coordinates; outside-source margins remain transparent",()=>{
  const image=item("image",{w:400,h:400,cropRect:{x:.5,y:0,w:.5,h:1}});
  assert.equal(needsSealedImage(image),true);
  const plan=exportCropPlan(image,200,100);
  assert.deepEqual(plan.draw,[100,0,100,100,0,0,plan.w,plan.h]);
  const margin=exportCropPlan({...image,cropRect:{x:-.5,y:0,w:1,h:1}},200,100);
  assert.deepEqual(margin.draw,[0,0,100,100,margin.w/2,0,margin.w/2,margin.h]);
  assert.equal(needsSealedImage(item("image",{fit:"contain"})),false);
  assert.equal(needsSealedImage(item("image",{fit:"cover"})),true);
  assert.equal(needsSealedImage(item("image",{cropZoom:2})),true);
  const huge=exportCropPlan({...image,w:300000,h:300000},200,100);
  assert.ok(huge.w*huge.h<=16_000_000);
  assert.throws(()=>exportCropPlan({...image,cropRect:{x:0,y:0,w:0,h:1}},200,100));
});
test("Portable export replaces cropped source, removes unused original and preserves editable input",async()=>{
  const d=blank(),it=item("image",{asset:"original",w:400,h:400,cropRect:{x:.5,y:0,w:.5,h:1}});
  d.slides[0].items=[it];d.media={original:"data:image/png;base64,original",unused:"private"};
  const before=JSON.stringify(d),draws:unknown[][]=[],bitmaps:unknown[][]=[];
  let closed=0;
  const oldImage=Object.getOwnPropertyDescriptor(globalThis,"Image"),oldDocument=Object.getOwnPropertyDescriptor(globalThis,"document"),oldBitmap=Object.getOwnPropertyDescriptor(globalThis,"createImageBitmap");
  Object.defineProperty(globalThis,"createImageBitmap",{configurable:true,value:async(_image:unknown,...args:unknown[])=>{
    bitmaps.push(args);return {close(){closed++}};
  }});
  Object.defineProperty(globalThis,"Image",{configurable:true,value:class{src="";naturalWidth=200;naturalHeight=100;async decode(){}}});
  Object.defineProperty(globalThis,"document",{configurable:true,value:{createElement:()=>({
    width:0,height:0,getContext:()=>({drawImage:(_image:unknown,...args:unknown[])=>draws.push(args)}),
    toDataURL:()=>"data:image/png;base64,cropped",
  })}});
  try{
    const out=await sealExportImages(d),copy=out.slides[0].items[0];
    assert.equal(copy.fit,"fill");assert.equal(copy.cropRect,undefined);assert.notEqual(copy.asset,"original");
    assert.deepEqual(out.media,{[copy.asset!]:"data:image/png;base64,cropped"});
    assert.deepEqual(bitmaps,[[100,0,100,100]]);
    assert.deepEqual(draws[0],[0,0,800,800]);
    assert.equal(closed,1);
    assert.equal(JSON.stringify(d),before);
    assert.equal(await visibleImageData(it,d.media.original),"data:image/png;base64,cropped");
    assert.deepEqual(bitmaps.at(-1),[100,0,100,100]);
    assert.equal(await visibleImageData(item("image"),"data:image/png;base64,whole"),"data:image/png;base64,whole");
    await assert.rejects(visibleImageData({...it,cropRect:{x:.0005,y:.0005,w:.001,h:.001}},d.media.original),/zu klein/);
  }finally{
    if(oldImage)Object.defineProperty(globalThis,"Image",oldImage);else Reflect.deleteProperty(globalThis,"Image");
    if(oldDocument)Object.defineProperty(globalThis,"document",oldDocument);else Reflect.deleteProperty(globalThis,"document");
    if(oldBitmap)Object.defineProperty(globalThis,"createImageBitmap",oldBitmap);else Reflect.deleteProperty(globalThis,"createImageBitmap");
  }
});

test("Integer bitmap isolation excludes filter samples beyond the crop",()=>{
  assert.deepEqual(isolatedCrop([100,0,100,100,0,0,200,200]),{source:[100,0,100,100],destination:[0,0,200,200]});
  assert.deepEqual(isolatedCrop([10.25,2.25,10,10,0,0,40,40]),{source:[11,3,9,9],destination:[3,3,36,36]});
  assert.throws(()=>isolatedCrop([.1,.1,.2,.2,0,0,20,20]),/zu klein/);
});
