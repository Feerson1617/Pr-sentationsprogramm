import {fonts} from "./fonts";
import type {Doc,Item} from "./model";
export const valueAxes=["left","right","top","bottom"] as const;
export type ValueAxis=typeof valueAxes[number];
export type ValueCoordinate="x"|"y";
export const valueLimit=12;
export const valueBlue="#2864b5";
export const valueColors:Readonly<Record<string,string>>={"#2864b5":"Blau","#b28705":"Gelb","#378257":"Grün","#b34242":"Rot","#8555a9":"Violett","#ce7133":"Orange","#268d96":"Türkis","#363c42":"Anthrazit"};
export type NameMode="number"|"name"|"both"|"none";
export type MethodStyle={font?:string;size?:number;color?:string;bold?:boolean;italic?:boolean;underline?:boolean;align?:"left"|"center"|"right";dx?:number;dy?:number};
export type Assessment={fields:boolean;inks:string[];opacity:number;rings:boolean[];dashed:boolean;width:number};
export const defaultAssessment=():Assessment=>({fields:true,inks:["#46a86c","#d99b32","#428bce"],opacity:22,rings:[true,true,true,true],dashed:true,width:5});
export type Triangle={assessment?:Assessment;dimensions:string[];scales:string[];colors:string[];background:string;line:string;stroke:number;grid:boolean;guides:boolean};
export const triangleKeys=["d0","d1","d2","s0","s1","s2"] as const;
export type MethodKey=ValueAxis|ValueCoordinate|typeof triangleKeys[number];
export type ValuePosition={z?:number;fill?:boolean;mode?:NameMode;id:number;name:string;x:number;y:number;color:string;hatch:boolean};
export type ValueSquare={triangle?:Triangle;titles?:{x:string;y:string};styles?:Record<string,MethodStyle>;version:1;axes:Record<ValueAxis,string>;next:number;positions:ValuePosition[]};
export type ValueAction=
  |{type:"triangle";patch:Partial<Triangle>}
  |{type:"move";z?:number;id:number;x:number;y:number}
  |{type:"style";key:string;patch:MethodStyle}
  |{type:"mode";id:number;mode:NameMode}
  |{type:"axis";axis:MethodKey;text:string}
  |{type:"add";z?:number;x:number;y:number}
  |{type:"name";id:number;text:string}
  |{type:"color";id:number;color:string}
  |{type:"fill";id:number;value:boolean}
  |{type:"hatch";id:number;value:boolean}
  |{type:"allHatch";value:boolean}
  |{type:"correct";id:number;axis:ValueCoordinate;value:number}
  |{type:"remove";id:number};
