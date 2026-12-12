import {useEffect,useRef,useState} from "react";
import {ChevronUp,ChevronDown,Check} from "lucide-react";
import type {Doc,Item} from "./model";
import {displayedSeries} from "./chart";
import {measurementUnits,usesNumericX,convertMeasurement,measurementTargets,measurementSourceProblem,type Reading,type Measurement} from "./live-measurements";
import {Modal} from "./ui";

function Wheel({label,values,index,change,unit=false}:{label:string;values:string[];index:number;change:(n:number)=>void;unit?:boolean}){
  const center=useRef<HTMLButtonElement>(null),latest=useRef({index,values,change}),drag=useRef<{id:number;y:number}|null>(null);
  latest.current={index,values,change};
  const move=(d:number)=>{
    const v=latest.current;
    const i=((v.index+d)%v.values.length+v.values.length)%v.values.length;
    latest.current={...v,index:i};v.change(i);
  };
  useEffect(()=>{
    const el=center.current!;
    const wheel=(e:WheelEvent)=>{e.preventDefault();e.stopPropagation();if(e.deltaY)move(e.deltaY<0?1:-1);};
    el.addEventListener("wheel",wheel,{passive:false});
    return()=>el.removeEventListener("wheel",wheel);
  },[]);
  return <div className={"measurement-wheel"+(unit?" measurement-unit":"")}>
    <button type="button" aria-label={label+" erhöhen"} onClick={()=>move(1)} disabled={values.length===1}><ChevronUp/></button>
    <button ref={center} type="button" className="wheel-center" role="spinbutton"
      aria-label={label} aria-valuemin={0} aria-valuemax={values.length-1} aria-valuenow={index}
      aria-valuetext={values[index]||"ohne Einheit"}
      onKeyDown={e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){e.preventDefault();e.stopPropagation();move(e.key==="ArrowUp"?1:-1);}
        else if(/^[0-9]$/.test(e.key)&&!unit){e.preventDefault();const n=values.indexOf(e.key);if(n>=0)change(n);}}}
      onPointerDown={e=>{if(e.button!==0)return;drag.current={id:e.pointerId,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}
      onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const delta=d.y-e.clientY;
        const steps=Math.trunc(delta/24);if(steps){move(steps);d.y-=steps*24;}}}
      onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}>
      {values[index]||(unit?"–":"0")}
    </button>
    <button type="button" aria-label={label+" verringern"} onClick={()=>move(-1)} disabled={values.length===1}><ChevronDown/></button>
  </div>;
}
const digits=Array.from({length:10},(_,i)=>String(i));
const zero="0000000"; // four integer positions and three decimals
const positions=["Tausender","Hunderter","Zehner","Einer","Zehntel","Hundertstel","Tausendstel"];
function valueOf(d:string,negative:boolean,precision:number){
  const integer=String(Number(d.slice(0,4)));
  const fraction=d.slice(4,4+precision);
  return (negative&&Number(d.slice(0,4)+fraction)!==0?"-":"")+integer+(precision?","+fraction:"");
}
function ReadingWheels({label,number,setNumber,negative,setNegative,precision,setPrecision,unit,setUnit,choices,typed,setTyped}:{label:string;number:string;setNumber:(v:string)=>void;negative:boolean;setNegative:(v:boolean)=>void;precision:number;setPrecision:(v:number)=>void;unit:string;setUnit:(v:string)=>void;choices:string[];typed:string|null;setTyped:(v:string|null)=>void}){
  const [expanded,setExpanded]=useState(false);
  const [switchError,setSwitchError]=useState("");
  const first=expanded||negative?0:number[0]!=="0"?0:number[1]!=="0"?1:2;
  function switchEntry(){
    setSwitchError("");
    if(typed===null){setTyped(valueOf(number,negative,precision));return;}
    const match=typed.trim().replace("−","-").match(/^([+-]?)(\d{1,4})(?:[.,](\d{0,3}))?$/);
    if(!match){setSwitchError("Für die Räder sind bis zu vier Vor- und drei Nachkommastellen möglich. Direkteingabe bleibt aktiv.");return;}
    const fraction=match[3]??"";
    setNumber(match[2].padStart(4,"0")+fraction.padEnd(3,"0"));
    setNegative(match[1]==="-");setPrecision(fraction.length);setTyped(null);
  }
  return <section className="reading-wheels">
    <div className="measurement-entry-heading"><strong>{label}</strong>
      <button type="button" onClick={switchEntry}>{typed===null?"Zahl eingeben":"Drehräder"}</button>
      {typed===null&&<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?"Weniger Stellen":"Mehr Stellen / Vorzeichen"}</button>}
    </div>
    {typed!==null?<label className="field">Messwert<input aria-label={label+" Zahl direkt eingeben"} inputMode="decimal" value={typed} maxLength={60} onChange={e=>{setTyped(e.target.value);setSwitchError("");}}/></label>:<div className="wheel-row">
      {(expanded||negative)&&<Wheel label={label+" Vorzeichen"} values={["+","−"]} index={Number(negative)} change={i=>setNegative(!!i)} unit/>}
      {positions.slice(first,4+precision).map((position,k)=>{const i=k+first;return <div className="wheel-position" key={position}>
        {i===4&&<span className="wheel-comma">,</span>}
        <Wheel label={label+" "+position} values={digits} index={Number(number[i])}
          change={n=>setNumber(number.slice(0,i)+n+number.slice(i+1))}/>
      </div>;})}
      {choices.length>1&&<Wheel label={label+" Einheit"} values={choices} index={Math.max(0,choices.indexOf(unit))}
        change={i=>setUnit(choices[i])} unit/>}
    </div>}
    {switchError&&<p role="status">{switchError}</p>}
    <div className="wheel-caption"><span>{typed??valueOf(number,negative,precision)} {unit}</span>
      {choices.length>1&&<label>Einheit <select aria-label={label+" Einheit direkt wählen"} value={unit} onChange={e=>setUnit(e.target.value)}>
        {choices.map(u=><option key={u} value={u}>{u||"ohne Einheit"}</option>)}
      </select></label>}
      {typed===null&&<label>Nachkommastellen <select aria-label={label+" Nachkommastellen"} value={precision} onChange={e=>setPrecision(Number(e.target.value))}>
        <option value={0}>0</option><option value={1}>1</option><option value={2}>2</option><option value={3}>3</option>
      </select></label>}
    </div>
  </section>;
}
export function LiveMeasurements({doc,it,close,add,details,raw}:{doc:Doc;it:Item;close:()=>void;add:(input:Measurement)=>string[];details:()=>void;raw?:()=>void}){
  const c=it.chart!,numeric=usesNumericX(c);
  const indices=displayedSeries(c).indices.map(k=>k+1);
  const [selected,setSelected]=useState(indices[0]??1);
  const series=indices.includes(selected)?selected:indices[0]??1;
  const [xn,setXn]=useState(zero),[yn,setYn]=useState(zero),[xm,setXm]=useState(false),[ym,setYm]=useState(false);
  const [xp,setXp]=useState(1),[yp,setYp]=useState(1);
  const [xu,setXu]=useState<string|null>(null),[yu,setYu]=useState<string|null>(null);
  const [category,setCategory]=useState(""),[last,setLast]=useState(""),[error,setError]=useState("");
  const [xt,setXt]=useState<string|null>(null),[yt,setYt]=useState<string|null>(null),[target,setTarget]=useState("");
  const sourceProblem=measurementSourceProblem(doc,it);
  let xOpts:{target:string;choices:string[];canSet:boolean}={target:"",choices:[""],canSet:false},yOpts=xOpts,problem=sourceProblem;
  try{if(!problem){if(numeric)xOpts=measurementUnits(doc,it,0);yOpts=measurementUnits(doc,it,series);}}
  catch(e){problem=e instanceof Error?e.message:String(e);}
  const xUnit=xu!==null&&xOpts.choices.includes(xu)?xu:xOpts.target;
  const yUnit=yu!==null&&yOpts.choices.includes(yu)?yu:yOpts.target;
  const count=c.data.slice(1).filter(row=>row.some(v=>v.trim())).length;
  const x:Reading={value:xt??valueOf(xn,xm,xp),unit:xUnit},y:Reading={value:yt??valueOf(yn,ym,yp),unit:yUnit};
  const categoryValue=category.trim()||"Messung "+(count+1);
  const labelX=c.data[0][0]||"X",labelY=c.data[0][series]||"Messwert";
  let converted="",targets:ReturnType<typeof measurementTargets>=[];
  if(!problem){
    try{
      const px=numeric?convertMeasurement(x.value,x.unit,xOpts.canSet?x.unit:xOpts.target):categoryValue;
      const py=convertMeasurement(y.value,y.unit,yOpts.canSet?y.unit:yOpts.target);
      converted=px+(numeric&&(xOpts.target||x.unit)?" "+(xOpts.target||x.unit):"")+" · "+py+((yOpts.target||y.unit)?" "+(yOpts.target||y.unit):"");
      targets=measurementTargets(doc,it,{x,y,series,category:numeric?undefined:categoryValue});
    }catch(e){problem=e instanceof Error?e.message:String(e);}
  }
  function submit(){
    try{
      if(target&&!targets.some(t=>t.key===target))throw Error("Bitte die Zielzeile erneut auswählen.");
      const row=add({x,y,series,category:numeric?undefined:categoryValue,targetRow:target||undefined});
      setLast("Übernommen: "+row[0]+" · "+row[series]+(yOpts.target||y.unit?" "+(yOpts.target||y.unit):""));
      setYn(zero);setYm(false);setYt(yt===null?null:"0");setCategory("");setTarget("");setError("");
    }catch(e){setError(e instanceof Error?e.message:String(e));}
  }
  return <Modal title="Messwert hinzufügen" close={close} wide>
    <div className="live-measurements">
      <p className="measurement-help">Drehräder scrollen oder Zahl direkt eingeben. Erst „Übernehmen“ speichert den Messwert.</p>
      {sourceProblem?<><p role="alert">{sourceProblem}</p>{raw&&<button type="button" className="primary" onClick={raw}>Rohdaten öffnen</button>}</>:<>
      {indices.length>1&&<label className="field">Messreihe<select aria-label="Messreihe" value={series} onChange={e=>{setSelected(Number(e.target.value));setYu(null);setYn(zero);setYm(false);setYt(null);setTarget("");}}>
        {indices.map(i=><option key={i} value={i}>{c.data[0][i]||"Reihe "+i}</option>)}</select></label>}
      {numeric?<ReadingWheels label={"X · "+labelX} number={xn} setNumber={setXn} negative={xm} setNegative={setXm} precision={xp} setPrecision={setXp}
        unit={xUnit} setUnit={setXu} choices={xOpts.choices} typed={xt} setTyped={setXt}/>:<label className="field">Kategorie<input aria-label="Kategorie" value={category} placeholder={categoryValue} maxLength={200} onChange={e=>setCategory(e.target.value)}/></label>}
      <ReadingWheels label={"Y · "+labelY} number={yn} setNumber={setYn} negative={ym} setNegative={setYm} precision={yp} setPrecision={setYp}
        unit={yUnit} setUnit={setYu} choices={yOpts.choices} typed={yt} setTyped={setYt}/>
      {(targets.length>0||target!=="")&&<label className="field">Messzeile<select aria-label="Messzeile" value={target} onChange={e=>setTarget(e.target.value)}>
        <option value="">Neue Messzeile / Wiederholung</option>
        {target&&!targets.some(t=>t.key===target)&&<option value={target} disabled>Nicht mehr verfügbar</option>}
        {targets.map(t=><option key={t.key} value={t.key}>{t.label} ergänzen</option>)}
      </select></label>}
      <div className="measurement-summary">
        <span>Im Diagramm: <strong data-measurement-preview>{converted||"–"}</strong></span>
        <span>{count} Messzeilen{c.source?" · mit Tabelle verbunden":""}</span>
      </div>
      {(problem||error)&&<p role="alert">{problem||error}</p>}
      {last&&<p role="status">{last}</p>}
      </>}
      <footer><button type="button" onClick={details}>Diagrammdaten</button><button type="button" onClick={close}>Fertig</button>
        <button type="button" className="primary" disabled={!!problem||!!target&&!targets.some(t=>t.key===target)} onClick={submit}><Check/> Übernehmen</button></footer>
    </div>
  </Modal>;
}
