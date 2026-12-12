import { copyItems, documentIds, reserveId, type Doc, type Item, type Slide } from "./model";
import { bounds, scaled, fitRatio, fitsMinimum, type Box } from "./geometry";
import {needsSealedImage,visibleImageData} from "./export-images";

export type MaterialPage = { doc: Doc; slide: Slide };
export type Fraction = { x:number; y:number; w:number; h:number };

export function resultCells(width:number,height:number,count:number):Box[]{
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||!Number.isInteger(count)||count<1||count>4)
    throw Error("Bitte ein bis vier Ergebnisse auswählen.");
  const columns=count<=3?count:2,rows=Math.ceil(count/columns);
  const gap=Math.min(width,height)*.035;
  const w=(width-gap*(columns+1))/columns,h=(height-gap*(rows+1))/rows;
  return Array.from({length:count},(_,i)=>({x:gap+(i%columns)*(w+gap),y:gap+Math.floor(i/columns)*(h+gap),w,h}));
}

export function selectionFraction(a:{x:number;y:number},b:{x:number;y:number}):Fraction{
  const c=(v:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
  const x1=c(a.x),x2=c(b.x),y1=c(a.y),y2=c(b.y);
  return {x:Math.min(x1,x2),y:Math.min(y1,y2),w:Math.abs(x1-x2),h:Math.abs(y1-y2)};
}

export function cropPixels(r:Fraction,width:number,height:number):Box{
  if(![r.x,r.y,r.w,r.h,width,height].every(Number.isFinite)||width<1||height<1||
      r.x<0||r.y<0||r.w<=0||r.h<=0||r.x+r.w>1.000001||r.y+r.h>1.000001)
    throw Error("Bitte einen gültigen Bildausschnitt markieren.");
  const x=Math.floor(r.x*width),y=Math.floor(r.y*height),
    right=Math.min(width,Math.ceil((r.x+r.w)*width)),bottom=Math.min(height,Math.ceil((r.y+r.h)*height));
  if(right-x<2||bottom-y<2)throw Error("Der gewählte Ausschnitt ist zu klein.");
  return {x,y,w:right-x,h:bottom-y};
}

/** Copy only the deliberately selected visible page(s). Never embed a complete
 * original PDF containing additional student pages into a saved lesson. */
export function adoptMaterial(pages:MaterialPage[],target:Doc):{items:Item[];media:Record<string,string>}{
  const cells=resultCells(target.width,target.height,pages.length),used=documentIds(target);
  const media:Record<string,string>={},items:Item[]=[];
  for(const [index,page] of pages.entries()){
    const source=page.slide.items.filter(it=>!it.hidden&&!["app","audio","video","camera"].includes(it.kind));
    if(!source.length)throw Error("Auf dieser Seite gibt es kein übernehmbares Material.");
    const cell=cells[index],box=bounds(source);
    if(!(box.w>0&&box.h>0))throw Error("Ungültige Materialgröße.");
    const ratio=fitRatio(source,Math.min(cell.w/box.w,cell.h/box.h,2));
    const copies=copyItems(source,0,used,false);
    const group=copies.length>1&&copies.every(it=>!it.group)?reserveId(used):undefined;
    const assetMap=new Map<string,string>();
    for(const it of copies){
      Object.assign(it,scaled(it,box,ratio));
      it.x+=cell.x+(cell.w-box.w*ratio)/2-box.x;
      it.y+=cell.y+(cell.h-box.h*ratio)/2-box.y;
      if(!fitsMinimum(it))throw Error("Das Material benötigt mehr Platz. Bitte einzeln übernehmen.");
      delete it.global;delete it.temporary;delete it.cover;delete it.reveal;delete it.pdfAsset;delete it.pdfPage;delete it.link;
      it.locked=false;
      if(group)it.group=group;
      if(it.asset){
        const src=page.doc.media[it.asset];
        if(!src)throw Error("Bildressource fehlt.");
        let id=assetMap.get(it.asset);
        if(!id){id=reserveId(used);assetMap.set(it.asset,id);media[id]=src;}
        it.asset=id;
      }
    }
    items.push(...copies);
  }
  return {items,media};
}

export function rasterPageItem(page:MaterialPage):Item|undefined{
  const items=page.slide.items.filter(it=>!it.hidden);
  return items.length===1&&items[0].kind==="image"&&items[0].asset&&page.doc.media[items[0].asset]
    ? items[0]:undefined;
}
/** Legacy synchronous helper is intentionally safe only for whole images. */
export function rasterPage(page:MaterialPage):string|undefined{
  const image=rasterPageItem(page);
  return image&&!needsSealedImage(image)?page.doc.media[image.asset!]:undefined;
}
export async function visibleRasterPage(page:MaterialPage):Promise<string>{
  const image=rasterPageItem(page);
  if(!image)throw Error("Keine einzelne Bildseite verfügbar.");
  return visibleImageData(image,page.doc.media[image.asset!]);
}
