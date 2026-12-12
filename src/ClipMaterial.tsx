import {useEffect,useRef,useState,type PointerEvent} from "react";
import {Modal} from "./ui";
import {cropPixels,selectionFraction,type Fraction} from "./material-layout";
const full={x:0,y:0,w:1,h:1};
export function ClipMaterial({src,close,adopt,adoptText}:{
  src:string;close:()=>void;adopt:(data:string,w:number,h:number)=>void;adoptText:(text:string)=>void;
}){
  const [rect,setRect]=useState<Fraction>(full),[loaded,setLoaded]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[text,setText]=useState<string|null>(null);
  const image=useRef<HTMLImageElement>(null),alive=useRef(true),working=useRef(false);
  const drag=useRef<{id:number;start:{x:number;y:number};previous:Fraction}|null>(null);
  const job=useRef<string|null>(null);
  function cancel(){const token=job.current;job.current=null;working.current=false;if(token)void window.folioDesktop?.cancelRecognition?.(token).catch(()=>{});}
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;cancel();};},[]);
  function stopRecognition(){cancel();setBusy(false);setError("");}
  function closeClip(){cancel();close();}
  const point=(e:PointerEvent<HTMLDivElement>)=>{
    const b=image.current!.getBoundingClientRect();
    return {x:(e.clientX-b.left)/b.width,y:(e.clientY-b.top)/b.height};
  };
  function raster(){
    const img=image.current;
    if(!img||!loaded)throw Error("Bild noch nicht geladen.");
    const b=cropPixels(rect,img.naturalWidth,img.naturalHeight);
    const ratio=Math.min(1,4096/Math.max(b.w,b.h),Math.sqrt(16_000_000/(b.w*b.h)));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(2,Math.round(b.w*ratio));canvas.height=Math.max(2,Math.round(b.h*ratio));
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("Bildausschnitt nicht verfügbar.");
    ctx.drawImage(img,b.x,b.y,b.w,b.h,0,0,canvas.width,canvas.height);
    return canvas;
  }
  async function recognize(){
    if(working.current)return;
    const api=window.folioDesktop?.recognizeText;if(!api)return;
    const token=crypto.randomUUID();job.current=token;
    working.current=true;setBusy(true);setError("");setText(null);
    try{
      const c=raster();
      const blob=await new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("Ausschnitt nicht lesbar.")),"image/png"));
      c.width=0;
      const bytes=await blob.arrayBuffer();
      if(!alive.current||job.current!==token)return;
      const lines=await api(bytes,token);
      if(!alive.current||job.current!==token)return;
      setText(lines.join("\n"));if(!lines.length)setError("Kein Text erkannt. Bildqualität und Ausschnitt prüfen.");
    }catch(error){if(alive.current&&job.current===token)setError(error instanceof Error&&error.message.includes("Zeitlimit")?"Die lokale Texterkennung hat ihr Zeitlimit erreicht. Bitte erneut versuchen oder einen kleineren Ausschnitt wählen.":"Text konnte nicht lokal erkannt werden. Bitte Bildqualität und Ausschnitt prüfen.");}
    finally{if(alive.current&&job.current===token){job.current=null;working.current=false;setBusy(false);}}
  }
  return <Modal title="Ausschnitt und Texterkennung" close={closeClip} wide>
    <p>Markiere einen Ausschnitt der angezeigten Bildfassung. Nur dieser Bereich wird als Bild oder erkannter Text übernommen; die Quelle bleibt unverändert. Große Ausschnitte werden auf höchstens 4096 Pixel Kantenlänge begrenzt.</p>
    <div className="clip-stage"><div className="clip-surface"
      onPointerDown={e=>{
        if(!loaded||busy||e.button!==0||drag.current||!e.isPrimary)return;
        e.preventDefault();const p=point(e);drag.current={id:e.pointerId,start:p,previous:rect};
        e.currentTarget.setPointerCapture(e.pointerId);setRect(selectionFraction(p,p));setText(null);
      }}
      onPointerMove={e=>{if(drag.current?.id===e.pointerId)setRect(selectionFraction(drag.current.start,point(e)));}}
      onPointerUp={e=>{
        if(drag.current?.id!==e.pointerId)return;
        const r=selectionFraction(drag.current.start,point(e));setRect(r.w>.003&&r.h>.003?r:drag.current.previous);drag.current=null;
      }}
      onPointerCancel={e=>{if(drag.current?.id===e.pointerId){setRect(drag.current.previous);drag.current=null;}}}
      onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId){setRect(drag.current.previous);drag.current=null;}}}
    >
      <img ref={image} src={src} alt="Bildfassung zur Auswahl" draggable={false} onLoad={()=>setLoaded(true)} onError={()=>setError("Bild konnte nicht geöffnet werden.")}/>
      {loaded&&<div className="clip-selection" style={{left:rect.x*100+"%",top:rect.y*100+"%",width:rect.w*100+"%",height:rect.h*100+"%"}}/>}
    </div></div>
    <div className="material-toolbar">
      <button type="button" disabled={busy} onClick={()=>{setRect(full);setText(null);}}>Ganzes Bild</button>
      {window.folioDesktop?.recognizeText&&<button type="button" disabled={busy||!loaded} onClick={()=>void recognize()}>Text lokal erkennen</button>}
      <button type="button" className="primary" disabled={busy||!loaded} onClick={()=>{
        try{const c=raster();const data=c.toDataURL("image/png");const w=c.width,h=c.height;c.width=0;adopt(data,w,h);}
        catch(e){setError(e instanceof Error?e.message:String(e));}
      }}>Ausschnitt übernehmen</button>
    </div>
    {busy&&<div className="material-toolbar"><p role="status">Text wird lokal erkannt …</p><button type="button" onClick={stopRecognition}>Erkennung abbrechen</button></div>}{error&&<p role="alert">{error}</p>}
    {text!==null&&<div className="ocr-review"><label>Erkannter Text – bitte prüfen
      <textarea rows={7} value={text} onChange={e=>setText(e.target.value)}/>
    </label><p>Erkennung und Lesereihenfolge können fehlerhaft sein. Handschrift, Fachbegriffe und Zahlen kontrollieren.</p>
    <button type="button" disabled={!text.trim()||text.length>12000} onClick={()=>adoptText(text)}>Als bearbeitbaren Text übernehmen</button></div>}
  </Modal>;
}
