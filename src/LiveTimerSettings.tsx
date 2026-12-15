import { labelRef } from "./keyboard-format";
import { labelStyle } from "./label-style";
import { timerCaption } from "./timer-caption";
import {useContext,useState} from "react";
import {PersonalColors} from "./personal-colors";
import {Check} from "lucide-react";
import {normalizeTimerName,timerColors,timerNameLimit} from "./timer-caption";
import {Modal} from "./ui";
import type {Item} from "./model";

export function LiveTimerSettings({it,close,save}:{it:Item;close:()=>void;save:(p:Partial<Item>)=>void}){
  const personal=useContext(PersonalColors);
  const colors={...Object.fromEntries(personal.slice(0,3).filter(c=>/^#[0-9a-f]{6}$/i.test(c)).map(c=>[c,c])),...timerColors};
  const [name,setName]=useState(it.timerName??""),[color,setColor]=useState(it.color),[sound,setSound]=useState(!!it.sound);
  const [format,setFormat]=useState(it.timerStyle);
  return <Modal title="Timer einstellen" close={close}>
    <form className="live-timer-settings" onSubmit={e=>{e.preventDefault();save({timerName:normalizeTimerName(name)||undefined,timerStyle:format,color,sound});}}>
      <label className="field">Timername<input ref={labelRef({size:timerCaption(it.timerName||"A",it.w,it.h)?.font,bold:true,color:"#243229",...format},patch=>setFormat(prev=>({...prev,...patch})))} style={labelStyle(format)} aria-label="Timername" value={name} onChange={e=>setName(e.target.value)} maxLength={timerNameLimit} placeholder="z. B. Gruppe 1"/></label>
      <div className="field"><span>Timerfarbe</span><div className="timer-live-colors">
        {Object.entries(colors).map(([v,n])=><button type="button" key={v} title={n} aria-label={"Farbe "+n} aria-pressed={color===v}
          style={{background:v,color:"white"}} onClick={()=>setColor(v)}>{color===v&&<Check/>}</button>)}
        <label className="timer-custom-color" title="Eigene Farbe"><input type="color" list="folio-palette" aria-label="Eigene Timerfarbe" value={/^#[0-9a-f]{6}$/i.test(color)?color:"#ae532f"} onChange={e=>setColor(e.target.value)}/></label>
      </div></div>
      <label className="toggle">Signalton<input type="checkbox" checked={sound} onChange={e=>setSound(e.target.checked)}/></label>
      <footer><button type="button" onClick={close}>Abbrechen</button><button className="primary">Übernehmen</button></footer>
    </form>
  </Modal>;
}