export const emptyValueSquare=():ValueSquare=>({version:1,axes:{left:"",right:"",top:"",bottom:""},next:1,positions:[]});
export const emptyTriangle=():ValueSquare=>({...emptyValueSquare(),triangle:{
 dimensions:["Ökologie","Ökonomie","Soziales"],scales:["","",""],colors:["#277353","#285fad","#a55021"],background:"#fffdf8",line:"#53685e",stroke:3,grid:false,guides:false
}});
export function emptyAssessment():ValueSquare{
 const board=emptyTriangle();
 board.triangle!.assessment=defaultAssessment();
 board.triangle!.colors=["#23724a","#9c6819","#245ea2"];
 return board;
}
export function valueText(text:string,limit=80){
  return text.replace(/[\x00-\x1f\x7f\s]+/gu," ").trim().slice(0,limit).replace(/[\uD800-\uDBFF]$/,"").trim();
}
const color=(s:unknown):s is string=>typeof s==="string"&&/^#[a-f0-9]{6}$/i.test(s);
const coordinate=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=-1&&n<=1;
const serial=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=1&&n<=1_000_000;
const record=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==="object"&&!Array.isArray(o);
const exact=(o:Record<string,unknown>,keys:string[])=>Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function optional(o:Record<string,unknown>,required:string[],extras:string[]){
 return required.every(k=>Object.hasOwn(o,k))&&Object.keys(o).every(k=>required.includes(k)||extras.includes(k));
}
const safeText=(s:unknown)=>typeof s==="string"&&valueText(s)===s;
function validTriangle(t:unknown){
 const triple=(v:unknown,check:(s:unknown)=>boolean)=>Array.isArray(v)&&v.length===3&&[0,1,2].every(i=>check(v[i]));
 if(!record(t))return false;
 const a=t.assessment;
 if(a!==undefined){
   if(!record(a)||!exact(a,["fields","inks","opacity","rings","dashed","width"])||
     typeof a.fields!=="boolean"||typeof a.dashed!=="boolean"||!triple(a.inks,color)||
     typeof a.opacity!=="number"||!(a.opacity>=0&&a.opacity<=100)||
     typeof a.width!=="number"||!(a.width>=1&&a.width<=16)||
     !Array.isArray(a.rings)||a.rings.length!==4||![...a.rings].every(b=>typeof b==="boolean"))return false;
 }
 return optional(t,["dimensions","scales","colors","background","line","stroke","grid","guides"],["assessment"])&&
  triple(t.dimensions,safeText)&&triple(t.scales,safeText)&&triple(t.colors,color)&&color(t.line)&&color(t.background)&&
  typeof t.stroke==="number"&&t.stroke>=1&&t.stroke<=16&&typeof t.grid==="boolean"&&typeof t.guides==="boolean";
}
function validStyle(v:unknown){
 return record(v)&&Object.entries(v).every(([key,a])=>{
  switch(key){
   case "font":return typeof a==="string"&&fonts.includes(a);
   case "size":return typeof a==="number"&&a>=6&&a<=160;
   case "italic":case "bold":case "underline":return typeof a==="boolean";
   case "color":return color(a);
   case "align":return a==="left"||a==="center"||a==="right";
   case "dx":case "dy":return coordinate(a);
   default:return false;
  }
 });
}
export function validValueSquare(o:unknown):o is ValueSquare{
  if(!record(o)||!optional(o,["version","axes","next","positions"],["titles","styles","triangle"])||o.version!==1||!serial(o.next)||
    !record(o.axes)||!exact(o.axes,[...valueAxes])||!valueAxes.every(k=>typeof (o.axes as Record<string,unknown>)[k]==="string"&&valueText((o.axes as Record<string,string>)[k])===(o.axes as Record<string,string>)[k])||
    !Array.isArray(o.positions)||o.positions.length>valueLimit)return false;
  if(o.triangle!==undefined&&!validTriangle(o.triangle))return false;
  if(o.titles!==undefined&&(!record(o.titles)||!exact(o.titles,["x","y"])||!safeText(o.titles.x)||!safeText(o.titles.y)))return false;
  const keys=new Set<string>(o.triangle?triangleKeys:[...valueAxes,"x","y"]);
  const assessment=(o.triangle as Triangle|undefined)?.assessment;
  const seen=new Set<number>(),next=o.next;
  if(!o.positions.every(p=>{
    if(!record(p)||!optional(p,["id","name","x","y","color","hatch"],assessment?["mode","z","fill"]:["mode"])||!serial(p.id)||p.id>=next||seen.has(p.id)||
      typeof p.name!=="string"||!p.name||valueText(p.name)!==p.name||!coordinate(p.x)||!coordinate(p.y)||!color(p.color)||typeof p.hatch!=="boolean")return false;
    if(assessment){
      if(p.x<0||p.y<0||!coordinate(p.z)||p.z<0||(p.fill!==undefined&&typeof p.fill!=="boolean"))return false;
    }else if(o.triangle&&(p.x<0||p.y<0||p.x+p.y>1))return false;
    if(p.mode!==undefined&&!(["name","number","both","none"] as unknown[]).includes(p.mode))return false;
    keys.add("tag"+p.id);keys.add("legend"+p.id);
    seen.add(p.id);return true;
  }))return false;
  return o.styles===undefined||(record(o.styles)&&Object.entries(o.styles).every(([k,s])=>keys.has(k)&&validStyle(s)));
}
function position(plan:ValueSquare,{x,y,z}:ValuePoint&{z?:number}){
 if(plan.triangle?.assessment){
   if(z===undefined||![x,y,z].every(v=>coordinate(v)&&v>=0))throw Error("Drei Achsenwerte von 0 bis 1 erforderlich.");
   return {x,y,z};
 }
 if(z!==undefined)throw Error("Unerwartete dritte Koordinate.");
 if(!plan.triangle)return {x:normalizedCoordinate(x),y:normalizedCoordinate(y)};
 // Two barycentric weights. The third is always the remainder.
 if(x<0||y<0||x+y>1+1e-10)throw Error("Position außerhalb des Dreiecks.");
 const a=Math.round(x*100000);
 return {x:a/100000,y:Math.min(100000-a,Math.round(y*100000))/100000};

}
export function normalizedCoordinate(n:number){
  if(!Number.isFinite(n))throw Error("Ungültige Achsenposition.");
  const rounded=Math.round(Math.max(-1,Math.min(1,n))*100)/100;
  return rounded===0?0:rounded;
}
export function changeValueSquare(old:ValueSquare,action:ValueAction):ValueSquare{
  if(!validValueSquare(old))throw Error("Ungültiges Wertequadrat.");
  const next=structuredClone(old);
  if(action.type==="axis"){
    const key=action.axis,text=valueText(action.text);
    if(next.triangle){
      if(!triangleKeys.some(k=>k===key))throw Error("Unbekannte Dimension.");
      next.triangle[key[0]==="d"?"dimensions":"scales"][Number(key[1])]=text;
    }else if(key==="x"||key==="y")(next.titles??={x:"",y:""})[key]=text;
    else if(valueAxes.some(k=>k===key))next.axes[key as ValueAxis]=text;
    else throw Error("Unbekanntes Achsenende.");
  }else if(action.type==="style"){
    next.styles={...next.styles,[action.key]:{...next.styles?.[action.key],...action.patch}};
  }else if(action.type==="triangle"){
    if(!next.triangle)throw Error("Dreieck fehlt.");
    next.triangle={...next.triangle,...structuredClone(action.patch)};
    if(!next.triangle.assessment)delete next.triangle.assessment;
  }else if(action.type==="add"){
    if(next.positions.length>=valueLimit||next.next>=1_000_000)throw Error("Maximal zwölf Gruppenpositionen.");
    const id=next.next++;
    next.positions.push({id,name:"Gruppe "+id,...position(next,action),color:next.triangle?Object.keys(valueColors)[(id-1)%8]:valueBlue,hatch:false});
  }else if(action.type==="allHatch")next.positions.forEach(p=>p.hatch=action.value);
  else{
    const p=next.positions.find(p=>p.id===action.id);
    if(!p)throw Error("Gruppenposition fehlt.");
    if(action.type==="name")p.name=valueText(action.text)||"Gruppe "+p.id;
    if(action.type==="color")p.color=action.color;
    if(action.type==="fill")p.fill=action.value;
    if(action.type==="hatch")p.hatch=action.value;
    if(action.type==="mode")p.mode=action.mode;
    if(action.type==="move"&&next.triangle)Object.assign(p,position(next,action));
    if(action.type==="correct"&&!next.triangle)p[action.axis]=normalizedCoordinate(action.value);
    if(action.type==="remove"){
      next.positions=next.positions.filter(g=>g.id!==action.id);
      if(next.styles){delete next.styles["tag"+p.id];delete next.styles["legend"+p.id]}
    }
  }
  if(!validValueSquare(next))throw Error("Ungültige Gruppenposition.");
  return next;
}
export function valueSource(doc:Doc,legend:Item):Item|undefined{
  return doc.slides.flatMap(s=>s.items).find(it=>it.id===legend.valueSource&&it.kind==="valueSquare"&&it.valueSquare);
}
export function remapValueLegend(it:Item,ids:Map<string,string>,keep=false){
  if(!it.valueSource)return;
  const id=ids.get(it.valueSource);
  if(id)it.valueSource=id;else if(!keep)delete it.valueSource;
}
export function includeValueLegends(items:Item[],selected:ReadonlySet<string>){
  return items.filter(it=>selected.has(it.id)||(it.kind==="valueLegend"&&!!it.valueSource&&selected.has(it.valueSource)));
}
/** One completed pair of taps is one durable document edit. Unfinished taps
 * and temporary highlight live only in the component. */
