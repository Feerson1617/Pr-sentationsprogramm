import test from "node:test";
import assert from "node:assert/strict";
import {splitWhiteRegions,pdfTextBlocks} from "../src/worksheet-layout";
const W=200,H=240;
function image(){return new Uint8ClampedArray(W*H*4).fill(255)}
function paint(data:Uint8ClampedArray,x:number,y:number,w:number,h:number){
  for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){
    const i=(row*W+col)*4;data[i]=data[i+1]=data[i+2]=20;
  }
}
test("Blank or inseparable material remains one object",()=>{
  assert.equal(splitWhiteRegions(image(),W,H).length,1);
  const data=image();paint(data,0,0,W,H);assert.equal(splitWhiteRegions(data,W,H).length,1);
});
test("Four separated regions partition every original pixel exactly once",()=>{
  const data=image();
  for(const y of [10,140])for(const x of [10,120])paint(data,x,y,70,80);
  const regions=splitWhiteRegions(data,W,H);
  assert.equal(regions.length,4);
  const cover=new Uint8Array(W*H);
  for(const r of regions)for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)cover[y*W+x]++;
  assert.ok(cover.every(n=>n===1));
  assert.equal(splitWhiteRegions(data,W,H,2).length,2);
});
test("Text-layer blocks retain words and keep far-away columns separate",()=>{
  const blocks=pdfTextBlocks([
    {text:"Alpha",x:10,y:20,w:42,h:12},{text:"Beta",x:57,y:20,w:30,h:12,end:true},
    {text:"Spalte 2",x:130,y:20,w:50,h:12,end:true},{text:"Weitere Zeile",x:10,y:36,w:80,h:12,end:true},
    {text:"Ende",x:130,y:36,w:30,h:12,end:true},
  ]);
  assert.equal(blocks.length,2);
  assert.match(blocks[0].text,/Alpha Beta\nWeitere Zeile/);
  assert.equal(blocks[1].text,"Spalte 2\nEnde");
});
