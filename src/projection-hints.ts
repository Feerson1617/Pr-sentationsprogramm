import type {Doc} from "./model";
import {stackItems} from "./layers";
import {isLine} from "./connectors";
import {timerCaption} from "./timer-caption";

/** Relative base-size guideline, not a distance measurement or accessibility certification. */
const referenceHeight=720,referenceSize=24;
function linear(n:number){return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}
export function contrastHintRatio(a:string,b:string):number|null{
  const luminance=(value:string)=>{
    const m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
    if(!m)return null;
    const hex=m[1].length===3?[...m[1]].map(c=>c+c).join(""):m[1];
    const c=[0,2,4].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));
    return .2126*c[0]+.7152*c[1]+.0722*c[2];
  };
  const x=luminance(a),y=luminance(b);
  return x===null||y===null?null:(Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
export function projectionHints(doc:Doc):string[]{
  const hints:string[]=[];
  if(!Number.isFinite(doc.height)||doc.height<=0)return hints;
  for(const [index,s] of doc.slides.entries()){
    let small=0,contrast=0;
    for(const it of stackItems(doc,s)){
      if(it.hidden||it.opacity===0)continue;
      if(it.kind==="timer"){
        const caption=timerCaption(it.timerName,it.w,it.h);
        if(caption&&caption.font/doc.height<referenceSize/referenceHeight)small++;
        continue;
      }
      const text=it.kind==="table"||((it.kind==="shape"||it.kind==="text")&&!!it.html);
      if(!text)continue;
      if(typeof it.size==="number"&&it.size>0&&it.size/doc.height<referenceSize/referenceHeight)small++;
      // Only a known opaque, filled shape can be checked without guessing the
      // background of a transparent label, image, table or mixed inline style.
      if(it.kind==="shape"&&!isLine(it)&&it.opacity===1&&it.html&&!/<(?:font|span)\b/i.test(it.html)){
        const ratio=contrastHintRatio(it.color,it.fill);
        if(ratio!==null&&ratio<4.5)contrast++;
      }
    }
    const label="Folie "+(index+1);
    if(small)hints.push(label+" · "+small+" Text-/Tabellenelement"+(small===1?"":"e")+" mit kleiner Grundschrift (Richtwert 24 je 720 Folieneinheiten).");
    if(contrast)hints.push(label+" · "+contrast+" Formbeschriftung"+(contrast===1?"":"en")+" mit geringem Grundkontrast. Im Projektorbild prüfen.");
  }
  return hints;
}
