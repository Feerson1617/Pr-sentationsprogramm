import { item, slide, uid, slideNumbers, type Doc, type Item } from "./model";
import { importPages, openPDF } from "./pdf";
import { growText } from "./text-layout";
import { escapeMaterialText } from "./mystery-import";
import { pdfTextBlocks, splitWhiteRegions, type TextRun } from "./worksheet-layout";
import type { ImportResult } from "./file-import";

async function partition(src:string){
  const img=new Image();img.src=src;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight)throw Error("Arbeitsblatt konnte nicht gelesen werden.");
  const ratio=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));
  canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  if(!ctx)throw Error("Arbeitsblattanalyse nicht verfügbar.");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const width=canvas.width,height=canvas.height;
  const rects=splitWhiteRegions(ctx.getImageData(0,0,width,height).data,width,height);
  canvas.width=0;
  return {rects:rects.map(r=>({x:r.x/width,y:r.y/height,w:r.w/width,h:r.h/height})),width:img.naturalWidth,height:img.naturalHeight};
}
function tileObjects(base:Item,rects:{x:number;y:number;w:number;h:number}[]){
  if(rects.length===1)return [base];
  return rects.map(r=>item("image",{
    asset:base.asset,x:base.x+base.w*r.x,y:base.y+base.h*r.y,w:base.w*r.w,h:base.h*r.h,
    fit:"fill",cropRect:r,
  }));
}
export async function worksheetImageResources(src:string,name:string,doc:Doc):Promise<ImportResult>{
  const {rects,width,height}=await partition(src);
  const asset=uid(),k=Math.min(doc.width/width,doc.height/height),w=width*k,h=height*k;
  const base=item("image",{asset,x:(doc.width-w)/2,y:(doc.height-h)/2,w,h,fit:"fill"});
  return {media:{[asset]:src},items:[],slides:[{...slide(name.replace(/\.[^.]+$/,"")+" · Bausteine"),bg:"#ffffff",
    notes:rects.length===1?"Keine sichere Trennlinie erkannt. Das vollständige Bild bleibt als ein Element erhalten.":"Visuelle Ausschnitte des unveränderten Originals; jedes Element lässt sich verschieben, skalieren und zuschneiden. Keine OCR oder Texterkennung.",
    items:tileObjects(base,rects)}]};
}
export async function worksheetPDFResources(pdf:Awaited<ReturnType<typeof openPDF>>,name:string,selection:string,doc:Doc,mode:"tiles"|"text",check=()=>{}):Promise<ImportResult>{
  const pages=slideNumbers(selection,pdf.numPages);
  if(pages.length>20)throw Error("Bitte höchstens 20 Arbeitsblattseiten pro Import auswählen.");
  // Reuse the established faithful page raster and retained vector PDF source.
  const result=await importPages(pdf,name,selection,doc,false,{check});
  const slides:ImportResult["slides"]=[];
  for(const [i,original] of result.slides.entries()){
    check();
    const base=original.items[0];
    if(mode==="tiles"){
      const {rects}=await partition(result.media[base.asset!]??doc.media[base.asset!]);
      if(rects.length===1){
        original.notes="Keine sichere Trennlinie erkannt. Die originale PDF-Seite bleibt vollständig erhalten.";
        slides.push(original);continue;
      }
      original.name+=" · Original";slides.push(original);
      slides.push({...slide(original.name.replace(/ · Original$/,"")+" · Bausteine"),bg:"#ffffff",notes:"Visuell getrennte, nichtdestruktive Ausschnitte; keine OCR. Die vorhergehende Folie enthält die vollständige originale PDF-Seite.",items:tileObjects(base,rects)});
      continue;
    }
    const p=await pdf.getPage(pages[i]+1);
    const viewport=p.getViewport({scale:1}),content=await p.getTextContent();
    const runs:TextRun[]=[];
    for(const value of content.items){
      if(!("str" in value)||!value.str.trim())continue;
      const [x,y]=viewport.convertToViewportPoint(value.transform[4],value.transform[5]);
      const h=Math.max(1,Math.abs(value.height)||Math.hypot(value.transform[0],value.transform[1]));
      // The text layer is retained as editable text, even when PDF typography,
      // annotations or vertical writing cannot be reproduced.
      runs.push({text:value.str,x,y:y-h,w:Math.max(0,value.width),h,end:value.hasEOL});
    }
    const blocks=pdfTextBlocks(runs);
    p.cleanup();original.name+=" · Original";slides.push(original);
    if(!blocks.length){
      original.notes="Keine eingebettete PDF-Textschicht gefunden. Das Original wurde erhalten; für Scans visuelle Bausteine verwenden.";
      continue;
    }
    const scale=base.w/viewport.width;
    const texts=blocks.map(b=>{
      const t=item("text",{x:base.x+b.x*scale,y:base.y+b.y*scale,w:Math.max(12,(b.w+b.fontSize*.3)*scale),
        h:Math.max(12,b.h*scale),size:Math.max(1,b.fontSize*scale),html:escapeMaterialText(b.text),
        align:"left",font:"DM Sans",leading:1.15});
      growText(t);return t;
    });
    slides.push({...slide(original.name.replace(/ · Original$/,"")+" · Textbausteine"),bg:"#ffffff",notes:"Editierbare Textschicht des PDFs, nach Positionen gruppiert. Keine OCR. Bilder, Handschrift und PDF-Sonderformatierungen sind auf der vorhergehenden Originalfolie erhalten. Lesereihenfolge und Umbrüche bei komplexem Layout prüfen.",items:texts});
  }
  return {...result,slides};
}
