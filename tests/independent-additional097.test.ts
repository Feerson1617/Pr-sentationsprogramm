import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {blank,slide,item,startLive,endLive,copyItems,documentIds as usedIds} from '../src/model';
import {strokeItem,eraseHit,steps,navigateStep} from '../src/board';
import {stackItems} from '../src/layers';
import {readDoc,readWorkspace} from '../src/validation';
import {LibraryStore} from './library-adapter';
const entry=doc=>({doc,folder:'',favorite:false,touched:1});
const workspace=doc=>({version:1,folders:[],entries:[entry(doc)],active:doc.id,live:null});
test('097-01: an eraser must not remove a horizontal stroke several pixels outside its visible thickness after horizontal stretching',()=>{
 const p=strokeItem([[10,20],[110,20]],'pen','#000000',4);p.w*=4;
 const d=blank();d.slides[0].items.push(p);assert.ok(readDoc(d));
 assert.ok(eraseHit(p,[100,20],[120,20],1));
 assert.equal(eraseHit(p,[100,26],[120,26],1),false,'Visible stroke extends only about 2 units vertically, plus eraser radius 1; horizontal stretch must not increase the vertical hit distance to 9');
});
test('097-02: reveal step persists through actual disk session update and fresh store',async t=>{
 const dir=await fs.mkdtemp(join(tmpdir(),'folio-097-step-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const root=join(dir,'root'),local=join(dir,'local'),store=new LibraryStore(root,local);await store.open();
 const d=blank();d.slides[0].items.push(item('timer',{reveal:2}));await store.save({changes:[{type:'project',id:d.id,value:entry(d)}],active:d.id,live:null});
 await store.save({changes:[],active:d.id,live:{doc:d,index:0,step:0,clocks:{}}});
 await store.save({changes:[],active:d.id,live:{index:0,step:2,clocks:{}},reuseLiveDoc:true});
 const restored=await new LibraryStore(root,local).open();const warnings=[];const validated=await readWorkspace(restored,warnings);
 assert.equal(validated.live.step,2);assert.deepEqual(warnings,[]);
});
test('097-03: temporary global application removed at end of live session; annotation and valid layer order retained',()=>{
 const d=blank(),a=d.slides[0],b=slide();d.slides.push(b);const s=startLive(workspace(d),0);const l=s.live.doc;const model=item('app',{global:true,temporary:true,app:{id:'demo',rev:'a'.repeat(64),entry:'index.html',name:'Modell'}});const ink=strokeItem([[12,15],[30,40]],'pen','#000000',4);
 l.slides[0].items.push(model,ink);l.slides[0].order=[model.id,ink.id];l.slides[1].order=[model.id];
 const result=endLive(s,'copy','Stunde').entries.at(-1).doc;assert.ok(readDoc(result));assert.deepEqual(result.slides[0].items.map(i=>i.kind),['ink']);assert.deepEqual(result.slides[1].order,[]);assert.deepEqual(d.slides[0].items,[]);
});
test('097-04: grouped timer and ink copied with fresh IDs, unchanged source, reveal configuration preserved',()=>{
 const d=blank();const a=strokeItem([[20,30],[80,40]],'marker','#f1be26',20);const b=item('timer',{seconds:30,reveal:4});a.group=b.group='lesson-group';d.slides[0].items.push(a,b);const before=structuredClone(d);const copies=copyItems([a,b],24,usedIds(d));assert.notEqual(copies[0].group,a.group);assert.equal(copies[0].group,copies[1].group);assert.equal(copies[1].seconds,30);assert.equal(copies[1].reveal,4);assert.deepEqual(copies[0].ink,a.ink);assert.deepEqual(d,before);d.slides[0].items.push(...copies);assert.ok(readDoc(d));
});
