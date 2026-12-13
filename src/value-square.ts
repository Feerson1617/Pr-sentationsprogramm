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
