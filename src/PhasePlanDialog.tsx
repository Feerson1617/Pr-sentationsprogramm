import {useContext,useState} from "react";
import {Plus,Trash2,Check} from "lucide-react";
import {PersonalColors} from "./personal-colors";
import {timerColors} from "./timer-caption";
import {defaultPhasePlan,normalizePhaseName,phaseForms,validPhasePlan,type PhasePlan,type PhaseForm} from "./phase-plan";
import {Modal} from "./ui";

export function PhasePlanDialog({initial,close,save}:{initial?:PhasePlan;close:()=>void;save:(plan:PhasePlan)=>void}){
  const seed=initial??defaultPhasePlan();
  const [rows,setRows]=useState(()=>seed.phases.map(p=>({...p,minutes:String(p.minutes)})));
  const [color,setColor]=useState(seed.color),[sound,setSound]=useState(seed.sound);
  const personal=useContext(PersonalColors);
  const colors={...Object.fromEntries(personal.slice(0,3).filter(c=>/^#[0-9a-f]{6}$/i.test(c)).map(c=>[c,c])),...timerColors};
  const plan:PhasePlan={version:1,color,sound,phases:rows.map(p=>({name:normalizePhaseName(p.name),minutes:Number(p.minutes),form:p.form}))};
  const valid=validPhasePlan(plan);
  function patch(index:number,value:Partial<(typeof rows)[number]>){setRows(old=>old.map((row,i)=>i===index?{...row,...value}:row));}
  return <Modal title="Arbeitsphasen vorbereiten" close={close} wide>
    <form className="phase-plan-dialog" onSubmit={e=>{e.preventDefault();if(valid)save(plan);}}>
      <p>Plane bis zu drei Arbeitsphasen. Die Einstellungen werden mit der Präsentation gespeichert. Die Uhr startet immer erst im Unterricht auf deinen Klick.</p>
      {rows.map((row,i)=><fieldset key={i} className="planned-phase">
        <legend>Phase {i+1}</legend>
        <label className="field">Name<input aria-label={"Name Phase "+(i+1)} value={row.name} maxLength={30} required onChange={e=>patch(i,{name:e.target.value})}/></label>
        <label className="field">Minuten<input aria-label={"Dauer Phase "+(i+1)} type="number" min={1} max={180} step={1} required value={row.minutes} onChange={e=>patch(i,{minutes:e.target.value})}/></label>
        <label className="field">Sozialform<select aria-label={"Sozialform Phase "+(i+1)} value={row.form} onChange={e=>patch(i,{form:e.target.value as PhaseForm})}>{phaseForms.map(f=><option key={f} value={f}>{f||"Ohne Angabe"}</option>)}</select></label>
        <button type="button" className="phase-remove" aria-label={"Phase "+(i+1)+" entfernen"} title="Phase entfernen" disabled={rows.length===1} onClick={()=>setRows(old=>old.filter((_,k)=>k!==i))}><Trash2/></button>
      </fieldset>)}
      {rows.length<3&&<button type="button" onClick={()=>setRows(old=>[...old,{name:"Weitere Phase",minutes:"5",form:""}])}><Plus/> Phase hinzufügen</button>}
      <div className="field"><span>Farbe</span><div className="timer-live-colors">
        {Object.entries(colors).map(([v,n])=><button type="button" key={v} title={n} aria-label={"Farbe "+n} aria-pressed={color===v} style={{background:v,color:"white"}} onClick={()=>setColor(v)}>{color===v&&<Check/>}</button>)}
        <label className="timer-custom-color" title="Eigene Farbe"><input type="color" list="folio-palette" aria-label="Eigene Phasenfarbe" value={color} onChange={e=>setColor(e.target.value)}/></label>
      </div></div>
      <label className="toggle">Signalton am Phasenende<input type="checkbox" checked={sound} onChange={e=>setSound(e.target.checked)}/></label>
      {valid?<p className="phase-total">Gesamte geplante Arbeitszeit: <strong>{plan.phases.reduce((sum,p)=>sum+p.minutes,0)} min</strong></p>:<p role="status">Bitte jeder Phase einen Namen und 1–180 ganze Minuten geben.</p>}
      <footer><button type="button" onClick={close}>Abbrechen</button><button type="submit" className="primary" disabled={!valid}>Plan übernehmen</button></footer>
    </form>
  </Modal>;
}
