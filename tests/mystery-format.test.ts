import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { canonicalMystery,readMystery,mysteryPngPayload,mysteryCrc32,legacyMysteryPayload } from "../src/mystery-format";
const original=readFileSync(new URL("./fixtures/mysteryboard-source.mysteryboard",import.meta.url));
function pack(raw:Buffer){
  const head=Buffer.alloc(40);head.set([77,66,88,3]);head.writeUInt32BE(raw.length,4);head.set(createHash("sha256").update(raw).digest(),8);return Buffer.concat([head,deflateSync(raw)]);
}
function chunk(type:string,data:Uint8Array){
  const h=Buffer.alloc(8);h.writeUInt32BE(data.length);h.write(type,4);
  const crc=Buffer.alloc(4);crc.writeUInt32BE(mysteryCrc32(Buffer.concat([h.subarray(4),data])));
  return Buffer.concat([h,data,crc]);
}
function png(payload?:Uint8Array){
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(1,0);ihdr.writeUInt32BE(1,4);ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(Buffer.from([0,255,255,255,255]))),...(payload?[chunk("mySt",payload)]:[]),chunk("IEND",Buffer.alloc(0))]);
}
test("Real MysteryBoard v3 authoring fixture imports with exact text and ordered card IDs",async()=>{
  const data=await readMystery(original);
  assert.equal(data.cards.length,2);
  assert.equal(data.title,"G-PDF-Seitenuebergreifend");
  assert.match(data.cards[0].text,/3,50 g/);
  assert.equal(data.cards[1].label,"V2");
  assert.equal(data.ordered,true);
  assert.deepEqual(await readMystery(mysteryPngPayload(png(pack(original)))!,true),data);
});
test("Ordinary PNG is not mistaken for a backup; legacy backups and corruption are rejected",async()=>{
  assert.equal(mysteryPngPayload(png()),null);
  const legacy=mysteryPngPayload(png(Buffer.from([77,66,83,1])))!;
  assert.ok(legacyMysteryPayload(legacy));await assert.rejects(readMystery(legacy,true),/keine Kartentexte/);
  const bad=pack(original);bad[10]^=1;await assert.rejects(readMystery(bad,true),/Prüfsumme/);
  const corrupted=png(pack(original));corrupted[corrupted.length-1]^=1;assert.throws(()=>mysteryPngPayload(corrupted),/prüfsumme/);
  const altered=JSON.parse(original.toString());altered.content.cards[0].text="Manipuliert";
  await assert.rejects(readMystery(Buffer.from(JSON.stringify(altered))),/Prüfsumme/);
});
test("Student state, images, tables, edge labels and hidden draft cards are parsed without guessing",async()=>{
  const draft=JSON.parse(original.toString()),c=draft.content;
  c.cards[0].table={caption:"Messung",headers:["A","B"],rows:[["1","2"]]};
  c.cards[0].image="data:image/png;base64,"+png().toString("base64");
  draft.contentHash=createHash("sha256").update(canonicalMystery(c)).digest("hex");
  const student={format:"MysteryBoard",formatVersion:3,kind:"student",content:c,contentHash:draft.contentHash,work:{schema:1,mystery:c.id,version:c.version,cards:[{id:1,x:80,y:10,color:2},{id:2,x:400,y:300,color:4}],edges:[{id:1,from:1,to:2,direction:1,label:"führt zu"}],categories:["","A","B","","",""]}};
  const data=await readMystery(Buffer.from(JSON.stringify(student)));
  assert.equal(data.cards[0].table?.rows[0][1],"2");
  assert.equal(data.cards[0].images.length,1);assert.equal(data.positions[0].color,2);
  assert.equal(data.edges[0].label,"führt zu");assert.equal(data.ordered,false);
  draft.author.hiddenCards=[2];const hidden=await readMystery(Buffer.from(JSON.stringify(draft)));assert.equal(hidden.omitted,1);assert.equal(hidden.cards.length,1);
});
