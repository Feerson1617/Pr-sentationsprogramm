import { blank,slide,type Doc } from "./model";
import { imageResource,imageType } from "./file-import";
import { importPages,openPDF } from "./pdf";
import { pptxResources } from "./pptx-import";
import { wordResources } from "./word-import";
import { mysteryResources } from "./mystery-import";
import { legacyMysteryPayload,mysteryPngPayload,readMystery } from "./mystery-format";
import type { ImportResult } from "./file-import";

/** RAM-only material import, never writes to the project or app library. */
export async function readMaterial(file:File,check=()=>{}):Promise<Doc>{
  if(file.size>30_000_000)throw Error("Bitte eine Datei unter 30 MB wählen.");
  const doc=blank("Schülerergebnis");
  let result:ImportResult|undefined;
  const type=imageType(file);
  if(/\.mysteryboard$/i.test(file.name)){
    result=await mysteryResources(await readMystery(new Uint8Array(await file.arrayBuffer())),doc);
  }else if(type==="image/png"){
    const payload=mysteryPngPayload(new Uint8Array(await file.arrayBuffer()));
    if(payload&&!legacyMysteryPayload(payload))result=await mysteryResources(await readMystery(payload,true),doc);
  }
  if(!result&&/\.pptx$/i.test(file.name))result=await pptxResources(file,doc,check);
  if(!result&&/\.docx$/i.test(file.name))result=await wordResources(file,doc,check,"Ergebnis");
  if(!result&&(file.type==="application/pdf"||/\.pdf$/i.test(file.name))){
    const pdf=await openPDF(file);
    try{
      check();
      if(pdf.numPages>16)throw Error("Für den Schnellvergleich bitte höchstens 16 PDF-Seiten pro Datei verwenden.");
      result=await importPages(pdf,"Ergebnis","",doc,false,{keepSource:false,check,maxRasterBytes:65_000_000});
    }finally{await pdf.destroy();}
  }
  if(!result&&type){
    const {src,element}=await imageResource(file,doc);
    const scale=Math.min(doc.width/element.w,doc.height/element.h)*.96;
    element.w*=scale;element.h*=scale;element.x=(doc.width-element.w)/2;element.y=(doc.height-element.h)/2;
    result={media:{[element.asset!]:src},items:[],slides:[{...slide("Ergebnis"),bg:"#ffffff",items:[element]}]};
  }
  check();
  if(!result||!result.slides.length)throw Error("Bitte Bild, PDF, DOCX, PPTX oder vollständige MysteryBoard-Datei wählen. Goodnotes als PDF exportieren.");
  if(result.slides.length>24)throw Error("Zu viele Seiten für den Schnellvergleich.");
  const size=Object.values(result.media).reduce((sum,s)=>sum+s.length,0);
  if(size>65_000_000)throw Error("Diese Vorschau benötigt zu viel Arbeitsspeicher. Bitte Datei verkleinern.");
  return {...doc,media:result.media,slides:result.slides};
}
