import type {Doc,Item} from "./model";
import {numberValue,numericX,unitOf,syncCharts,validChart,type Chart} from "./chart";
import {alterTracks} from "./table-edit";

/** Small, curated set of units used in school biology. Factors are relative
 * within a dimension, not interchangeable between different dimensions. */
const groups:Record<string,Record<string,number>>={
  mass:{"µg":1e-6,mg:.001,g:1,kg:1000},
  length:{nm:1e-9,"µm":1e-6,mm:.001,cm:.01,m:1,km:1000},
  area:{"µm²":1e-12,"mm²":1e-6,"cm²":1e-4,"m²":1},
  volume:{"µL":1e-6,mL:.001,L:1},
  time:{ms:.001,s:1,min:60,h:3600,d:86400},
  temperature:{"°C":1},percent:{"%":1},
  concentration:{"µg/L":1e-6,"mg/L":.001,"g/L":1},
  molarity:{"µmol/L":1e-6,"mmol/L":.001,"mol/L":1},
  speed:{"mm/s":.001,"cm/s":.01,"m/s":1},
  frequency:{"1/min":1/60,Hz:1},
  light:{lx:1},force:{N:1},
  fraction:{ppm:1},
  count:{"":1},
};
const units=new Map(Object.entries(groups).flatMap(([dimension,list])=>Object.entries(list).map(([unit,factor])=>[unit,{dimension,factor}] as const)));
export const biologyUnits=["",...Array.from(units.keys()).filter(Boolean)];
const canonical=(u:string)=>u.trim().replace(/μ/g,"µ").replace(/µl$/,"µL").replace(/ml$/,"mL").replace(/^l$/,"L");
function knownUnit(label:string|undefined){
  if(!label)return "";
  const s=canonical(label);
  if(units.has(s)&&s)return s;
  const tail=label.trim().match(/(?:\(([^()]+)\)|\[([^\[\]]+)\])$/u);
  const explicit=canonical(tail?.[1]??tail?.[2]??"");
  if(explicit&&units.has(explicit))return explicit;
  return canonical(unitOf(label));
}
export function usesNumericX(c:Chart){
  return c.type==="scatter"||(c.type==="line"&&(numericX(c)||
    (c.xScale!=="category"&&c.data.slice(1).every(row=>row.every(v=>!v.trim())))));
}
export type UnitOptions={target:string;choices:string[];canSet:boolean};
/** Derived output is not raw measurement input; it is recomputed by syncStatistics. */
export function measurementSourceProblem(doc:Doc,it:Item):string{
  if(!it.chart||it.locked||!validChart(it.chart))return "Das Diagramm kann nicht bearbeitet werden.";
  if(it.chart.sourceMissing)return "Quelldaten fehlen. Bitte Datenzuordnung prüfen oder ein neues Diagramm erstellen.";
  const b=it.chart.source;
  if(!b)return "";
  const source=doc.slides.flatMap(s=>s.items).find(i=>i.id===b.table);
  if(!source?.table||source.locked)return "Die Quelltabelle ist fixiert oder fehlt.";
  if(source.statisticsSource)return "Dieses Diagramm beruht auf einer Auswertung. Bitte Messwerte in der Rohdatentabelle ändern.";
  return "";
}
export function measurementUnits(doc:Doc,it:Item,col:number):UnitOptions{
  const c=it.chart;
  if(!c||col<0||col>=c.data[0].length)throw Error("Messreihe nicht verfügbar.");
  const header=c.data[0][col],axis=col===0?c.xLabel:c.data[0].length===2?c.yLabel:undefined;
  const headerUnit=knownUnit(header),axisUnit=knownUnit(axis);
  if(headerUnit&&axisUnit&&headerUnit!==axisUnit)
    throw Error("Einheiten in Achse und Messreihe widersprechen sich. Bitte zuerst die Diagrammdaten prüfen.");
  const target=headerUnit||axisUnit;
  let occupied=c.data.slice(1).some(row=>row[col].trim()!=="");
  if(c.source){
    const b=c.source,t=doc.slides.flatMap(s=>s.items).find(i=>i.id===b.table)?.table;
    if(!t?.rowIds||!t.colIds)throw Error("Die verknüpfte Tabelle fehlt.");
    const index=t.colIds.indexOf(col===0?b.x:b.series[col-1]);
    if(index<0)throw Error("Die verknüpfte Spalte fehlt.");
    occupied||=t.cells.some((row,r)=>t.rowIds![r]!==b.header&&!!row[index].text.trim());
  }
  if(target){
    const dim=units.get(target)?.dimension;
    return {target,choices:dim?biologyUnits.filter(u=>units.get(u)?.dimension===dim):[target],canSet:false};
  }
  return {target:"",choices:occupied?[""]:biologyUnits,canSet:!occupied};
}
export function convertMeasurement(value:string,from:string,to:string){
  const n=numberValue(value);
  if(n===null)throw Error("Bitte eine gültige Zahl einstellen.");
  if(from===to)return value.trim().replace("−","-").replace(".",",");
  const a=units.get(from),b=units.get(to);
  if(!a||!b||a.dimension!==b.dimension)throw Error("Die Einheit passt nicht zu dieser Messreihe.");
  const out=n*a.factor/b.factor;
  if(!Number.isFinite(out)||(out===0&&n!==0))throw Error("Messwert liegt außerhalb des darstellbaren Bereichs.");
  // Avoid binary arithmetic tails while retaining the significant digits of
  // the entered value. Units remain in headers, never in numeric data cells.
  return Number(out.toPrecision(14)).toString().replace(".",",");
}
export type Reading={value:string;unit:string};
export type Measurement={x:Reading;y:Reading;series:number;category?:string;targetRow?:string};
function reading(doc:Doc,it:Item,col:number,v:Reading){
  const opts=measurementUnits(doc,it,col);
  if(!opts.choices.includes(v.unit))throw Error("Die gewählte Einheit passt nicht zur vorhandenen Messreihe.");
  const target=opts.canSet?v.unit:opts.target;
  const value=convertMeasurement(v.value,v.unit,target);
  return {value,target,newUnit:opts.canSet&&target?target:""};
}
function unitLabel(label:string|undefined,fallback:string,unit:string){
  return (label?.trim()||fallback)+(unit?" ("+unit+")":"");
}