export function applyValueAction(doc:Doc,id:string,action:ValueAction){
  const all=doc.slides.flatMap(s=>s.items),board=all.find(it=>it.id===id);
  if(!board||board.locked||!board.valueSquare)throw Error("Wertequadrat ist fixiert oder fehlt.");
  const next=changeValueSquare(board.valueSquare,action);
  if(JSON.stringify(next)===JSON.stringify(board.valueSquare))return;
  board.valueSquare=next;
  if(action.type==="add")for(const legend of all.filter(it=>it.kind==="valueLegend"&&it.valueSource===id&&!it.locked)){
    const row=Math.min(48,Math.max(28,legend.w/5.6));
    const height=Math.min(doc.height*.9,Math.max(legend.h,row*(next.positions.length+1.6)));
    if(height>legend.h){
      legend.h=height;
      if(legend.y>=0&&legend.y+height>doc.height)legend.y=Math.max(0,doc.height-height-8);
    }
  }
}
export type ValuePoint={x:number;y:number};
export function valueLayout(w:number,h:number){
  const span=Math.min(w*.62,h*.75)/2,cx=w/2,cy=h/2;
  return {cx,cy,span,left:cx-span,right:cx+span,top:cy-span,bottom:cy+span};
}
export function valueGeometry(w:number,h:number,p:Pick<ValuePosition,"x"|"y">){
  const g=valueLayout(w,h),x=g.cx+p.x*g.span,y=g.cy-p.y*g.span;
  return {x,y,cx:g.cx,cy:g.cy,rect:{x:Math.min(x,g.cx),y:Math.min(y,g.cy),w:Math.abs(x-g.cx),h:Math.abs(y-g.cy)}};
}
/** Pure geometry in normalized coordinates. A shared segment is drawn once
 * on its true coordinate; its owners remain independently editable. */
