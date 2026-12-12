import {numberValue,identify,numericCellText,identifierHeading} from "./chart";
import type {Doc,Item} from "./model";
import {makeTable} from "./table";
import type {TableData,TableCell} from "./table";
export type MeasurementStats={n:number;missing:number;invalid:number;min:number|null;max:number|null;mean:number|null;change:number|null;first:number|null;last:number|null};
export function measurementStats(values:string[]):MeasurementStats{
  const numbers=values.flatMap(v=>numberValue(v)??[]),n=numbers.length;
  const missing=values.filter(v=>!v.trim()).length,invalid=values.length-n-missing;
  if(!n)return {n,missing,invalid,min:null,max:null,mean:null,change:null,first:null,last:null};
  const min=Math.min(...numbers),max=Math.max(...numbers);
  // Neumaier summation keeps small residuals when large opposite readings
  // cancel. Scale by a power of two only when the sum risks overflow.
  const scale=Math.max(Math.abs(min),Math.abs(max))>=Number.MAX_VALUE/n?2**Math.ceil(Math.log2(n)):1;
  let sum=0,correction=0;
  for(const value of numbers){
    const term=value/scale,next=sum+term;
    correction+=Math.abs(sum)>=Math.abs(term)?(sum-next)+term:(term-next)+sum;
    sum=next;
  }
  const mean=Math.max(min,Math.min(max,(sum+correction)/n*scale));
  const first=numbers[0],last=numbers[n-1],delta=last-first;
  // Difference before division avoids cancellation in small relative changes.
  // If subtraction overflows, the ratio form can still yield a finite result.
  const change=n>=2&&first>0?100*(Number.isFinite(delta)?delta/first:last/first-1):NaN;
  return {n,missing,invalid,min,max,mean:Number.isFinite(mean)?mean:null,change:Number.isFinite(change)?change:null,first,last};
}
export function tableStatistics(table:TableData,header:boolean){
  return table.cols.map((_,c)=>({
    c,name:header?(table.cells[0]?.[c]?.text.trim()||"Spalte "+(c+1)):"Spalte "+(c+1),
    ...measurementStats(table.cells.slice(header?1:0).map(row=>row[c]?.text??"")),
  }));
}
/** X columns and identifiers are not selected by default; teacher choice remains free. */
export function preferredStatisticsColumns(doc:Doc,source:Item,header:boolean){
  const table=source.table;if(!table)return [];
  const x=new Set(doc.slides.flatMap(s=>s.items).flatMap(it=>it.chart?.source?.table===source.id?[it.chart.source.x]:[]));
  const numeric=tableStatistics(table,header).filter(s=>s.n>0);
  const preferred=numeric.filter(s=>!x.has(table.colIds?.[s.c]??"")&&(!header||!identifierHeading(s.name)));
  return (preferred.length?preferred:numeric).slice(0,10).map(s=>s.c);
}
/** Only generated numeric statistics columns receive this format. The same
 * raw text feeds charts, copies, keyboard editing and the portable file. */
export function statisticsColumn(r:number,c:number){return r>0&&c>=2&&c<=5;}
const standardStatisticsFormat=new Intl.NumberFormat("de-DE",{useGrouping:false,maximumSignificantDigits:6});
const scientificStatisticsFormat=new Intl.NumberFormat("de-DE",{useGrouping:false,maximumSignificantDigits:6,notation:"scientific"});
export function statisticsDisplay(text:string){
  const n=numberValue(text);
  if(n===null)return text;
  return (n!==0&&(Math.abs(n)<.0001||Math.abs(n)>=1e9)?scientificStatisticsFormat:standardStatisticsFormat).format(n);
}
export function displayedTableCell(cell:TableCell,derived=false){
  return cell.numberFormat==="statistics"||derived?statisticsDisplay(cell.text):cell.text;
}
const fmt=(n:number|null)=>n===null?"—":statisticsDisplay(numericCellText(n));
const stored=(n:number|null)=>n===null?"—":numericCellText(n);
const fmtChange=(n:number|null)=>n===null?"n. b.":numericCellText(n);
const headings=["Messreihe","n","Minimum","Maximum","Mittelwert","Start → Ende (%)","Leer / ungültig"];
export function changeExplanation(s:MeasurementStats):string{
  if(s.n<2)return "Nicht berechenbar: weniger als zwei gültige Werte.";
  if(s.first===null||s.first<=0)return "Nicht berechenbar: der erste gültige Wert ist nicht positiv.";
  if(s.change===null)return "Nicht berechenbar: Ergebnis außerhalb des Zahlenbereichs.";
  return "Erster gültiger Wert "+fmt(s.first)+" → letzter gültiger Wert "+fmt(s.last)+". Bezugswert: "+fmt(s.first)+".";
}
export function statisticsRows(table:TableData,header:boolean,cols:readonly number[]):string[][]{
  const rows=tableStatistics(table,header).filter(row=>cols.includes(row.c));
  return [headings,
    ...rows.map(row=>[row.name,String(row.n),stored(row.min),stored(row.max),stored(row.mean),fmtChange(row.change),row.missing+" / "+row.invalid])];
}