function sameX(a:string,b:string,numeric:boolean){
  if(!a.trim()||!b.trim())return false;
  return numeric?numberValue(a)!==null&&numberValue(a)===numberValue(b):a.trim()===b.trim();
}
type Target={key:string;label:string};
/** An explicit target is always an empty cell at the same X/category.
 * Repeated measurements remain separate by default; row ids survive table edits. */
export function measurementTargets(doc:Doc,it:Item,input:Measurement):Target[]{
  const c=it.chart;
  if(!c||measurementSourceProblem(doc,it)||!Number.isInteger(input.series)||input.series<1||input.series>=c.data[0].length)return [];
  const numeric=usesNumericX(c);
  const x=numeric?reading(doc,it,0,input.x).value:(input.category??"").trim();
  if(!x)return [];
  const b=c.source;
  if(b){
    const src=doc.slides.flatMap(s=>s.items).find(i=>i.id===b.table),t=src?.table;
    if(!src||src.locked||!t?.rowIds||!t.colIds)return [];
    const xc=t.colIds.indexOf(b.x),yc=t.colIds.indexOf(b.series[input.series-1]);
    if(xc<0||yc<0)return [];
    return t.cells.flatMap((r,i)=>{
      const key=t.rowIds![i];
      return key!==b.header&&(!b.rows||b.rows.includes(key))&&sameX(r[xc].text,x,numeric)&&!r[yc].text.trim()
        ?[{key,label:"Tabellenzeile "+(i+1)+" · "+r[xc].text}]:[];
    });
  }
  return c.data.flatMap((r,i)=>i>0&&sameX(r[0],x,numeric)&&!r[input.series].trim()
    ?[{key:String(i),label:"Messzeile "+i+" · "+r[0]}]:[]);
}

/** One atomic edit of a draft Doc. A linked chart adds to its source table,
 * including its explicit row selection, instead of detaching or overwriting it. */