export type ValueSegment={axis:ValueCoordinate;fixed:number;from:number;to:number;members:ValuePosition[]};
export function valueSegments(positions:ValuePosition[]):ValueSegment[]{
  const tracks=new Map<string,{axis:ValueCoordinate;fixed:number;spans:{from:number;to:number;owner:ValuePosition}[]}>();
  for(const p of positions)for(const axis of ["x","y"] as const){
    // axis describes the direction of the segment, not the fixed coordinate.
    const n=p[axis],fixed=p[axis==="x"?"y":"x"];
    if(n===0)continue;
    const key=axis+":"+fixed;
    const track=tracks.get(key)??{axis,fixed,spans:[]};
    track.spans.push({from:Math.min(0,n),to:Math.max(0,n),owner:p});tracks.set(key,track);
  }
  const out:ValueSegment[]=[];
  for(const {axis,fixed,spans} of tracks.values()){
    const points=[...new Set(spans.flatMap(s=>[s.from,s.to]))].sort((a,b)=>a-b);
    for(let i=1;i<points.length;i++){
      const from=points[i-1],to=points[i];
      const members=spans.filter(s=>s.from<=from&&s.to>=to).map(s=>s.owner).sort((a,b)=>a.id-b.id);
      if(members.length)out.push({axis,fixed,from,to,members});
    }
  }
  return out;
}
export function valueSegmentPath(w:number,h:number,s:ValueSegment){
  const g=valueLayout(w,h),x=(n:number)=>g.cx+n*g.span,y=(n:number)=>g.cy-n*g.span;
  return s.axis==="x"?`M${x(s.from)} ${y(s.fixed)} H${x(s.to)}`:`M${x(s.fixed)} ${y(s.from)} V${y(s.to)}`;
}
export type ValueMarker={x:number;y:number;members:ValuePosition[]};
export function valueMarkers(positions:ValuePosition[]):ValueMarker[]{
  const markers=new Map<string,ValueMarker>();
  for(const p of positions)for(const [x,y] of [[p.x,0],[0,p.y],[p.x,p.y]]){
    const key=x+":"+y,marker=markers.get(key)??{x,y,members:[]};
    if(!marker.members.some(owner=>owner.id===p.id))marker.members.push(p);
    markers.set(key,marker);
  }
  return [...markers.values()];
}
export type HatchTile={left:number;right:number;bottom:number;top:number};
export type HatchRegion={members:ValuePosition[];tiles:HatchTile[]};
/** Partition the union into disjoint regions. Identical and partially
 * overlapping areas never multiply hatch density. At most 13 × 13 cells. */
export function valueHatchRegions(positions:ValuePosition[]):HatchRegion[]{
  const hatched=positions.filter(p=>p.hatch&&p.x!==0&&p.y!==0);
  const xs=[...new Set([0,...hatched.map(p=>p.x)])].sort((a,b)=>a-b);
  const ys=[...new Set([0,...hatched.map(p=>p.y)])].sort((a,b)=>a-b);
  const regions=new Map<string,HatchRegion>();
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
    const tile={left:xs[i-1],right:xs[i],bottom:ys[j-1],top:ys[j]};
    const members=hatched.filter(p=>Math.min(0,p.x)<=tile.left&&Math.max(0,p.x)>=tile.right&&Math.min(0,p.y)<=tile.bottom&&Math.max(0,p.y)>=tile.top).sort((a,b)=>a.id-b.id);
    if(!members.length)continue;
    const key=members.map(p=>p.id).join(" "),region=regions.get(key)??{members,tiles:[]};
    region.tiles.push(tile);regions.set(key,region);
  }
  return [...regions.values()];
}
export function hatchRegionPath(w:number,h:number,region:HatchRegion){
  const g=valueLayout(w,h),x=(n:number)=>g.cx+n*g.span,y=(n:number)=>g.cy-n*g.span;
  return region.tiles.map(t=>`M${x(t.left)} ${y(t.top)} H${x(t.right)} V${y(t.bottom)} H${x(t.left)} Z`).join(" ");
}
/** Resolve the nearest finite axis, independent of which SVG hit rectangle
 * happens to be painted last. Only at the true origin/tie use the pending
 * axis preference. Tapping the origin twice is a legitimate pair (0,0). */
