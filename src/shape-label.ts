import type { Item } from "./model";
import { vertices, isLine } from "./connectors";
/** The label belongs to a straight part of the connector, not to the box
 * enclosing the connector. Elbows use their longest straight segment. */
export function lineLabelPlacement(it:Item){
  const pts=vertices(it);
  const segments=pts.slice(1).map((b,i)=>({a:pts[i],b,length:Math.hypot(b.x-pts[i].x,b.y-pts[i].y)}));
  const longest=segments.reduce((best,s)=>s.length>best.length?s:best,segments[0]);
  const {a,b,length}=pts.length===33
    ? {a:pts[0],b:pts[32],length:Math.hypot(pts[0].x-pts[32].x,pts[0].y-pts[32].y)}
    :longest;
  const mid=pts.length===33?pts[16]:{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  let worldAngle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+it.rotation;
  worldAngle=((worldAngle+90)%180+180)%180-90;
  // Very steep arrows still receive an upright, readily readable label.
  if(Math.abs(worldAngle)>60)worldAngle=0;
  return {...mid,length,angle:worldAngle-it.rotation};
}
export function labelBox(it: Item) {
  if (isLine(it)) {
    const p=lineLabelPlacement(it),size=it.size??26;
    const w=Math.max(4*size,Math.min(p.length*.86,20*size));
    const h=Math.max(4.8*size,it.labelHeight??0);
    return {x:p.x-w/2,y:p.y-h/2,w,h};
  }
  const [l, t, b] =
    it.shape === "ellipse"
      ? [0.15, 0.15, 0.15]
      : it.shape === "triangle"
        ? [0.27, 0.48, 0.08]
        : [0.06, 0.06, 0.06];
  return {
    x: it.w * l,
    y: it.h * t,
    w: it.w * (1 - l * 2),
    h: it.h * (1 - t - b),
  };
}

// Preserve paragraph breaks and wrap at words, including long labels with no spaces.
export function wrapCaption(
  text: string,
  width: number,
  measure: (value: string) => number,
) {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\n$/, "").split("\n")) {
    let line = "";
    for (const word of paragraph.trimEnd().split(/(\s+)/).filter(Boolean)) {
      if (line && measure(line + word) > width) {
        lines.push(line.trimEnd());
        line = "";
      }
      if (!line && !word.trim()) continue;
      if (measure(word) <= width) {
        line += word;
        continue;
      }
      for (const ch of word) {
        if (line && measure(line + ch) > width) {
          lines.push(line);
          line = "";
        }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
