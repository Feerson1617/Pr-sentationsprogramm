import type {Doc,Item} from "./model";
export const valueAxes=["left","right","top","bottom"] as const;
export type ValueAxis=typeof valueAxes[number];
export type ValueCoordinate="x"|"y";
export const valueLimit=12;
export const valueBlue="#2864b5";
export const valueColors:Readonly<Record<string,string>>={"#2864b5":"Blau","#b28705":"Gelb","#378257":"Grün","#b34242":"Rot","#8555a9":"Violett","#ce7133":"Orange","#268d96":"Türkis","#363c42":"Anthrazit"};
export type ValuePosition={id:number;name:string;x:number;y:number;color:string;hatch:boolean};
export type ValueSquare={version:1;axes:Record<ValueAxis,string>;next:number;positions:ValuePosition[]};
export type ValueAction=
  |{type:"axis";axis:ValueAxis;text:string}
  |{type:"add";x:number;y:number}
  |{type:"name";id:number;text:string}
  |{type:"color";id:number;color:string}
  |{type:"hatch";id:number;value:boolean}
  |{type:"allHatch";value:boolean}
  |{type:"correct";id:number;axis:ValueCoordinate;value:number}
  |{type:"remove";id:number};
export const emptyValueSquare=():ValueSquare=>({version:1,axes:{left:"",right:"",top:"",bottom:""},next:1,positions:[]});
export function valueText(text:string,limit=80){
  return text.replace(/[\x00-\x1f\x7f\s]+/gu," ").trim().slice(0,limit).replace(/[\uD800-\uDBFF]$/,"").trim();
}
const color=(s:unknown):s is string=>typeof s==="string"&&/^#[a-f0-9]{6}$/i.test(s);
const coordinate=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=-1&&n<=1;
const serial=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=1&&n<=1_000_000;
const record=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==="object"&&!Array.isArray(o);
const exact=(o:Record<string,unknown>,keys:string[])=>Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function validValueSquare(o:unknown):o is ValueSquare{
  if(!record(o)||!exact(o,["version","axes","next","positions"])||o.version!==1||!serial(o.next)||
    !record(o.axes)||!exact(o.axes,[...valueAxes])||!valueAxes.every(k=>typeof (o.axes as Record<string,unknown>)[k]==="string"&&valueText((o.axes as Record<string,string>)[k])===(o.axes as Record<string,string>)[k])||
    !Array.isArray(o.positions)||o.positions.length>valueLimit)return false;
  const seen=new Set<number>(),next=o.next;
  return o.positions.every(p=>{
    if(!record(p)||!exact(p,["id","name","x","y","color","hatch"])||!serial(p.id)||p.id>=next||seen.has(p.id)||
      typeof p.name!=="string"||!p.name||valueText(p.name)!==p.name||!coordinate(p.x)||!coordinate(p.y)||!color(p.color)||typeof p.hatch!=="boolean")return false;
    seen.add(p.id);return true;
  });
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
    if(!valueAxes.includes(action.axis))throw Error("Unbekanntes Achsenende.");
    next.axes[action.axis]=valueText(action.text);
  }else if(action.type==="add"){
    if(next.positions.length>=valueLimit||next.next>=1_000_000)throw Error("Maximal zwölf Gruppenpositionen.");
    const id=next.next++;
    next.positions.push({id,name:"Gruppe "+id,x:normalizedCoordinate(action.x),y:normalizedCoordinate(action.y),color:valueBlue,hatch:false});
  }else if(action.type==="allHatch")next.positions.forEach(p=>p.hatch=action.value);
  else{
    const p=next.positions.find(p=>p.id===action.id);
    if(!p)throw Error("Gruppenposition fehlt.");
    if(action.type==="name")p.name=valueText(action.text)||"Gruppe "+p.id;
    if(action.type==="color")p.color=action.color;
    if(action.type==="hatch")p.hatch=action.value;
    if(action.type==="correct")p[action.axis]=normalizedCoordinate(action.value);
    if(action.type==="remove")next.positions=next.positions.filter(g=>g.id!==action.id);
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
    const row=Math.min(40,Math.max(22,legend.w/8));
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
/** Fan out nearby parallel tracks while retaining exact axis and corner markers. */
export function coincidentOffset(positions:ValuePosition[],p:ValuePosition,axis:ValueCoordinate,spacing:number,span=Infinity){
  const direction=axis==="x"?1:-1;
  const other=axis==="x"?"y":"x";
  const same=positions.filter(q=>Math.abs(q[axis]-p[axis])<=spacing/span&&Math.sign(q[other])===Math.sign(p[other]))
    .sort((a,b)=>direction*(a[axis]-b[axis])||a.id-b.id);
  return (same.findIndex(q=>q.id===p.id)-(same.length-1)/2)*spacing;
}
export function valueControlPositions(w:number,h:number,positions:ValuePosition[],diameter:number){
  const r=diameter/2,layout=valueLayout(w,h),result=new Map<number,ValuePoint>();
  const corners=positions.map(p=>valueGeometry(w,h,p));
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
      for(const q of corners)overlap+=Math.max(0,r+Math.min(w,h)*.017-Math.hypot(c.x-q.x,c.y-q.y));
      const cost=1000*(overlap+axisOverlap+(touchesLabel?r:0))+Math.hypot(c.x-corner.x,c.y-corner.y);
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
