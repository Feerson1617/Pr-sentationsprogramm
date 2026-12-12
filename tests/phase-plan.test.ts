import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {preparedPhaseRevision} from "../src/phase-plan";
import {defaultPhasePlan,normalizePhaseName,validPhasePlan,supportsPreparedPhases,preparedPhaseUrl,legacyPhaseWidget} from "../src/phase-plan";
import {blank,item,copyItems,startLive,endLive,type Workspace} from "../src/model";
const revision="a".repeat(64),ref={id:"app",rev:revision,entry:"arbeitsphasen.html",name:"Arbeitsphasen"};
const url="folio-app://12345678-1234-1234-1234-123456789abc/arbeitsphasen.html";
test("Prepared plan stores only validated settings, not runtime state",()=>{
  const plan=defaultPhasePlan();assert.ok(validPhasePlan(plan));
  assert.equal(normalizePhaseName("  Biologie\n  Versuch  "),"Biologie Versuch");
  for(const bad of [{...plan,deadline:100},{...plan,phases:[]},{...plan,phases:[{name:"X",minutes:0,form:""}]},{...plan,phases:[{name:"X",minutes:2.5,form:""}]},{...plan,phases:[{name:"X",minutes:2,form:"Fremd"}]},{...plan,color:"red"}])assert.equal(validPhasePlan(bad),false);
  assert.ok(validPhasePlan({...plan,phases:[{name:"X",minutes:1,form:"Plenum"}]}));
});
test("Only the exact trusted local phase revision receives the bounded plan",()=>{
  const plan=defaultPhasePlan();assert.equal(supportsPreparedPhases(ref,revision),true);
  const frame=preparedPhaseUrl(url,ref,plan,revision)!;
  assert.ok(frame.startsWith(url+"#folio-phase="));
  assert.deepEqual(JSON.parse(decodeURIComponent(frame.split("#folio-phase=")[1])),plan);
  assert.equal(preparedPhaseUrl("https://example.org/arbeitsphasen.html",ref,plan,revision),null);
  assert.equal(preparedPhaseUrl(url,{...ref,rev:"b".repeat(64)},plan,revision),null);
  assert.equal(preparedPhaseUrl(url,{...ref,entry:"index.html"},plan,revision),null);
  assert.equal(preparedPhaseUrl(url,ref,undefined,revision),url);
  assert.ok(legacyPhaseWidget({...ref,rev:"276cea9612e28a8f77c251672138536e1db943c28eaa9fa07e732da2a397d793"}));
});
test("Prepared phase configuration survives copying and lesson persistence independently of live clocks",()=>{
  const doc=blank(),phase=item("app",{app:ref,phasePlan:defaultPhasePlan()});
  doc.slides[0].items=[phase];
  const w:Workspace={version:1,entries:[{doc,folder:"",favorite:false,touched:0}],folders:[],active:doc.id,live:null};
  const copy=copyItems([phase])[0];assert.deepEqual(copy.phasePlan,phase.phasePlan);assert.notEqual(copy.phasePlan,phase.phasePlan);
  const live=startLive(w,0);live.live!.doc.slides[0].items.push(item("app",{app:ref,phasePlan:defaultPhasePlan(),temporary:true}));
  const saved=endLive(live,"apply").entries[0].doc;
  assert.equal(saved.slides[0].items.length,1);assert.deepEqual(saved.slides[0].items[0].phasePlan,phase.phasePlan);
});

test("Bundled phase plan protocol is pinned to the tested manifest",async()=>{
  const entry="arbeitsphasen.html",hash=(value:string|Buffer)=>createHash("sha256").update(value).digest("hex");
  const content=await readFile(new URL("../public/unterricht/"+entry,import.meta.url));
  assert.equal(hash(JSON.stringify({version:1,files:[[entry,hash(content)]]})),preparedPhaseRevision);
  assert.ok(supportsPreparedPhases({...ref,rev:preparedPhaseRevision}));
  assert.ok(preparedPhaseUrl(url,{...ref,rev:preparedPhaseRevision},defaultPhasePlan())?.includes("#folio-phase="));
});
