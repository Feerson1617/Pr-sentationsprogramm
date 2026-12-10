import {test} from 'node:test';
import assert from 'node:assert/strict';
import "./library-adapter";
import {blank,slide,item,copyItems,documentIds as usedIds,startLive,endLive,clockAction,remaining} from "../src/model";
import {strokeItem,eraseHit} from "../src/board";
import {readDoc} from "../src/validation";
import {grips,selectionFrame,gripPoint,resizeSelection} from "../src/transform";
import {outerBox} from "../src/geometry";
import {captureSlides,insertSlides} from "../src/slide-transfer";
import {acquireVideo,stopVideo,renderCrop} from "../src/camera/capture";
const almost=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const apply=(items,grip,delta)=>{let {changes}=resizeSelection(items,grip,delta);return items.map(it=>({...it,...changes.get(it.id)}))};
const deltaFor=(it,grip,ratio)=>{const [hx,hy]=grips[grip],f=selectionFrame([it]),a=gripPoint(f,-hx,-hy),b=gripPoint(f,hx,hy);return {x:(b.x-a.x)*(ratio-1),y:(b.y-a.y)*(ratio-1)}};
const workspace=doc=>({version:1,folders:[],active:doc.id,entries:[{doc,folder:'',favorite:false,touched:1}],live:null});
// Exercise actual compiled resize logic rather than a reimplementation.
test('F8-01: every corner and side of a single timer retains anchor, appropriate dimensions, duration and validity',()=>{
 for(const angle of [0,30,90,-71])for(const grip of Object.keys(grips))for(const ratio of [.65,1.8]){const it=item('timer',{x:130,y:190,rotation:angle,w:250,h:260,seconds:180});const [hx,hy]=grips[grip];let a=gripPoint(selectionFrame([it]),-hx,-hy);let [after]=apply([it],grip,deltaFor(it,grip,ratio));let b=gripPoint(selectionFrame([after]),-hx,-hy);almost(a.x,b.x);almost(a.y,b.y);almost(after.w,it.w*(hx?ratio:1));almost(after.h,it.h*(hy?ratio:1));assert.equal(after.seconds,180);let d=blank();d.slides[0].items=[after];readDoc(d)}
});
test('F8-02: grouped rotated timers must preserve practical minimum dimensions during side resizing',()=>{
 const t=item('timer',{x:40,y:40,w:240,h:250,rotation:30}),s=item('shape',{x:380,y:50,w:180,h:140}),before=[t,s];let f=selectionFrame(before);let [after]=apply(before,'e',{x:-f.w*.8,y:0});assert.ok(after.w>=104&&after.h>=104,`Timer width ${after.w}, height ${after.h}; individual timer minimum is 104`);
});
test('F8-03: pure resize should not produce an invalid object position at a supported geometry boundary',()=>{
 const it=item('shape',{x:-999990,y:50,w:260,h:160});let d=blank();d.slides[0].items=[it];readDoc(d);d.slides[0].items=apply([it],'w',{x:-100,y:0});readDoc(d);
});
test('F8-04: proportional scaling of ink keeps internal coordinates and valid visible geometry',()=>{
 let it=strokeItem([[10,20],[30,40],[70,50]],'pen','#123456',4);let [after]=apply([it],'se',deltaFor(it,'se',2));assert.deepEqual(after.ink,it.ink);almost(after.w,it.w*2);almost(after.h,it.h*2);almost(after.strokeWidth,it.strokeWidth);let d=blank();d.slides[0].items=[after];readDoc(d);assert.ok(eraseHit(after,[after.x+8,after.y+8],[after.x+8,after.y+8],1));
});
test('F8-05: rotated ink eraser has no false positive above a horizontally stretched stroke',()=>{
 let it=strokeItem([[10,20],[110,20]],'pen','#000000',4);it.w*=5;it.rotation=90;const x=it.x+it.w/2,y=it.y+it.h/2;assert.ok(eraseHit(it,[x,y-20],[x,y+20],1));assert.equal(eraseHit(it,[x+7,y-20],[x+7,y+20],1),false);
});
test('F8-06: mixed group corner scaling preserves locked anchor and actual relative member centers, including 45° member',()=>{
 const items=[item('shape',{x:60,y:40,w:180,h:180,rotation:45,strokeWidth:5}),item('camera',{x:500,y:160,w:300,h:200}),item('timer',{x:300,y:430,w:240,h:250})];let f=selectionFrame(items);const a=gripPoint(f,-1,-1),b=gripPoint(f,1,1);const after=apply(items,'se',{x:(b.x-a.x)*.5,y:(b.y-a.y)*.5});let g=selectionFrame(after);almost(g.x,f.x);almost(g.y,f.y);almost(g.w,f.w*1.5);almost(g.h,f.h*1.5);almost(after[0].strokeWidth,7.5);after.forEach((v,i)=>{almost(v.x+v.w/2-g.x,(items[i].x+items[i].w/2-f.x)*1.5);almost(v.y+v.h/2-g.y,(items[i].y+items[i].h/2-f.y)*1.5)});let d=blank();d.slides[0].items=after;readDoc(d);
});
test('F8-07: camera copying, transfer and session save keep only permitted configuration',()=>{
 const d=blank();let c=item('camera',{rotation:20,global:true,group:'test-group'});d.slides[0].items=[c];d.slides.push(slide());let dupe=copyItems([c],24,usedIds(d));assert.notEqual(dupe[0].id,c.id);let target=blank();insertSlides(target,captureSlides(d,[d.slides[1].id]),0);readDoc(target);assert.ok(target.slides[0].items.some(x=>x.kind==='camera'));assert.deepEqual(target.media,{});let state=startLive(workspace(d),0);let saved=endLive(state,'copy','Test').entries.at(-1).doc;readDoc(saved);assert.deepEqual(saved.media,{});
});
test('F8-08: expired timer remains expired through all resize grips, independent of geometry',()=>{
 const t=item('timer',{seconds:20});const clock=clockAction(undefined,t.seconds,0,'toggle');for(const grip of Object.keys(grips)){const [v]=apply([t],grip,deltaFor(t,grip,1.4));assert.equal(remaining(clock,v.seconds,22000),0);assert.equal(v.id,t.id);assert.equal(v.seconds,t.seconds)}
});
// Simulate external browser APIs only at the API boundary, not the tested function.
test('F8-09: camera acquisition requests video only, exact chosen device, and releases native grant',async()=>{
 const calls=[];const stream={getTracks:()=>[]};globalThis.window={folioDesktop:{camera:{acquire:async()=>{calls.push('grant');return 'grant123'},release:async key=>calls.push(['release',key])}}};Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia:async opts=>{calls.push(opts);return stream}}},configurable:true});assert.equal(await acquireVideo('camera-A'),stream);assert.deepEqual(calls,['grant',{audio:false,video:{deviceId:{exact:'camera-A'},width:{ideal:3840},height:{ideal:2160},frameRate:{ideal:30}}},['release','grant123']]);
});
test('F8-10: failed camera API acquisition releases the native grant and stops an acquired stream if grant release fails',async()=>{
 let released=0,stopped=0;globalThis.window={folioDesktop:{camera:{acquire:async()=> 'g',release:async()=>{released++}}}};Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia:async()=>{throw Error('device absent')}}},configurable:true});await assert.rejects(acquireVideo('no'),/device absent/);assert.equal(released,1);window.folioDesktop.camera.release=async()=>{throw Error('release failed')};navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){stopped++}}]});await assert.rejects(acquireVideo(''),/release failed/);assert.equal(stopped,1);
});
test('F8-11: cropping and rotation use the selected in-memory source and correct output dimensions (Canvas API mock)',()=>{
 const calls=[];const source={width:1920,height:1080};const output={width:0,height:0,getContext:()=>({translate:(...a)=>calls.push(['translate',...a]),rotate:a=>calls.push(['rotate',a]),drawImage:(...a)=>calls.push(['drawImage',...a])})};renderCrop(output,source,2,1,100,0);assert.equal(output.width,540);assert.equal(output.height,960);assert.deepEqual(calls,[['translate',270,480],['rotate',Math.PI/2],['drawImage',source,960,0,960,540,-480,-270,960,540]]);
});