/** Optional, backwards-compatible link from a result table to its raw table.
 * Stable column/header IDs prevent a moved column or deleted heading from
 * silently changing the meaning of the analysis. Result cells are read-only
 * until the teacher explicitly detaches the link. */
export type StatisticsSource={table:string;columns:string[];header?:string};
export function validStatisticsSource(value:unknown):value is StatisticsSource{
  if(!value||typeof value!=="object")return false;
  const s=value as StatisticsSource;
  const id=(x:unknown):x is string=>typeof x==="string"&&x.length>0&&x.length<=512;
  return id(s.table)&&Array.isArray(s.columns)&&s.columns.length>=1&&s.columns.length<=10&&
    s.columns.every(id)&&new Set(s.columns).size===s.columns.length&&(s.header===undefined||id(s.header));
}
export function bindStatistics(source:Item,header:boolean,cols:readonly number[]):StatisticsSource{
  if(source.kind!=="table"||!source.table||source.statisticsSource)throw Error("Bitte eine Rohdatentabelle auswählen.");
  const t=source.table;
  if(!cols.length||cols.length>10||new Set(cols).size!==cols.length||cols.some(c=>!Number.isInteger(c)||c<0||c>=t.cols.length))throw Error("Ungültige Messreihen.");
  identify(t);
  return {table:source.id,columns:[...cols].sort((a,b)=>a-b).map(c=>t.colIds![c]),...(header?{header:t.rowIds![0]}:{})};
}
function unavailable(label:string){return [label,"—","—","—","—","—","—"];}
function linkedRows(binding:StatisticsSource,source?:Item):string[][]{
  const t=source?.table;
  const header=t?.rowIds?.indexOf(binding.header??"")??-1;
  if(!t||source?.statisticsSource||!t.colIds||!t.rowIds)
    return [headings,...binding.columns.map(()=>unavailable("Quelldaten fehlen"))];
  if(binding.header!==undefined&&header<0)
    return [headings,...binding.columns.map(()=>unavailable("Kopfzeile fehlt"))];
  return [headings,...binding.columns.map(id=>{
    const c=t.colIds!.indexOf(id);
    if(c<0)return unavailable("Messreihe entfernt");
    const stats=measurementStats(t.cells.filter((_,r)=>r!==header).map(row=>row[c]?.text??""));
    const name=header>=0?t.cells[header][c].text.trim():"";
    return [name||"Spalte "+(c+1),String(stats.n),stored(stats.min),stored(stats.max),stored(stats.mean),fmtChange(stats.change),stats.missing+" / "+stats.invalid];
  })];
}
function setStatisticsRows(it:Item,rows:string[][]){
  const old=it.table;
  const t=old&&old.rows.length===rows.length&&old.cols.length===headings.length?old:makeTable(rows.length,headings.length);
  for(let r=0;r<rows.length;r++)for(let c=0;c<headings.length;c++)
    t.cells[r][c]={...t.cells[r][c],text:rows[r][c],numberFormat:statisticsColumn(r,c)?"statistics":undefined,...(r===0?{bold:true}:{} )};
  it.table=t;
}
export function syncStatistics(doc:Doc){
  const all=doc.slides.flatMap(s=>s.items),byId=new Map(all.map(it=>[it.id,it]));
  for(const it of all)if(it.statisticsSource&&it.kind==="table")
    setStatisticsRows(it,linkedRows(it.statisticsSource,byId.get(it.statisticsSource.table)));
}
/** A partial transfer without the source must not preserve stale or
 * potentially covered derived values. Explicitly detach before copying if a
 * standalone snapshot is wanted. */
export function remapStatistics(it:Item,ids:Map<string,string>,keep=false){
  const binding=it.statisticsSource;
  if(!binding)return;
  const id=ids.get(binding.table);
  if(id)binding.table=id;
  else if(!keep){
    setStatisticsRows(it,linkedRows(binding));
    delete it.statisticsSource;
  }
}
