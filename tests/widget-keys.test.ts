import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {supportsKeys} from "../desktop/widget-keys.cjs";

test("Tastatur nur für die zwei geprüften Werkzeuge in unveränderter Fassung",async()=>{
  const hash=(bytes:string|Buffer)=>createHash("sha256").update(bytes).digest("hex");
  for(const entry of ["gruppen.html","arbeitsphasen.html"]){
    const data=await readFile("public/unterricht/"+entry);
    const revision=(bytes:Buffer)=>hash(JSON.stringify({version:1,files:[[entry,hash(bytes)]]}));
    const rev=revision(data);
    assert.ok(supportsKeys({entry, rev}));
    assert.ok(!supportsKeys({entry:"import.html", rev}));
    assert.ok(!supportsKeys({entry, rev:revision(Buffer.concat([data,Buffer.from(" ")]))}));
    assert.ok(!supportsKeys({entry,rev:"0".repeat(64)}));
  }
});
