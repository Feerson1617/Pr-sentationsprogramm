import {useState} from "react";
import type {Doc} from "./model";
import {FittedSlide} from "./SlideView";
import {Modal} from "./ui";

/** Thumbnails deliberately show only step zero and no uncovered solutions. */
export function LiveSlidePicker({doc,index,close,choose}:{doc:Doc;index:number;close:()=>void;choose:(n:number)=>void}){
  const perPage=12;
  const [page,setPage]=useState(Math.floor(index/perPage)),[number,setNumber]=useState(String(index+1));
  const last=Math.max(0,Math.ceil(doc.slides.length/perPage)-1);
  const valid=/^\d+$/.test(number)&&Number(number)>=1&&Number(number)<=doc.slides.length;
  return <Modal title="Zur Folie wechseln" close={close} wide className="live-slide-picker">
    <form className="slide-jump-form" onSubmit={e=>{e.preventDefault();if(valid)choose(Number(number)-1);}}>
      <label>Foliennummer <input aria-label="Foliennummer" inputMode="numeric" value={number} onChange={e=>setNumber(e.target.value)}/></label>
      <button type="submit" className="primary" disabled={!valid}>Wechseln</button>
    </form>
    <div className="slide-jump-grid">
      {doc.slides.slice(page*perPage,(page+1)*perPage).map((slide,i)=>{const n=page*perPage+i;return <button type="button" key={slide.id} className={n===index?"current":""} aria-label={"Folie "+(n+1)} onClick={()=>choose(n)}>
        <div className="slide-jump-preview"><FittedSlide doc={doc} slide={slide} step={0} uncovered={[]}/></div><span>Folie {n+1}{n===index?" · aktuell":""}</span>
      </button>;})}
    </div>
    <footer><button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Zurück</button><span>{page+1} / {last+1}</span><button disabled={page>=last} onClick={()=>setPage(p=>p+1)}>Weiter</button></footer>
  </Modal>;
}
