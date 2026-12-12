// OPC relationship paths are package-relative, not network or filesystem URLs.
export function packageTarget(part:string,target:string):string{
  if(!target||target.length>1024||/[:\\?#%\u0000-\u001f\u007f]/.test(target))throw Error("Nicht unterstützte Paketbeziehung.");
  const parts=target.startsWith("/")?[]:part.split("/").slice(0,-1);
  for(const p of target.split("/")){
    if(!p||p===".")continue;
    if(p===".."){if(!parts.length)throw Error("Paketpfad verlässt das Archiv.");parts.pop();}
    else parts.push(p);
  }
  return parts.join("/");
}
export function pptxFrame(source:{w:number;h:number},target:{width:number;height:number},frame:{x:number;y:number;w:number;h:number;rotation?:number}){
  if(![source.w,source.h,target.width,target.height,frame.x,frame.y,frame.w,frame.h,frame.rotation??0].every(Number.isFinite)||
    source.w<10000||source.h<10000||source.w>100_000_000||source.h>100_000_000||target.width<=0||target.height<=0||
    frame.w<=0||frame.h<=0||[frame.x,frame.y,frame.w,frame.h].some(n=>Math.abs(n)>100_000_000))throw Error("Ungültige PowerPoint-Geometrie.");
  const scale=Math.min(target.width/source.w,target.height/source.h);
  return {x:(target.width-source.w*scale)/2+frame.x*scale,y:(target.height-source.h*scale)/2+frame.y*scale,
    w:Math.max(.01,frame.w*scale),h:Math.max(.01,frame.h*scale),rotation:((frame.rotation??0)/60000)%360,scale};
}
