export type PixelRect={x:number;y:number;w:number;h:number};
/** Conservative, local whitespace partition. Every source pixel belongs to
 * exactly one rectangle; nothing is erased, recognized or hallucinated.
 * Low-contrast/noisy or inseparable pages remain a single element.
 */
export function splitWhiteRegions(rgba:Uint8Array|Uint8ClampedArray,width:number,height:number,maxBlocks=24):PixelRect[]{
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||
     width*height>2_000_000||rgba.length!==width*height*4)throw Error("Ungültiges Analysebild.");
  const stride=width+1,sum=new Uint32Array(stride*(height+1));
  for(let y=0;y<height;y++){
    let row=0;
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4,alpha=rgba[i+3]/255;
      const darkness=(255-Math.min(rgba[i],rgba[i+1],rgba[i+2]))*alpha;
      row+=darkness>10?1:0;
      sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row;
    }
  }
  function ink(x:number,y:number,w:number,h:number){
    return sum[(y+h)*stride+x+w]-sum[y*stride+x+w]-sum[(y+h)*stride+x]+sum[y*stride+x];
  }
  type Cut={axis:"x"|"y";at:number;score:number};
  function cut(r:PixelRect):Cut|undefined{
    let best:Cut|undefined;
    for(const axis of ["x","y"] as const){
      const size=axis==="x"?r.w:r.h,side=Math.max(26,Math.round(size*.075));
      const minGap=Math.max(7,Math.round(Math.min(width,height)*.012));
      if(size<2*side+minGap)continue;
      let start=-1;
      const blank=(n:number)=>axis==="x"?ink(r.x+n,r.y,1,r.h)===0:ink(r.x,r.y+n,r.w,1)===0;
      function consider(end:number){
        if(start<0||end-start<minGap)return;
        const at=Math.floor((start+end)/2);
        if(at<side||size-at<side)return;
        const a=axis==="x"?ink(r.x,r.y,at,r.h):ink(r.x,r.y,r.w,at);
        const b=axis==="x"?ink(r.x+at,r.y,r.w-at,r.h):ink(r.x,r.y+at,r.w,r.h-at);
        if(!a||!b)return;
        const score=(end-start)/size*(.6+.4*Math.min(at,size-at)/(size*.5));
        if(!best||score>best.score)best={axis,at,score};
      }
      for(let n=0;n<size;n++){
        if(blank(n)){if(start<0)start=n}
        else {consider(n);start=-1}
      }
      consider(size);
    }
    return best;
  }
  const regions:PixelRect[]=[{x:0,y:0,w:width,h:height}];
  const cap=Math.max(1,Math.min(24,Math.floor(maxBlocks)));
  while(regions.length<cap){
    let chosen:{index:number;cut:Cut}|undefined;
    for(const [index,r] of regions.entries()){
      const c=cut(r);if(c&&(!chosen||c.score>chosen.cut.score))chosen={index,cut:c};
    }
    if(!chosen)break;
    const r=regions[chosen.index],{axis,at}=chosen.cut;
    const a=axis==="x"?{...r,w:at}:{...r,h:at};
    const b=axis==="x"?{...r,x:r.x+at,w:r.w-at}:{...r,y:r.y+at,h:r.h-at};
    regions.splice(chosen.index,1,a,b);
  }
  return regions.sort((a,b)=>a.y-b.y||a.x-b.x);
}
export type TextRun={text:string;x:number;y:number;w:number;h:number;end?:boolean};
export type TextBlock={text:string;x:number;y:number;w:number;h:number;fontSize:number};
/** Geometry-based grouping of actual PDF text-layer runs. It is not OCR.
 * Keep distant columns separate; only merge neighboring lines with aligned
 * starts. All nonempty input runs are retained in a block.
 */
export function pdfTextBlocks(runs:TextRun[]):TextBlock[]{
  const input=runs.filter(r=>r.text.trim()&&[r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.w>=0&&r.h>0)
    .sort((a,b)=>a.y-b.y||a.x-b.x);
  const lines:TextBlock[]=[];
  let line:TextBlock|undefined,lastEnd=false;
  for(const r of input){
    if(line&&!lastEnd&&Math.abs(line.y-r.y)<=Math.max(1,Math.min(line.fontSize,r.h)*.4)&&
       r.x>=line.x-1&&r.x-(line.x+line.w)<=Math.max(6,Math.max(line.fontSize,r.h)*1.4)){
      const gap=r.x-(line.x+line.w),space=gap>Math.min(line.fontSize,r.h)*.12&&!/\s$/.test(line.text)&&!/^\s/.test(r.text)?" ":"";
      line.text+=space+r.text;
      line.w=Math.max(line.w,r.x+r.w-line.x);line.h=Math.max(line.h,r.h);line.fontSize=Math.max(line.fontSize,r.h);
    }else{
      line={text:r.text,x:r.x,y:r.y,w:Math.max(r.w,r.h),h:r.h,fontSize:r.h};lines.push(line);
    }
    lastEnd=!!r.end;
  }
  const blocks:TextBlock[]=[];
  for(const l of lines){
    const same=[...blocks].reverse().find(b=>Math.abs(b.x-l.x)<=Math.max(3,Math.min(b.fontSize,l.fontSize)*.9)&&
      Math.abs(b.fontSize-l.fontSize)<=Math.max(b.fontSize,l.fontSize)*.3&&
      l.y>b.y&&l.y-(b.y+b.h)>=-l.fontSize*.35&&l.y-(b.y+b.h)<=l.fontSize*.85&&b.text.split("\n").length<12);
    if(same){same.text+="\n"+l.text;same.h=Math.max(same.h,l.y+l.h-same.y);same.w=Math.max(same.w,l.x+l.w-same.x)}
    else blocks.push({...l});
  }
  return blocks;
}
