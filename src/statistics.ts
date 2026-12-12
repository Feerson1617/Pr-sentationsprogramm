import {numberValue,formatNumber} from "./chart";
import type {TableData} from "./table";
export type MeasurementStats={n:number;missing:number;invalid:number;min:number|null;max:number|null;mean:number|null;change:number|null};
export function measurementStats(values:string[]):MeasurementStats{
  const numbers=values.flatMap(v=>numberValue(v)??[]),n=numbers.length;
  const missing=values.filter(v=>!v.trim()).length,invalid=values.length-n-missing;
  if(!n)return {n,missing,invalid,min:null,max:null,mean:null,change:null};
  const scale=Math.max(...numbers.map(Math.abs),Number.MIN_VALUE);
  const mean=scale*(numbers.reduce((sum,v)=>sum+v/scale,0)/n);
  const first=numbers[0],last=numbers[n-1];
  const change=n>=2&&first>0?100*(last/first-1):NaN;
  return {n,missing,invalid,min:Math.min(...numbers),max:Math.max(...numbers),mean:Number.isFinite(mean)?mean:null,change:Number.isFinite(change)?change:null};
}
export function tableStatistics(table:TableData,header:boolean){
  return table.cols.map((_,c)=>({
    c,name:header?(table.cells[0]?.[c]?.text.trim()||"Spalte "+(c+1)):"Spalte "+(c+1),
    ...measurementStats(table.cells.slice(header?1:0).map(row=>row[c]?.text??"")),
  }));
}
const fmt=(n:number|null)=>n===null?"—":formatNumber(n);
export function statisticsRows(table:TableData,header:boolean,cols:readonly number[]):string[][]{
  const rows=tableStatistics(table,header).filter(row=>cols.includes(row.c));
  return [["Messreihe","n","Minimum","Maximum","Mittelwert","Änderung (%)","Fehlend / ungültig"],
    ...rows.map(row=>[row.name,String(row.n),fmt(row.min),fmt(row.max),fmt(row.mean),fmt(row.change),row.missing+" / "+row.invalid])];
}
