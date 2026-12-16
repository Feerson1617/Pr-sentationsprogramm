import {projectParts} from "./cover";
import type {Doc} from "./model";
import {PDFDocument,rgb} from "pdf-lib";

/** Omit the content, not just its visible representation. Keep the saved lesson
 * unchanged. Connected solution arrows and derived charts are omitted as well. */
export function studentPDF(doc:Doc):Doc{
  const shown=new Set<string>();
  const blocked=new Set(doc.slides.flatMap(s=>s.items.filter(it=>it.cover||it.hidden).map(it=>it.id)));
  const all=doc.slides.flatMap(s=>s.items);
  const known=new Set(all.map(it=>it.id));
  for(const it of all){
    const source=it.chart?.source?.table??it.statisticsSource?.table??it.valueSource;
    if((source&&!known.has(source))||it.chart?.sourceMissing)blocked.add(it.id);
  }
  let changed=true;
  while(changed){
    changed=false;
    for(const it of all){
      if(blocked.has(it.id))continue;
      if((it.living&&(!known.has(it.living)||blocked.has(it.living)))||
        it.connection?.ends.some(e=>e.target&&(!known.has(e.target)||blocked.has(e.target)))||
        it.targetIds?.some(id=>blocked.has(id))||(it.chart?.source&&blocked.has(it.chart.source.table))||(it.statisticsSource&&blocked.has(it.statisticsSource.table))||(it.valueSource&&blocked.has(it.valueSource))){
        blocked.add(it.id);changed=true;
      }
    }
  }
  const media:Record<string,string>={};
  const keep=(id?:string)=>{if(id&&Object.hasOwn(doc.media,id))media[id]=doc.media[id];};
  const slides=doc.slides.map(({states:_,...s})=>{
    keep(s.bgAsset);
    return {...s,notes:"",order:s.order?.filter(id=>!blocked.has(id)),items:s.items.filter(it=>!blocked.has(it.id)).map(it=>{
      const copy=structuredClone(it);
      projectParts(copy,shown);
      keep(copy.asset);
      // For the student edition never carry the hidden vector contents of an
      // imported PDF page; use the existing rendered page instead.
      delete copy.pdfAsset;delete copy.pdfPage;
      return copy;
    })};
  });
  return {...doc,name:doc.name+" – Schülerfassung",media,slides};
}

export async function imposeHandout(bytes:Uint8Array,per:2|4,title:string){
  const source=await PDFDocument.load(bytes);
  const pages=source.getPages();
  if(!pages.length||pages.length>500)throw Error("Handout benötigt 1–500 Folien.");
  const output=await PDFDocument.create();
  const W=595.28,H=841.89,margin=28,gap=14,columns=per===4?2:1,rows=2;
  const w=(W-margin*2-gap*(columns-1))/columns,h=(H-margin*2-gap)/rows;
  for(let i=0;i<pages.length;i+=per){
    const sheet=output.addPage([W,H]);
    for(let j=0;j<per&&i+j<pages.length;j++){
      const src=pages[i+j];
      const size=src.getSize(),k=Math.min(w/size.width,h/size.height);
      if(!Number.isFinite(k)||k<=0)throw Error("Ungültige Foliengröße im Handout.");
      const x=margin+(j%columns)*(w+gap)+(w-size.width*k)/2,
        y=H-margin-(Math.floor(j/columns)+1)*h-Math.floor(j/columns)*gap+(h-size.height*k)/2;
      if(src.node.Contents())sheet.drawPage(await output.embedPage(src),{x,y,width:size.width*k,height:size.height*k});
      sheet.drawRectangle({x,y,width:size.width*k,height:size.height*k,borderColor:rgb(.8,.82,.8),borderWidth:.4});
    }
  }
  output.setTitle(title);
  return output.save();
}
