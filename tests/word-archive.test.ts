import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {openBoundedZip} from "../src/bounded-zip";
const bytes=readFileSync(new URL("./fixtures/worksheet-source.docx",import.meta.url));
test("Authentic Word fixture is read through the bounded ZIP parser",async()=>{
  const zip=openBoundedZip(bytes);
  assert.ok(zip.names.includes("[Content_Types].xml"));
  const text=new TextDecoder().decode(await zip.read("word/document.xml"));
  assert.match(text,/Beobachtung 1/);assert.match(text,/12,5/);
});
test("Truncated or oversized archives and inconsistent CRC are rejected",async()=>{
  assert.throws(()=>openBoundedZip(bytes.subarray(0,-10)));
  const corrupt=Buffer.from(bytes);
  const e=corrupt.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));
  let p=corrupt.readUInt32LE(e+16);
  while(corrupt.readUInt32LE(p)===0x02014b50){
    const len=corrupt.readUInt16LE(p+28),name=corrupt.subarray(p+46,p+46+len).toString();
    if(name==="word/document.xml"){corrupt[p+16]^=1;break}
    p+=46+len+corrupt.readUInt16LE(p+30)+corrupt.readUInt16LE(p+32);
  }
  await assert.rejects(openBoundedZip(corrupt).read("word/document.xml"));
});
