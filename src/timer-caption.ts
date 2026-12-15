export const timerNameLimit=60;
export const timerColors:Readonly<Record<string,string>>={
  "#ae532f":"Terrakotta",
  "#245bb0":"Blau",
  "#39734b":"Grün",
  "#ad3744":"Rot",
  "#6e4aa0":"Violett",
  "#30382f":"Anthrazit",
};
export function normalizeTimerName(value:string){
  return value.replace(/[\x00-\x1f\x7f\s]+/gu," ").trim().slice(0,timerNameLimit).replace(/[\uD800-\uDBFF]$/,"").trim();
}
export function validTimerName(value:unknown):value is string{
  return typeof value==="string"&&value.length<=timerNameLimit&&!/[\x00-\x1f\x7f]/.test(value);
}
/** Only the optional caption uses this layout; unnamed timers retain the old frame.
 * Two balanced lines, no truncation; shrink to the available timer geometry. */
export function timerCaption(name:string|undefined,w:number,h:number,size?:number){
  const value=normalizeTimerName(name??"");
  if(!value||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return null;
  const chars=Array.from(value);
  let lines=[value];
  if(chars.length>20){
    const spaces=chars.map((c,i)=>c===" "?i:-1).filter(i=>i>0&&i<chars.length-1);
    const mid=chars.length/2;
    const balanced=spaces.filter(i=>i>=chars.length*.3&&i<=chars.length*.7)
      .sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid))[0];
    const split=balanced??Math.ceil(mid);
    lines=[chars.slice(0,split).join("").trim(),chars.slice(split).join("").trim()].filter(Boolean);
  }
  const fraction=Math.max(lines.length===1?.18:.27,Math.min(.4,(size??0)*1.45*lines.length/h));
  const height=h*fraction;
  const longest=Math.max(...lines.map(s=>Array.from(s).length),1);
  // This is a conservative layout estimate, not a measured projection distance.
  const font=Math.max(.1,Math.min(size??h*.13,height/(1.45*lines.length),w*.91/(longest*.95)));
  return {value,lines,fraction,height,font};
}
