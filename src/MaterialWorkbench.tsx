import {useEffect,useRef,useState} from "react";
import {Modal} from "./ui";
import {FittedSlide} from "./SlideView";
import {imageAccept} from "./file-import";
import {readMaterial} from "./material-results";
import {rasterPageItem,visibleRasterPage,type MaterialPage} from "./material-layout";
import {materialPreviewNotice} from "./material-preview";
import type {Doc} from "./model";
type Result={doc:Doc;page:number;label:number;notice:string};
const accepted=imageAccept+",.pdf,application/pdf,.docx,.pptx,.mysteryboard";

export function MaterialWorkbench({initialFiles,close,adopt,clip,compare}:{
  initialFiles:File[];close:()=>void;adopt:(pages:MaterialPage[])=>void;
  clip:(src:string)=>void;compare:(sources:[string,string])=>void;
}){
  const [results,setResults]=useState<Result[]>([]),[focus,setFocus]=useState<string|null>(null);
  const previousView=useRef<{focus:string|null;pages:Result[]}>({focus:null,pages:[]});
  const [projected,setProjected]=useState(false),[zoom,setZoom]=useState(1);
  const [status,setStatus]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[preparing,setPreparing]=useState(false);
  const prepareTicket=useRef(0);
  const input=useRef<HTMLInputElement>(null),alive=useRef(true),epoch=useRef(0),working=useRef(false);
  const current=useRef<Result[]>([]),counter=useRef(0);
  function update(next:Result[]){current.current=next;setResults(next);}
  async function load(files:File[]){
    if(!files.length||working.current||preparing)return;
    const remaining=4-current.current.length;
    if(remaining<=0){setError("Maximal vier Ergebnisse gleichzeitig. Entferne zuerst ein Ergebnis.");return;}
    const batch=files.slice(0,remaining),ticket=++epoch.current;
    working.current=true;setBusy(true);setError(files.length>remaining?"Nur die ersten "+remaining+" Dateien werden angezeigt.":"");
    const check=()=>{if(!alive.current||ticket!==epoch.current)throw Error("Materialansicht beendet.");};
    try{
      for(const [i,file] of batch.entries()){
        setStatus("Ergebnis "+(i+1)+" von "+batch.length+" wird geöffnet …");
        try{
          const doc=await readMaterial(file,check);check();
          const memory=[...current.current.map(r=>r.doc),doc].reduce((n,d)=>n+Object.values(d.media).reduce((sum,s)=>sum+s.length,0),0);
          if(memory>130_000_000)throw Error("Vorschauen benötigen zu viel Arbeitsspeicher. Bitte ein Ergebnis entfernen.");
          update([...current.current,{doc,page:0,label:++counter.current,notice:materialPreviewNotice(file)}]);
        }catch{
          check();
          // Parser/OS messages can contain student names, paths or source text.
          // This dialog is projected; do not expose those details.
          setError("Ergebnis "+(i+1)+" konnte nicht geöffnet werden. Bitte Dateiformat, Größe (bis 30 MB) und Vollständigkeit prüfen; gegebenenfalls als PDF oder Bild exportieren.");
        }
      }
    }catch{/* Closing the view discards unfinished imports. */}
    finally{if(alive.current&&ticket===epoch.current){working.current=false;setBusy(false);setStatus("");}}
  }
  useEffect(()=>{
    alive.current=true;
    if(initialFiles.length)void load(initialFiles);
    return()=>{alive.current=false;epoch.current++;working.current=false;};
  },[]);
  const visible=focus?results.filter(r=>r.doc.id===focus):results;
  const pages=visible.map(r=>({doc:r.doc,slide:r.doc.slides[r.page]}));
  const canCompare=pages.length===2&&pages.every(page=>!!rasterPageItem(page));
  const workingView=busy||preparing;
  async function prepareView(selected:MaterialPage[],mode:"clip"|"compare"){
    const ticket=++prepareTicket.current;
    setPreparing(true);setError("");
    try{
      const sources=await Promise.all(selected.map(visibleRasterPage));
      if(!alive.current||ticket!==prepareTicket.current||!selected.every(page=>current.current.some(r=>r.doc===page.doc&&r.doc.slides[r.page]===page.slide)))return;
      if(mode==="clip")clip(sources[0]);else compare([sources[0],sources[1]]);
    }catch{if(alive.current&&ticket===prepareTicket.current)setError("Sichtbarer Bildbereich konnte nicht geöffnet werden. Original bleibt unverändert.");}
    finally{if(alive.current&&ticket===prepareTicket.current)setPreparing(false);}
  }
  function step(id:string,delta:number){
    update(current.current.map(r=>r.doc.id===id?{...r,page:Math.min(r.doc.slides.length-1,Math.max(0,r.page+delta))}:r));
  }
  const leaveProjection=()=>{setFocus(previousView.current.focus);update(previousView.current.pages);setProjected(false);setZoom(1);};
  return <Modal title={projected?"Schülerergebnisse · Projektion":"Schülerergebnisse"} close={projected?leaveProjection:close} wide className={projected?"material-presentation":""}>
    {projected?<>
      <div className="material-toolbar material-project-controls">
        <button type="button" onClick={leaveProjection}>Zur Materialauswahl</button>
        <button type="button" onClick={()=>{setFocus(null);setZoom(1);}} disabled={!focus}>Alle Ergebnisse</button>
        {results.map(r=><button type="button" key={r.doc.id} aria-pressed={focus===r.doc.id} onClick={()=>{setFocus(r.doc.id);setZoom(1);}}>Ergebnis {r.label}</button>)}
        {visible.length===1&&<><button type="button" disabled={zoom===1} onClick={()=>setZoom(1)}>Einpassen</button><button type="button" disabled={zoom>=2} onClick={()=>setZoom(z=>Math.min(2,z+.5))}>Vergrößern</button></>}
      </div>
      <div className={"material-projection-area"+(visible.length===1?" one":"")}>
        {visible.map(r=><section key={r.doc.id} className="material-project-page">
          <header><strong>Ergebnis {r.label}</strong><span>Seite {r.page+1} / {r.doc.slides.length}</span></header>
          {r.notice&&<p className="material-format-notice" role="note">{r.notice}</p>}
          <div className="material-project-scroll"><div className="material-project-fit" style={{width:(visible.length===1?zoom:1)*100+"%",height:(visible.length===1?zoom:1)*100+"%"}}><FittedSlide doc={r.doc} slide={r.doc.slides[r.page]}/></div></div>
          {r.doc.slides.length>1&&<div className="material-toolbar"><button type="button" disabled={!r.page} onClick={()=>step(r.doc.id,-1)}>Vorherige Seite</button><button type="button" disabled={r.page===r.doc.slides.length-1} onClick={()=>step(r.doc.id,1)}>Nächste Seite</button></div>}
        </section>)}
      </div>
    </>:
    <div className="material-workbench" onDragOver={e=>{e.preventDefault();e.stopPropagation();}} onDrop={e=>{
      e.preventDefault();e.stopPropagation();void load(Array.from(e.dataTransfer.files));
    }}>
      <p className="material-hint">Nur im Arbeitsspeicher. Dateien und Dateinamen werden nicht in die Bibliothek geschrieben. Namen im Bild oder Text bleiben sichtbar.</p>
      <div className="material-toolbar">
        <button type="button" disabled={workingView||results.length>=4} onClick={()=>input.current?.click()}>Dateien zeigen</button>
        <input hidden ref={input} type="file" multiple accept={accepted} aria-label="Schülerdateien" onChange={e=>{
          const files=Array.from(e.target.files??[]);e.target.value="";void load(files);
        }}/>
        {focus&&<button type="button" disabled={workingView} onClick={()=>setFocus(null)}>Alle Ergebnisse</button>}
        <button type="button" disabled={!pages.length||workingView} onClick={()=>{previousView.current={focus,pages:current.current};setZoom(1);setProjected(true);}}>Groß zeigen</button>
        {canCompare&&<button type="button" disabled={workingView} onClick={()=>void prepareView(pages,"compare")}>Bildvergleich</button>}
        <button type="button" className="primary" disabled={!pages.length||workingView} onClick={()=>adopt(pages)}>Auf aktuelle Folie übernehmen</button>
      </div>
      {!results.length&&!busy&&<div className="material-empty">Bis zu vier Dateien hier ablegen oder über „Dateien zeigen“ öffnen.</div>}
      {(status||preparing)&&<p role="status">{preparing?"Sichtbarer Bildbereich wird vorbereitet …":status}</p>}{error&&<p role="alert">{error}</p>}
      <div className={"material-results"+(visible.length===1?" one":"")} data-count={visible.length}>
        {visible.map(r=>{
          const page={doc:r.doc,slide:r.doc.slides[r.page]},image=rasterPageItem(page);
          return <section key={r.doc.id} data-material-result={r.label} className="material-result">
            <header><strong>Ergebnis {r.label}</strong><span>{r.page+1} / {r.doc.slides.length}</span></header>
            {r.notice&&<p className="material-format-notice" role="note">{r.notice}</p>}
            <div className="material-result-preview"><FittedSlide doc={r.doc} slide={page.slide}/></div>
            <div className="material-toolbar">
              {r.doc.slides.length>1&&<>
                <button type="button" aria-label={"Vorherige Seite Ergebnis "+r.label} disabled={workingView||!r.page} onClick={()=>step(r.doc.id,-1)}>‹</button>
                <button type="button" aria-label={"Nächste Seite Ergebnis "+r.label} disabled={workingView||r.page===r.doc.slides.length-1} onClick={()=>step(r.doc.id,1)}>›</button>
              </>}
              {results.length>1&&!focus&&<button type="button" disabled={workingView} onClick={()=>setFocus(r.doc.id)}>Vergrößern</button>}
              {image&&<button type="button" disabled={workingView} onClick={()=>void prepareView([page],"clip")}>Ausschnitt</button>}
              <button type="button" disabled={workingView} onClick={()=>{update(current.current.filter(x=>x.doc.id!==r.doc.id));if(focus===r.doc.id)setFocus(null);}}>Entfernen</button>
            </div>
          </section>;
        })}
      </div>
    </div>}
  </Modal>;
}
export function ImageCompare({sources,close}:{sources:[string,string];close:()=>void}){
  const [value,setValue]=useState(50);
  return <Modal title="Bildvergleich" close={close} wide>
    <p>Die sichtbaren Bildfassungen überlagern und mit dem Regler vergleichen. Bereits ausgeblendete Bildbereiche bleiben verborgen. Die Bilder werden eingepasst, nicht automatisch registriert.</p>
    <div className="image-compare">
      <img src={sources[0]} alt="Erstes Bild" draggable={false}/>
      <img src={sources[1]} alt="Zweites Bild" draggable={false} style={{clipPath:"inset(0 "+(100-value)+"% 0 0)"}}/>
      <span className="image-compare-line" style={{left:value+"%"}}/>
    </div>
    <label className="field">Vergleich
      <input type="range" min={0} max={100} value={value} onChange={e=>setValue(e.target.valueAsNumber)}/>
    </label>
  </Modal>;
}
