export type Fit={x1:number;x2:number;y1:number;y2:number;n:number;r2:number|null};
/** Center and scale first, avoiding overflow with large finite scientific values. */
export function linearFit(input:readonly {x:number;y:number}[]):Fit|null{
  const points=input.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(points.length<2)return null;
  const x1=Math.min(...points.map(p=>p.x)),x2=Math.max(...points.map(p=>p.x));
  if(x1===x2)return null;
  const sx=Math.max(...points.map(p=>Math.abs(p.x)),Number.MIN_VALUE),
    sy=Math.max(...points.map(p=>Math.abs(p.y)),Number.MIN_VALUE);
  const ns=points.map(p=>({x:p.x/sx,y:p.y/sy})),n=ns.length;
  const mx=ns.reduce((s,p)=>s+p.x,0)/n,my=ns.reduce((s,p)=>s+p.y,0)/n;
  let xx=0,yy=0,xy=0;
  for(const p of ns){const a=p.x-mx,b=p.y-my;xx+=a*a;yy+=b*b;xy+=a*b;}
  if(!(xx>0))return null;
  const slope=xy/xx;
  const y1=(my+slope*(x1/sx-mx))*sy,y2=(my+slope*(x2/sx-mx))*sy;
  if(![y1,y2].every(Number.isFinite))return null;
  const r=yy>0?xy/Math.sqrt(xx)/Math.sqrt(yy):NaN;
  return {x1,x2,y1,y2,n,r2:Number.isFinite(r)?Math.max(0,Math.min(1,r*r)):null};
}