export function pickValueAxis(w:number,h:number,point:ValuePoint,hit:number,preferred:ValueCoordinate="x",tieTolerance=0.75):{axis:ValueCoordinate;value:number}|undefined{
  const g=valueLayout(w,h);
  const dx=point.x-g.cx,dy=point.y-g.cy;
  const distanceX=Math.hypot(dy,Math.max(0,Math.abs(dx)-g.span));
  const distanceY=Math.hypot(dx,Math.max(0,Math.abs(dy)-g.span));
  if(Math.min(distanceX,distanceY)>hit/2)return undefined;
  const tied=Math.abs(distanceX-distanceY)<=tieTolerance&&distanceX<=hit/2&&distanceY<=hit/2;
  const axis=tied?preferred:distanceX<distanceY?"x":"y";
  const origin=Math.abs(dx)<=tieTolerance&&Math.abs(dy)<=tieTolerance;
  return {axis,value:origin?0:normalizedCoordinate((axis==="x"?dx:-dy)/g.span)};
}
export function valueControlPositions(w:number,h:number,positions:ValuePosition[],diameter:number){
  const r=diameter/2,layout=valueLayout(w,h),result=new Map<number,ValuePoint>();
  const corners=positions.map(p=>valueGeometry(w,h,p));
  // Buttons may move, but the measured contours must stay visible. A
  // coincident group adds no new obstacle, irrespective of its color.
  const tracks=[...new Map(corners.map(q=>[q.x+":"+q.y,q])).values()];
  const clearance=r*.82+Math.max(2,Math.min(w,h)*.0085);
  const axisHalf=Math.max(Math.min(w,h)*.039, r*.88);
  const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
  for(const [index,p] of positions.entries()){
    const corner=corners[index];
    const candidates:ValuePoint[]=[];
    const otherPoints=[...result.values()];
    // Search all four quadrants, including the free space beside the plot.
    // Avoid the label and instruction rows as well as both axis hit corridors.
    const add=(x:number,y:number)=>candidates.push({x:clamp(x,r,w-r),y:clamp(y,r,h-r)});
    for(let n=0;n<12;n++){
      const angle=Math.PI*2*n/12;
      add(corner.x+Math.cos(angle)*(r*1.65),corner.y+Math.sin(angle)*(r*1.65));
    }
    const columns=clamp(Math.ceil(w/r),2,40),rows=clamp(Math.ceil(h/r),2,40);
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++)
      add(r+col*(w-2*r)/(columns-1),r+row*(h-2*r)/(rows-1));
    let best=candidates[0],lowest=Infinity;
    for(const c of candidates){
      const dx=Math.abs(c.x-layout.cx),dy=Math.abs(c.y-layout.cy);
      const touchesLabel=dx<layout.span+r&&(c.y<layout.top||c.y>layout.bottom);
      const axisOverlap=Math.max(0,r+axisHalf-Math.min(dx,dy));
      let overlap=0;
      for(const q of otherPoints)overlap+=Math.max(0,diameter+2-Math.hypot(c.x-q.x,c.y-q.y));
      let intrusion=0;
      for(const q of tracks){
        const x=Math.abs(c.x-q.x),y=Math.abs(c.y-q.y);
        overlap+=Math.max(0,r+Math.min(w,h)*.017-Math.hypot(x,y));
        if(x<clearance||y<clearance){
          const dX=Math.max(q.rect.x-c.x,0,c.x-q.rect.x-q.rect.w);
          const dY=Math.max(q.rect.y-c.y,0,c.y-q.rect.y-q.rect.h);
          intrusion=Math.max(intrusion,clearance-Math.min(Math.hypot(x,dY),Math.hypot(y,dX)));
        }
      }
      const cost=1000*(overlap+axisOverlap+(touchesLabel?r:0))+50*intrusion+Math.hypot(c.x-corner.x,c.y-corner.y);
      if(cost<lowest){lowest=cost;best=c;}
    }
    result.set(p.id,best);
  }
  return result;
}
export function valuePattern(id:number){
  const patterns=[{angle:45,space:11,dash:""},{angle:-45,space:12,dash:"12 5"},{angle:0,space:13,dash:"3 4"},{angle:90,space:14,dash:"17 5 3 5"},{angle:26,space:15,dash:"7 4"},{angle:-26,space:16,dash:"20 6"}];
  return patterns[(id-1)%patterns.length];
}
