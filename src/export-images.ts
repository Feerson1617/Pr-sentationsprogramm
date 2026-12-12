import type {Doc,Item} from "./model";
import {documentIds,reserveId} from "./model";
import {imageView,type CropRect} from "./image-crop";

export function needsSealedImage(it:Item){
  return it.kind==="image"&&(!!it.cropRect||it.fit==="cover"||(it.cropZoom??1)>1);
}

/** Draw only the intersection of the displayed view and source. Source pixels
 * outside that rectangle are not carried as an independently retrievable asset.
 * This is not content-based redaction: anything visible remains visible. */
export function exportCropPlan(it:Item,iw:number,ih:number){
  const view:CropRect=imageView(it,iw,ih);
  if(![iw,ih,it.w,it.h,view.x,view.y,view.w,view.h].every(Number.isFinite)||
     iw<=0||ih<=0||it.w<=0||it.h<=0||view.w<=0||view.h<=0)throw Error("Ungültiger Bildausschnitt.");
  const long=Math.max(it.w,it.h);
  const target=Math.min(4000,Math.max(1,2*long,iw*Math.min(1,view.w),ih*Math.min(1,view.h)));
  const w=Math.max(1,Math.round(target*it.w/long)),h=Math.max(1,Math.round(target*it.h/long));
  const l=Math.max(0,view.x),t=Math.max(0,view.y),r=Math.min(1,view.x+view.w),b=Math.min(1,view.y+view.h);
  const draw=r>l&&b>t?[l*iw,t*ih,(r-l)*iw,(b-t)*ih,(l-view.x)/view.w*w,(t-view.y)/view.h*h,(r-l)/view.w*w,(b-t)/view.h*h] as const:null;
  if(draw&&!draw.every(Number.isFinite))throw Error("Ungültiger Bildausschnitt.");
  return {w,h,draw};
}

/** Use only complete source pixels inside the visible intersection. A separate
 * bitmap prevents the resampling filter from reading adjacent, cropped pixels. */
export function isolatedCrop(draw:NonNullable<ReturnType<typeof exportCropPlan>["draw"]>){
  const [sx,sy,sw,sh,dx,dy,dw,dh]=draw;
  const x=Math.ceil(sx),y=Math.ceil(sy),r=Math.floor(sx+sw),b=Math.floor(sy+sh);
  if(r<=x||b<=y)throw Error("Bildausschnitt zu klein für einen sicheren Schülerexport.");
  return {
    source:[x,y,r-x,b-y] as const,
    destination:[dx+(x-sx)*dw/sw,dy+(y-sy)*dh/sh,(r-x)*dw/sw,(b-y)*dh/sh] as const,
  };
}

/** Shared pixel-level view for learner export, material comparison and OCR.
 * It never falls back to the full source if a requested crop fails. */
export async function visibleImageData(source:Item,src:string):Promise<string>{
  if(source.kind!=="image"||!src)throw Error("Bildquelle fehlt.");
  if(!needsSealedImage(source))return src;
  const image=new Image();image.src=src;await image.decode();
  if(image.naturalWidth*image.naturalHeight>80_000_000)throw Error("Bildausschnitt ist zu groß.");
  const plan=exportCropPlan(source,image.naturalWidth,image.naturalHeight);
  const canvas=document.createElement("canvas");canvas.width=plan.w;canvas.height=plan.h;
  try{
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("Bildausschnitt konnte nicht gesichert werden.");
    if(plan.draw){
      const crop=isolatedCrop(plan.draw);
      const bitmap=await createImageBitmap(image,...crop.source);
      try{ctx.drawImage(bitmap,...crop.destination);}
      finally{bitmap.close();}
    }
    const data=canvas.toDataURL("image/png");
    if(!data.startsWith("data:image/png;base64,"))throw Error("Bildausschnitt konnte nicht erstellt werden.");
    return data;
  }finally{canvas.width=0;canvas.height=0;}
}

/** Only for a portable learner export, not the editable original. */
export async function sealExportImages(doc:Doc):Promise<Doc>{
  const used=documentIds(doc),media={...doc.media},slides:Doc["slides"]=[];
  for(const s of doc.slides){
    const items:Item[]=[];
    for(const source of s.items){
      if(!needsSealedImage(source)){items.push(source);continue;}
      const src=source.asset&&doc.media[source.asset];
      if(!src)throw Error("Bildausschnitt: Bildquelle fehlt.");
      const data=await visibleImageData(source,src);
      const asset=reserveId(used);
      media[asset]=data;
      const copy={...source,asset,fit:"fill" as const};
      delete copy.cropRect;delete copy.cropZoom;delete copy.cropX;delete copy.cropY;delete copy.pdfAsset;delete copy.pdfPage;
      items.push(copy);
    }
    slides.push({...s,items});
  }
  const retained=new Set(slides.flatMap(s=>[s.bgAsset,...s.items.flatMap(it=>[it.asset,it.pdfAsset])]).filter((id):id is string=>!!id));
  return {...doc,slides,media:Object.fromEntries(Object.entries(media).filter(([id])=>retained.has(id)))};
}
