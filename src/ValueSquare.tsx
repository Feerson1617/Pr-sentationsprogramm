import React,{useEffect,useId,useMemo,useRef,useState,useContext} from "react";
import {Plus,Check,Trash2} from "lucide-react";
import {PersonalColors} from "./personal-colors";
import {contrastOnWhite} from "./chart";
import {Floating} from "./Floating";
import type {Item} from "./model";
import {valueAxes,valueColors,valueLimit,valueLayout,valueGeometry,valueControlPositions,valueSegments,valueSegmentPath,valueMarkers,valueHatchRegions,hatchRegionPath,pickValueAxis,normalizedCoordinate,valueText,type ValueAction,type ValueAxis,type ValueCoordinate,type ValuePosition,type ValueSquare as ValueData} from "./value-square";

export type ValueControls={screenScale?:number;large?:boolean;active?:{board:string;group:number};select:(board:string,group:number)=>void;commit:(board:string,action:ValueAction)=>void};
type Props={it:Item;controls?:ValueControls};
const stop=(e:React.SyntheticEvent)=>e.stopPropagation();
const edge=(color:string)=>contrastOnWhite(color)<3?"#34423b":"#fffdf8";
const ink=(color:string)=>contrastOnWhite(color)<4.5?"#24332b":"#ffffff";
const dot=(x:number,y:number,r:number,color:string,key:string|number)=><circle key={key} cx={x} cy={y} r={r} fill={color} stroke={edge(color)} strokeWidth={Math.max(1,r*.32)}/>;
const axisName:Record<ValueAxis,string>={left:"Linkes Achsenende",right:"Rechtes Achsenende",top:"Oberes Achsenende",bottom:"Unteres Achsenende"};
function InlineName({value,label,placeholder,style,change}:{value:string;label:string;placeholder?:string;style:React.CSSProperties;change:(s:string)=>void}){
  if(!placeholder)return <textarea className="value-inline-name" aria-label={label} title={value}
    key={value} defaultValue={value} rows={1} maxLength={80} style={style}
    onPointerDown={stop} onDoubleClick={stop} onClick={stop} onFocus={e=>e.currentTarget.select()}
    onBlur={e=>{const next=valueText(e.currentTarget.value);if(next!==value)change(next);e.currentTarget.value=next;e.currentTarget.scrollTop=0;}}
    onKeyDown={e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}else if(e.key==="Escape"){e.preventDefault();e.currentTarget.value=value;e.currentTarget.blur();}}}/>;
  return <input className="value-inline-name" aria-label={label} title={label} defaultValue={value} key={value} placeholder={placeholder}
    style={style} maxLength={80} onPointerDown={stop} onDoubleClick={stop} onClick={stop}
    onFocus={e=>e.currentTarget.select()} onBlur={e=>{const next=valueText(e.currentTarget.value);if(next!==value)change(next);e.currentTarget.value=next;}}
    onKeyDown={e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();e.currentTarget.blur();}else if(e.key==="Escape"){e.preventDefault();e.currentTarget.value=value;e.currentTarget.blur();}}}/>;
}
function labels(w:number,h:number){
  const g=valueLayout(w,h),f=Math.max(8,Math.min(w,h)*.034);
  const xWidth=Math.max(1,(w-g.span*2)/2-8),yWidth=Math.min(w*.75,g.span*2);
  return {f,boxes:{
    left:{x:2,y:g.cy-f*1.25,w:xWidth,h:f*2.5},
    right:{x:w-xWidth-2,y:g.cy-f*1.25,w:xWidth,h:f*2.5},
    top:{x:g.cx-yWidth/2,y:Math.max(0,g.top-f*2.1),w:yWidth,h:f*1.65},
    bottom:{x:g.cx-yWidth/2,y:g.bottom+f*.42,w:yWidth,h:Math.max(1,Math.min(h-g.bottom-f*.42,f*1.65))}
  }};
}
function fittedText(value:string,width:number,font:number){return Math.max(4,Math.min(font,width/Math.max(1,Array.from(value).length*.55)));}
type AxisPick={axis:ValueCoordinate;value:number};
type Correction={id:number;axis:ValueCoordinate};
export function ValueSquareArt({it,plan,active,interactive=false,pending,correction,axisTap,keyboard,keyboardMove,plusPoints,axisHit=0}:{it:Item;plan:ValueData;active?:number;interactive?:boolean;pending?:AxisPick;correction?:Correction;axisTap?:(axis:ValueCoordinate,value:number)=>void;keyboard?:{x:number;y:number};keyboardMove?:(axis:ValueCoordinate,delta:number)=>void;axisHit?:number;plusPoints?:Map<number,{x:number;y:number}>}){
  const token=useId().replace(/[^a-zA-Z0-9_-]/g,""),svg=useRef<SVGSVGElement>(null);
  // Chromium truncates click coordinates to whole CSS pixels. Keep the
  // associated pointer sample, but commit only on a completed click.
  const release=useRef<{x:number;y:number}|null>(null);
  const {w,h}=it,g=valueLayout(w,h),{f,boxes}=labels(w,h),stroke=Math.max(2,Math.min(w,h)*.0085),r=stroke*1.15;
  const markerPoints=useMemo(()=>plusPoints??valueControlPositions(w,h,plan.positions,stroke*5),[plusPoints,w,h,plan.positions,stroke]);
  const ordered=[...plan.positions].sort((a,b)=>Number(a.id===active)-Number(b.id===active));
  const segments=useMemo(()=>valueSegments(plan.positions),[plan.positions]);
  const markers=useMemo(()=>valueMarkers(plan.positions),[plan.positions]);
  const regions=useMemo(()=>valueHatchRegions(plan.positions),[plan.positions]);
  const selected=plan.positions.find(p=>p.id===active);
  const activeLast=(a:{members:ValuePosition[]},b:{members:ValuePosition[]})=>Number(a.members.some(p=>p.id===active))-Number(b.members.some(p=>p.id===active));
  const drawnSegments=[...segments].sort(activeLast),drawnMarkers=[...markers].sort(activeLast);
  const hit=Math.max(axisHit,stroke*4,Math.min(g.span*.24,Math.min(w,h)*.078));
  const paintColors=(members:ValuePosition[])=>selected&&members.some(p=>p.id===active)?[selected.color]:[...new Set(members.map(p=>p.color))];
  const emphasis=(members:ValuePosition[],fade=.38)=>active!==undefined&&!members.some(p=>p.id===active)?fade:1;
  const membersText=(members:ValuePosition[])=>members.map(p=>p.id).join(" ");
  const at=(e:React.MouseEvent<SVGRectElement>,axis:ValueCoordinate)=>{
    const sample=release.current;release.current=null;
    if(!interactive||!axisTap||e.ctrlKey||e.button!==0)return;
    const transform=svg.current?.getScreenCTM();if(!transform)return;
    const point=sample&&e.detail>0&&Math.abs(sample.x-e.clientX)<1&&Math.abs(sample.y-e.clientY)<1
      ?sample:{x:e.clientX,y:e.clientY};
    const pt=new DOMPoint(point.x,point.y).matrixTransform(transform.inverse());
    const scale=Math.max(.05,Math.hypot(transform.a,transform.b));
    const pick=pickValueAxis(w,h,pt,hit,correction?.axis??(pending?.axis==="x"?"y":pending?.axis==="y"?"x":axis),.75/scale);
    if(pick)axisTap(pick.axis,pick.value);
  };
  return <svg ref={svg} xmlns="http://www.w3.org/2000/svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Wertequadrat" data-value-board={it.id} fontFamily={it.font??"DM Sans, sans-serif"}>
    <rect width={w} height={h} rx={Math.min(8,stroke)} fill="#fffdf8"/>
    <defs>{regions.map((region,i)=>{
      const colors=paintColors(region.members),pitch=Math.max(5,stroke*2.7),height=pitch;
      return <pattern key={membersText(region.members)} id={token+"h"+i} patternUnits="userSpaceOnUse" width={pitch*colors.length} height={height} patternTransform="rotate(45)">
        {colors.map((color,n)=><g key={color}>
          {contrastOnWhite(color)<3&&<path d={`M${(n+.5)*pitch} 0 V${height}`} stroke="#34423b" strokeWidth={stroke*.4}/>}
          <path d={`M${(n+.5)*pitch} 0 V${height}`} stroke={color} strokeWidth={stroke*.27}/>
        </g>)}
      </pattern>;
    })}</defs>
    {regions.map((region,i)=><path key={membersText(region.members)} data-value-hatch={membersText(region.members)}
      data-value-members={membersText(region.members)} d={hatchRegionPath(w,h,region)} fill={`url(#${token}h${i})`}
      opacity={.72*emphasis(region.members,.3)} pointerEvents="none"/>)}
    <g stroke="#3a433b" strokeWidth={stroke*.48} fill="none">
      <path d={`M${g.left} ${g.cy} H${g.right} M${g.cx} ${g.top} V${g.bottom}`}/>
      {Array.from({length:11},(_,i)=>i-5).filter(i=>i!==0).map(i=><path key={i} stroke="#788379" strokeWidth={stroke*.22} d={`M${g.cx+i*g.span/5} ${g.cy-stroke} v${stroke*2} M${g.cx-stroke} ${g.cy+i*g.span/5} h${stroke*2}`}/>)}
    </g>
    {ordered.map(p=>{
      const q=valueGeometry(w,h,p),anchor=markerPoints.get(p.id);
      return <g key={p.id} data-value-group={p.id} data-value-x={p.x} data-value-y={p.y} pointerEvents="none" opacity={active!==undefined&&active!==p.id ? .35 : 1}>
        {anchor&&<line x1={q.x} y1={q.y} x2={anchor.x} y2={anchor.y} stroke="#65736b" strokeWidth={Math.max(.7,stroke*.19)} strokeDasharray={`${stroke*.65} ${stroke*.65}`}/>}
      </g>;
    })}
    {drawnSegments.map((s,i)=>{
      const colors=paintColors(s.members),width=selected&&s.members.some(p=>p.id===active)?stroke*1.35:stroke;
      const path=valueSegmentPath(w,h,s),length=(s.to-s.from)*g.span;
      // Alternate colors along ONE geometrically exact stroke, never displace it.
      // Very short multi-color intervals use a shared neutral stroke; the
      // numbered markers and individual highlight identify the exact members.
      const mixed=colors.length>1,neutral=mixed&&length<colors.length*width*1.25;
      const dash=mixed?Math.max(width*1.25,Math.min(width*4,length/colors.length)):0;
      const outline=colors.some(c=>contrastOnWhite(c)<3)?"#34423b":"#fffdf8";
      return <g key={s.axis+":"+s.fixed+":"+s.from+":"+s.to} data-value-segment={i} data-value-members={membersText(s.members)}
        data-value-axis-direction={s.axis} data-value-fixed={s.fixed} data-value-from={s.from} data-value-to={s.to}
        opacity={emphasis(s.members)} pointerEvents="none">
        <path d={path} stroke={outline} strokeWidth={width+stroke*.5} fill="none" strokeLinecap="round"/>
        {neutral?<path d={path} stroke="#526257" strokeWidth={width} fill="none" data-value-contour="shared"/>:colors.map((color,n)=><path key={color} d={path} stroke={color}
          data-value-contour="true" strokeWidth={width} fill="none" strokeLinecap={mixed?"butt":"round"}
          strokeDasharray={mixed?`${dash} ${dash*(colors.length-1)}`:undefined} strokeDashoffset={mixed?-n*dash:undefined}/>)}
      </g>;
    })}
    {drawnMarkers.map(marker=>{
      const x=g.cx+marker.x*g.span,y=g.cy-marker.y*g.span,colors=paintColors(marker.members);
      return <g key={marker.x+":"+marker.y} data-value-markers={membersText(marker.members)} pointerEvents="none" opacity={emphasis(marker.members)}>
        {colors.length===1?dot(x,y,r,colors[0],"point"):<>
          <circle cx={x} cy={y} r={r} fill="#fffdf8" stroke="#34423b" strokeWidth={Math.max(1,r*.22)}/>
          {colors.map((color,n)=>{
            const a=Math.PI*2*n/colors.length-Math.PI/2,b=Math.PI*2*(n+1)/colors.length-Math.PI/2,rr=r*.85;
            return <path key={color} d={`M${x} ${y} L${x+rr*Math.cos(a)} ${y+rr*Math.sin(a)} A${rr} ${rr} 0 ${b-a>Math.PI?1:0} 1 ${x+rr*Math.cos(b)} ${y+rr*Math.sin(b)} Z`} fill={color}/>;
          })}
        </>}
      </g>;
    })}
    {!interactive&&ordered.map(p=>{const anchor=markerPoints.get(p.id);return anchor&&<g key={p.id} pointerEvents="none"><circle cx={anchor.x} cy={anchor.y} r={stroke*1.8} fill="#fffdf8" stroke={contrastOnWhite(p.color)<3?"#34423b":p.color} strokeWidth={stroke*.45}/><text x={anchor.x} y={anchor.y} textAnchor="middle" dominantBaseline="central" fill="#24332b" fontSize={stroke*2} fontWeight="700">{p.id}</text></g>;})}
    {pending&&dot(pending.axis==="x"?g.cx+pending.value*g.span:g.cx,pending.axis==="y"?g.cy-pending.value*g.span:g.cy,r*1.25,"#2864b5","pending")}
    {!interactive&&valueAxes.map(axis=>{const b=boxes[axis],v=plan.axes[axis];return <text key={axis} x={b.x+b.w/2} y={b.y+b.h/2} fontSize={fittedText(v,b.w-4,f)} fontWeight="650" fill="#252821" textAnchor="middle" dominantBaseline="central">{v}</text>;})}
    {interactive&&(["y","x"] as const).map(axis=>{
      return <rect key={axis} data-value-axis={axis} role="button" tabIndex={0} aria-label={(axis==="x"?"X":"Y")+"-Achse · Punkt setzen"} className="value-axis-hit"
        x={axis==="x"?g.left-hit/2:g.cx-hit/2} y={axis==="x"?g.cy-hit/2:g.top-hit/2}
        width={axis==="x"?g.span*2+hit:hit} height={axis==="x"?hit:g.span*2+hit}
        fill="transparent" onPointerDown={e=>{release.current=null;stop(e);}}
        onPointerUp={e=>{if(e.isPrimary&&e.button===0)release.current={x:e.clientX,y:e.clientY};}}
        onDoubleClick={stop} onClick={e=>{stop(e);at(e,axis);}}
        onKeyDown={e=>{if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Enter"," "].includes(e.key)){e.preventDefault();stop(e);if(e.key==="Enter"||e.key===" ")axisTap?.(axis,keyboard?.[axis]??0);else keyboardMove?.(axis,e.key==="ArrowLeft"||e.key==="ArrowDown"?-.1:.1);}}}/>;
    })}
    {interactive&&keyboard&&<g stroke="#2864b5" strokeWidth={stroke*.5} fill="none" pointerEvents="none"><circle cx={g.cx+keyboard.x*g.span} cy={g.cy} r={r*1.5}/><circle cx={g.cx} cy={g.cy-keyboard.y*g.span} r={r*1.5}/></g>}
  </svg>;
}
function GroupOptions({group,anchor,close,commit,correct}:{group:ValuePosition;anchor:HTMLElement;close:()=>void;commit:(a:ValueAction)=>void;correct?:(axis:ValueCoordinate)=>void}){
  const personal=useContext(PersonalColors);
  const colors={...valueColors,...Object.fromEntries(personal.slice(0,4).filter(c=>/^#[0-9a-f]{6}$/i.test(c)).map(c=>[c,c]))};
  return <Floating anchor={anchor} close={close} label={group.name+" einstellen"} className="popup value-options">
    <strong>{group.name}</strong>
    <div className="value-swatches">{Object.entries(colors).map(([color,label])=><button type="button" key={color} title={label} aria-label={"Farbe "+label} aria-pressed={group.color===color} style={{background:color,color:"#fff"}} onClick={()=>commit({type:"color",id:group.id,color})}>{group.color===color&&<Check/>}</button>)}</div>
    <label className="toggle">Eigene Farbe<input type="color" aria-label="Eigene Gruppenfarbe" key={group.color} defaultValue={group.color} onBlur={e=>commit({type:"color",id:group.id,color:e.target.value})}/></label>
    <label className="toggle">Schraffierung<input type="checkbox" checked={group.hatch} onChange={e=>commit({type:"hatch",id:group.id,value:e.target.checked})}/></label>
    {correct&&(["x","y"] as const).map(axis=><button type="button" key={axis} onClick={()=>{correct(axis);close();}}>{axis.toUpperCase()}-Position korrigieren</button>)}
    <button type="button" onClick={()=>{commit({type:"remove",id:group.id});close();}}><Trash2/> Position entfernen</button>
  </Floating>;
}
export function ValueSquareWidget({it,controls,requested}:Props&{requested?:Correction}){
  const plan=it.valueSquare!,active=controls?.active?.board===it.id?plan.positions.find(p=>p.id===controls.active?.group)?.id:undefined;
  const interactive=!!controls&&!it.locked;
  const [pending,setPending]=useState<AxisPick|undefined>();
  const [correction,setCorrection]=useState<Correction|undefined>();
  const [keyboard,setKeyboard]=useState<{x:number;y:number}|undefined>();
  const [menu,setMenu]=useState<{id:number;anchor:HTMLElement}|null>(null);
  const [diameter,setDiameter]=useState(38);
  const root=useRef<HTMLDivElement>(null);
  const {f,boxes}=labels(it.w,it.h);
  useEffect(()=>{
    const el=root.current;if(!el||!interactive)return;
    const resize=()=>{const factor=el.getBoundingClientRect().width/Math.max(1,el.offsetWidth);setDiameter(Math.max(28,44/Math.max(.05,factor)));};
    resize();const ro=new ResizeObserver(resize);ro.observe(el);
    window.addEventListener("resize",resize);return()=>{ro.disconnect();window.removeEventListener("resize",resize);};
  },[interactive,it.w,it.h]);
  useEffect(()=>{setPending(undefined);setCorrection(undefined);setMenu(null);setKeyboard(undefined);},[interactive,plan.next,plan.positions.length]);
  useEffect(()=>{
    if(!interactive||(!pending&&!correction&&!keyboard))return;
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!document.querySelector("dialog[open]")&&!(e.target instanceof Element&&e.target.closest("input,textarea,select,.floating"))){e.preventDefault();e.stopImmediatePropagation();setPending(undefined);setCorrection(undefined);setKeyboard(undefined);}};
    window.addEventListener("keydown",esc,true);return()=>window.removeEventListener("keydown",esc,true);
  },[interactive,pending,correction,keyboard]);
  useEffect(()=>{
    if(requested && interactive && plan.positions.some(p=>p.id===requested.id)){
      setPending(undefined);setKeyboard(undefined);setMenu(null);setCorrection(requested);
    }
  },[requested]);
  const targetSize=controls?.screenScale?(controls.large?50:44)/Math.max(.05,controls.screenScale):diameter;
  const size=Math.max(12,Math.min(Math.max(32,targetSize),Math.min(it.w,it.h)/5));
  const points=useMemo(()=>interactive?valueControlPositions(it.w,it.h,plan.positions,size):undefined,[interactive,it.w,it.h,plan.positions,size]);
  function commit(action:ValueAction){controls?.commit(it.id,action);}
  function tap(axis:ValueCoordinate,value:number){
    if(!interactive||!controls)return;
    if(correction){
      if(axis!==correction.axis)return;
      commit({type:"correct",id:correction.id,axis,value});setCorrection(undefined);setKeyboard(undefined);return;
    }
    if(plan.positions.length>=valueLimit)return;
    // At the origin either coordinate can be zero. Let the next tap
    // determine the other axis, independent of SVG drawing order.
    if(!pending||(pending.axis===axis&&pending.value!==0)){setPending({axis,value});return;}
    commit({type:"add",x:axis==="x"?value:pending.value,y:axis==="y"?value:pending.value});
    setPending(undefined);setKeyboard(undefined);controls.select(it.id,0);
  }
  const group=plan.positions.find(p=>p.id===menu?.id);
  return <div ref={root} className="value-widget" data-value-square={it.id}>
    <ValueSquareArt it={it} plan={plan} active={active} interactive={interactive} pending={pending} correction={correction} axisTap={tap} keyboard={keyboard} keyboardMove={(axis,delta)=>setKeyboard(old=>({x:old?.x??0,y:old?.y??0,[axis]:normalizedCoordinate((old?.[axis]??0)+delta)}))} plusPoints={points} axisHit={size*.88}/>
    {interactive&&valueAxes.map(axis=>{const b=boxes[axis];return <InlineName key={axis} value={plan.axes[axis]} label={axisName[axis]} placeholder={axisName[axis]} style={{left:b.x,top:b.y,width:b.w,height:b.h,fontSize:fittedText(plan.axes[axis]||axisName[axis],b.w-4,f)}} change={text=>commit({type:"axis",axis,text})}/>;})}
    {interactive&&plan.positions.map(p=>{const pos=points!.get(p.id)!;return <button key={p.id} type="button" data-value-plus={p.id} className="value-plus" title={p.name+" · Farbe und Schraffierung"} aria-label={p.name+" einstellen"} style={{left:pos.x,top:pos.y,color:p.color,width:size,height:size,zIndex:active===p.id?4:2}} onPointerDown={stop} onDoubleClick={stop} onClick={e=>{stop(e);if(active!==p.id)controls!.select(it.id,p.id);setMenu({id:p.id,anchor:e.currentTarget});}}><span style={{borderColor:contrastOnWhite(p.color)<3?"#34423b":p.color,color:"#24332b",fontSize:size*.29,boxShadow:contrastOnWhite(p.color)<3?"inset 0 0 0 3px "+p.color:undefined}}>{p.id}<Plus/></span></button>;})}
    {interactive&&<div className="value-instruction" style={{fontSize:Math.max(8,Math.min(it.w,it.h)*.025)}} role="status">{correction?"Neue Position auf der "+correction.axis.toUpperCase()+"-Achse antippen":pending?.value===0?"Jetzt zweiten Achsenpunkt antippen":pending?"Jetzt "+(pending.axis==="x"?"Y":"X")+"-Achse antippen":plan.positions.length===valueLimit?"Zwölf Gruppen erfasst":"Je einen Punkt auf X- und Y-Achse antippen"}{(pending||correction)&&<button type="button" onPointerDown={stop} onClick={()=>{setPending(undefined);setCorrection(undefined);}}>Abbrechen</button>}</div>}
    {interactive&&menu&&group&&<GroupOptions group={group} anchor={menu.anchor} close={()=>setMenu(null)} commit={commit} correct={axis=>{setPending(undefined);setCorrection({id:group.id,axis});}}/>}
  </div>;
}
export function ValueLegendArt({it,plan,active}:{it:Item;plan?:ValueData;active?:number}){
  const count=plan?.positions.length??0,row=it.h/(Math.max(1,count)+1.55),f=Math.max(4,Math.min(row*.58,it.w*.075));
  return <svg xmlns="http://www.w3.org/2000/svg" width={it.w} height={it.h} viewBox={`0 0 ${it.w} ${it.h}`} fontFamily={it.font??"DM Sans, sans-serif"} role="img" aria-label="Legende zum Wertequadrat">
    <rect width={it.w} height={it.h} rx={Math.min(8,row*.2)} fill="#fffdf8" stroke="#d4d7cf"/>
    <text x={row*.3} y={row*.72} fontSize={f} fontWeight="650" fill="#252821">Legende</text>
    {!count&&<text x={row*.3} y={row*1.65} fontSize={Math.min(f,it.w*.055)} fill="#69736b">{plan?"Noch keine Positionen":"Wertequadrat fehlt"}</text>}
    {plan?.positions.map((p,i)=>{
      const y=row*(1.55+i+.25),x=row*.52;
      return <g key={p.id} opacity={active!==undefined&&active!==p.id ? .55 : 1}>
        {dot(x,y,row*.24,p.color,"dot")}
        <text x={x} y={y} dominantBaseline="central" textAnchor="middle" fontSize={row*.27} fontWeight="700" fill={ink(p.color)}>{p.id}</text>
        <text x={row*.96} y={y} dominantBaseline="central" fontSize={fittedText(p.name,it.w-row*1.12,f)} fill="#252821">{p.name}</text>
      </g>;
    })}
  </svg>;
}
export function ValueLegendWidget({it,board,controls,requestAxis}:Props&{board?:Item;requestAxis?:(c:Correction&{board:string})=>void}){
  const plan=board?.valueSquare,interactive=!!controls&&!!plan&&!it.locked&&!board?.locked;
  const active=controls?.active?.board===board?.id?plan?.positions.find(p=>p.id===controls?.active?.group)?.id:undefined;
  const count=plan?.positions.length??0,row=it.h/(Math.max(1,count)+1.55),f=Math.max(4,Math.min(row*.58,it.w*.075));
  const pixel=1/Math.max(.05,controls?.screenScale??1);
  const controlWidth=Math.max(28,44*pixel);
  // Include padding, two gaps and borders; reserve room for wider glyphs.
  const nameWidth=Math.max(1,it.w-2*controlWidth-30);
  const [menu,setMenu]=useState<{id:number;anchor:HTMLElement}|null>(null);
  const group=plan?.positions.find(p=>p.id===menu?.id);
  if(!interactive||!board||!plan||!controls)return <ValueLegendArt it={it} plan={plan} active={active}/>;
  return <div className="value-widget value-legend" style={{fontSize:f}}>
    <div className="value-legend-head" style={{height:row}}><strong>Legende</strong><button type="button" className="value-all-hatch" aria-label="Schraffierung aller Gruppen" aria-pressed={count>0&&plan.positions.every(p=>p.hatch)} disabled={!count} title="Schraffierung aller Gruppen ein- oder ausschalten" onPointerDown={stop} onClick={()=>controls.commit(board.id,{type:"allHatch",value:!plan.positions.every(p=>p.hatch)})}>Schraffur</button></div>
    {!count&&<span className="value-empty">Noch keine Positionen</span>}
    <div className="value-legend-rows" onPointerDown={stop}>{plan.positions.map(p=><div key={p.id} data-value-legend-row={p.id} className={"value-legend-row"+(active===p.id?" active":"")} style={{"--legend-row":row+"px"} as React.CSSProperties}>
      <button type="button" className="value-legend-dot" title={p.name+" hervorheben"} aria-label={p.name+" hervorheben"} aria-pressed={active===p.id} style={{color:ink(p.color),"--group-color":p.color,fontSize:Math.min(row*.43,it.w*.075,controlWidth*(p.id>9?.49:.62))} as React.CSSProperties} onPointerDown={stop} onClick={()=>controls.select(board.id,p.id)}><span>{p.id}</span></button>
      <InlineName value={p.name} label={"Name Gruppe "+p.id} style={{position:"relative",left:0,top:0,width:"100%",fontSize:Math.max(13*pixel,fittedText(p.name,nameWidth*.95,f)),textAlign:"left"}} change={text=>controls.commit(board.id,{type:"name",id:p.id,text})}/>
      <button type="button" className="value-legend-more" title={p.name+" einstellen"} aria-label={p.name+" über Legende einstellen"} onPointerDown={stop} onClick={e=>setMenu({id:p.id,anchor:e.currentTarget})}><Plus/></button>
    </div>)}</div>
    {menu&&group&&<GroupOptions group={group} anchor={menu.anchor} close={()=>setMenu(null)} commit={a=>controls.commit(board.id,a)}
      correct={requestAxis?axis=>requestAxis({board:board.id,id:group.id,axis}):undefined}/>}
  </div>;
}
