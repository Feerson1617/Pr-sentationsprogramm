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
/** Separate exactly coincident line tracks slightly for legibility; true
 * point and area geometry do not move. Highlight remains available. */
export function coincidentOffset(positions:ValuePosition[],p:ValuePosition,axis:ValueCoordinate,spacing:number){
  const same=positions.filter(q=>q[axis]===p[axis]&&Math.sign(q[axis==="x"?"y":"x"])===Math.sign(p[axis==="x"?"y":"x"]));
  const index=same.findIndex(q=>q.id===p.id);
  return (index-(same.length-1)/2)*Math.min(spacing,spacing*5/Math.max(1,same.length-1));
}
export function valueControlPositions(w:number,h:number,positions:ValuePosition[],diameter:number){
  const r=Math.max(8,Math.min(diameter/2,Math.min(w,h)/9));
  const result=new Map<number,ValuePoint>();
  for(const p of positions){
    const g=valueGeometry(w,h,p),sx=p.x<0?-1:1,sy=p.y<0?1:-1;
    const clamp=(n:number,max:number)=>Math.max(r,Math.min(max-r,n));
    const candidates:ValuePoint[]=[];
    for(const distance of [r*1.1,r*2.7,r*4.4,r*6]){
      for(const [dx,dy] of [[sx,sy],[sx,0],[0,sy],[-sx,sy],[sx,-sy],[-sx,0],[0,-sy],[-sx,-sy]]){
        candidates.push({x:clamp(g.x+dx*distance,w),y:clamp(g.y+dy*distance,h)});
      }
    }
    const layout=valueLayout(w,h),hit=Math.min(layout.span*.24,Math.min(w,h)*.078)/2;
    // Never cover an axis-tap corridor if a free position is available.
    const axisPenalty=(c:ValuePoint)=>Math.max(0,r+hit-Math.abs(c.x-layout.cx))**2+Math.max(0,r+hit-Math.abs(c.y-layout.cy))**2;
    const penalty=(c:ValuePoint)=>axisPenalty(c)*8+[...result.values()].reduce((sum,q)=>sum+Math.max(0,2*r+2-Math.hypot(c.x-q.x,c.y-q.y))**2*4,0);
    const chosen=candidates.find(c=>penalty(c)===0)??candidates.sort((a,b)=>penalty(a)-penalty(b))[0];
    result.set(p.id,chosen);
  }
  return result;
}
export function valuePattern(id:number){
  const patterns=[{angle:45,space:11,dash:""},{angle:-45,space:12,dash:"12 5"},{angle:0,space:13,dash:"3 4"},{angle:90,space:14,dash:"17 5 3 5"},{angle:26,space:15,dash:"7 4"},{angle:-26,space:16,dash:"20 6"}];
  return patterns[(id-1)%patterns.length];
}