export function appendMeasurement(doc:Doc,id:string,input:Measurement){
  const items=doc.slides.flatMap(s=>s.items),obj=items.find(i=>i.id===id),c=obj?.chart;
  if(!obj||!c)throw Error("Das Diagramm kann nicht bearbeitet werden.");
  const problem=measurementSourceProblem(doc,obj);if(problem)throw Error(problem);
  const series=input.series;
  if(!Number.isInteger(series)||series<1||series>=c.data[0].length)throw Error("Messreihe fehlt.");
  const numeric=usesNumericX(c);
  const x=numeric?reading(doc,obj,0,input.x):{value:(input.category??"").trim(),target:"",newUnit:""};
  if(!x.value||x.value.length>200)throw Error("Bitte eine gültige Kategorie angeben.");
  const y=reading(doc,obj,series,input.y);
  if(input.targetRow!==undefined&&!measurementTargets(doc,obj,input).some(t=>t.key===input.targetRow))
    throw Error("Diese Messzeile ist nicht mehr frei oder passt nicht zum X-Wert.");
  const row=Array(c.data[0].length).fill("") as string[];
  row[0]=x.value;row[series]=y.value;
  const labels=[...c.data[0]];
  if(x.newUnit)labels[0]=unitLabel(labels[0],"X",x.newUnit);
  if(y.newUnit)labels[series]=unitLabel(labels[series],"Messwert",y.newUnit);
  if(c.source){
    const b=c.source,source=items.find(i=>i.id===b.table),t=source?.table;
    if(!source||source.locked||!t?.rowIds||!t.colIds)throw Error("Die Quelltabelle ist fixiert oder fehlt.");
    const columns=[b.x,...b.series].map(k=>t.colIds!.indexOf(k));
    if(columns.some(k=>k<0))throw Error("Die verknüpfte Spalte fehlt.");
    const empty=t.cells.findIndex((r,i)=>t.rowIds![i]!==b.header&&r.every(cell=>!cell.text.trim())&&(!b.rows||b.rows.includes(t.rowIds![i])));
    let next=t,r=input.targetRow!==undefined?t.rowIds.indexOf(input.targetRow):empty;
    if(r<0){
      next=alterTracks(t,"rows","insert",[],t.rows.length);
      if(next===t)throw Error("Die Quelltabelle enthält bereits 64 Zeilen.");
      r=next.rows.length-1;
    }
    source.table=next;
    const rid=next.rowIds![r];
    if(b.rows&&!b.rows.includes(rid))b.rows.push(rid);
    if(input.targetRow!==undefined){
      next.cells[r][columns[series]].text=y.value;
      columns.forEach((col,i)=>{row[i]=next.cells[r][col].text;});
    }else columns.forEach((col,i)=>{next.cells[r][col].text=row[i];});
    const header=next.rowIds!.indexOf(b.header??"");
    if(header>=0)columns.forEach((col,i)=>{next.cells[header][col].text=labels[i];});
    else c.data[0]=labels;
  }else{
    const empty=c.data.findIndex((r,i)=>i>0&&r.every(v=>!v.trim()));
    if(input.targetRow!==undefined){
      const target=c.data[Number(input.targetRow)];
      target[series]=y.value;
      target.forEach((v,i)=>{row[i]=v;});
    }else if(empty>0)c.data[empty]=row;
    else{
      if(c.data.length>=65)throw Error("Das Diagramm enthält bereits 64 Messzeilen.");
      c.data.push(row);
    }
    c.data[0]=labels;
  }
  if(numeric&&c.type==="line"){c.numeric=true;c.xScale="numeric";}
  if(x.newUnit&&c.xLabel)c.xLabel=unitLabel(c.xLabel,"X",x.newUnit);
  if(y.newUnit&&c.yLabel&&c.data[0].length===2)c.yLabel=unitLabel(c.yLabel,"Messwert",y.newUnit);
  syncCharts(doc);
  if(!validChart(c))throw Error("Die neue Messzeile überschreitet die Diagrammgrenzen.");
  return row;
}
