import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),{buildSCORM}=require("../desktop/scorm-bundle.cjs"),yauzl=require("yauzl");
async function entries(bytes){
  const z=await new Promise((ok,fail)=>yauzl.fromBuffer(bytes,{lazyEntries:true},(e,v)=>e?fail(e):ok(v)));
  const result=new Map();
  return new Promise((ok,fail)=>{
    z.on("error",fail);z.on("end",()=>ok(result));
    z.on("entry",e=>z.openReadStream(e,(error,s)=>{if(error)return fail(error);const chunks=[];s.on("data",c=>chunks.push(c));s.on("error",fail);s.on("end",()=>{result.set(e.fileName,Buffer.concat(chunks));z.readEntry()});}));
    z.readEntry();
  });
}
test("one-SCO package contains declared offline resources only; unknown apps and cameras fail closed",async()=>{
 const root=await mkdtemp(join(tmpdir(),"folio-scorm-unit-"));
 try{
  for(const dir of ["assets","pdfjs","legal","examples"])await mkdir(join(root,dir));
  await writeFile(join(root,"index.html"),'<html><head><meta http-equiv="Content-Security-Policy" content="script-src self"></head></html>');
  await writeFile(join(root,"folio-icon.png"),"icon");await writeFile(join(root,"assets","bundle.js"),"// code");
  await writeFile(join(root,"examples","other-lesson.json"),"NEVER EXPORT");
  const doc={name:"A & B",media:{unused:"secret"},slides:[{notes:"private",items:[{kind:"text",html:"Hello"}]}]};
  const zip=await entries(await buildSCORM(root,join(root,"apps"),doc));
  assert.deepEqual([...zip.keys()].sort(),["assets/bundle.js","folio-icon.png","imsmanifest.xml","index.html","pilot.json"]);
  assert.match(zip.get("imsmanifest.xml").toString(),/A &amp; B/);
  const manifest=zip.get("imsmanifest.xml").toString();
  for(const path of zip.keys())if(path!=="imsmanifest.xml")assert.ok(manifest.includes('href="'+path+'"'));
  const pilot=JSON.parse(zip.get("pilot.json"));assert.equal(pilot.doc.slides[0].notes,"");assert.deepEqual(pilot.doc.media,{});
  assert.match(zip.get("index.html").toString(),/name="folio-sco" content="1.2"/);
  for(const kind of ["camera","app"])await assert.rejects(buildSCORM(root,join(root,"apps"),{...doc,slides:[{items:[{kind}]}]}));
  for(const props of [{cropRect:{x:.5,y:0,w:.5,h:1}},{fit:"cover"},{cropZoom:2}]){
    await assert.rejects(buildSCORM(root,join(root,"apps"),{...doc,media:{img:"data:image/png;base64,abc"},slides:[{items:[{kind:"image",asset:"img",...props}]}]}),/Nicht gesicherter Bildausschnitt/);
  }
 }finally{await rm(root,{recursive:true,force:true});}
});
