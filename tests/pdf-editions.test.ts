import test from "node:test";
import assert from "node:assert/strict";
import {PDFDocument} from "pdf-lib";
import {blank,item,slide} from "../src/model";
import {studentPDF,imposeHandout} from "../src/pdf-editions";
test("Student PDF removes covered data, dependent connectors and chart; global items omitted on every slide",()=>{
  const d=blank(),hidden=item("table",{cover:true,global:true}),visible=item("text",{html:"Aufgabe"}),answer=item("image",{asset:"answer",cover:true}),pdf=item("image",{asset:"page",pdfAsset:"original",pdfPage:2});
  const line=item("shape",{shape:"arrow",connection:{route:"straight",head:"end",ends:[{x:0,y:.5,target:visible.id,anchor:{x:1,y:.5}},{x:1,y:.5,target:answer.id,anchor:{x:0,y:.5}}]}});
  const chart=item("chart");chart.chart!.source={table:hidden.id,x:"x",series:["y"]};
  d.media={answer:"SECRET",page:"VISIBLE",original:"ALL ORIGINAL PDF PAGES"};
  d.slides[0].items=[hidden,visible,answer,pdf,line,chart];
  d.slides[0].notes="private";
  d.slides.push({...slide(),order:[hidden.id,visible.id]});
  const before=JSON.stringify(d),out=studentPDF(d);
  assert.deepEqual(out.slides[0].items.map(it=>it.id),[visible.id,pdf.id]);
  assert.deepEqual(out.media,{page:"VISIBLE"});assert.equal(out.slides[0].items[1].pdfAsset,undefined);
  assert.deepEqual(out.slides[1].order,[visible.id]);assert.equal(out.slides[0].notes,"");
  assert.equal(JSON.stringify(d),before);
});
test("A4 handout pagination and paper dimensions",async()=>{
  const source=await PDFDocument.create();
  for(let i=0;i<5;i++){const p=source.addPage([960,540]);p.drawText("Folie "+(i+1));}
  const bytes=await source.save();
  for(const [per,count] of [[2,3],[4,2]] as const){
    const result=await PDFDocument.load(await imposeHandout(bytes,per,"Handout"));
    assert.equal(result.getPageCount(),count);
    assert.ok(result.getPages().every(p=>Math.abs(p.getWidth()-595.28)<.01&&Math.abs(p.getHeight()-841.89)<.01));
  }
});
