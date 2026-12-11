import { item, slide, uid, type Doc, type Item } from "./model";
import { cleanMedia } from "./validation";
import { growText } from "./text-layout";
import { resolveLine, world, type End } from "./connectors";
import { bounds } from "./geometry";
import { mysteryColor, type MysteryImport, type MysteryImage } from "./mystery-format";
import type { ImportResult } from "./file-import";

export const escapeMaterialText=(text:string)=>text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\r\n?/g,"\n").replace(/\n/g,"<br>");

export async function mysteryResources(source:MysteryImport,doc:Doc):Promise<ImportResult>{
  await document.fonts.ready;
  const media:Record<string,string>={},cards: {id:number;back:Item;parts:Item[]}[]=[];
  const design=source.design,width=300,pad=14,inside=width-pad*2;
  const font=design.serif?"Source Serif 4":"DM Sans";
  const positions=new Map(source.positions.map(p=>[p.id,p]));
  let pixels=0;
  for(const card of source.cards){
    const group=uid(),pos=positions.get(card.id)!;
    const back=item("shape",{group,shape:design.radius?"round":"rect",x:0,y:0,w:width,h:100,fill:pos.color?mysteryColor(pos.color):design.cardColor,stroke:design.borderColor,strokeWidth:1.3});
    const parts=[back];let y=pad;
    function text(value:string,size=design.fontSize,weight=400){
      if(!value)return;
      const t=item("text",{group,x:pad,y,w:inside,h:size*1.35,html:escapeMaterialText(value),font,size,weight,align:"left",leading:1.22,color:design.textColor});
      growText(t);parts.push(t);y+=t.h+7;
    }
    async function picture(img:MysteryImage,scale=100){
      const src=cleanMedia(img.src),asset=uid(),image=new Image();
      image.src=src;await image.decode();
      if(!image.naturalWidth||!image.naturalHeight)return;
      pixels+=image.naturalWidth*image.naturalHeight;
      if(pixels>24_000_000)throw Error("MysteryBoard-Bilder überschreiten 24 Millionen Bildpunkte.");
      media[asset]=src;
      const w=inside*scale/100,h=w*image.naturalHeight/image.naturalWidth;
      const factor=Math.min(1,600/Math.max(1,h));
      parts.push(item("image",{group,asset,x:pad+(inside-w*factor)/2,y,w:w*factor,h:h*factor,fit:"contain"}));
      y+=h*factor+6;
      text([img.caption,img.alt&&img.alt!==img.caption?"Bildbeschreibung: "+img.alt:"",img.source?"Quelle: "+img.source:""].filter(Boolean).join("\n"),Math.max(12,design.fontSize-3));
    }
    text(card.label+" · "+card.title,design.fontSize+2,700);
    if(card.firstImageBefore&&card.images[0])await picture(card.images[0],card.imageScale);
    text(card.text);
    if(card.table){
      text(card.table.caption,design.fontSize,700);
      // Editable plain text is used for cells because a dense board may be
      // smaller than Folio's minimum native table dimensions.
      text([card.table.headers.join(" | "),...card.table.rows.map(row=>row.join(" | "))].join("\n"),Math.max(12,design.fontSize-1));
    }
    for(const [n,img] of card.images.entries())if(!(n===0&&card.firstImageBefore))await picture(img,n===0?card.imageScale:100);
    text(card.source?"Quelle: "+card.source:"",Math.max(12,design.fontSize-3));
    back.h=Math.max(80,y+pad-7);
    back.w=Math.max(width,...parts.slice(1).map(p=>p.x+p.w+pad));
    cards.push({id:card.id,back,parts});
  }
  let col=0,rowY=0,rowHeight=0;
  const columns=source.columns??Math.max(1,Math.ceil(Math.sqrt(cards.length*doc.width/doc.height)));
  const maxWidth=Math.max(...cards.map(c=>c.back.w));
  for(const card of cards){
    const p=positions.get(card.id)!;
    const x=source.ordered?col*(maxWidth+design.spacing):p.x;
    const y=source.ordered?rowY:p.y;
    for(const part of card.parts){part.x+=x;part.y+=y}
    if(source.ordered){
      rowHeight=Math.max(rowHeight,card.back.h);col++;
      if(col>=columns){col=0;rowY+=rowHeight+design.spacing;rowHeight=0}
    }
  }
  const parts=cards.flatMap(c=>c.parts),b=bounds(parts),margin=Math.min(doc.width,doc.height)*.035;
  const scale=Math.min(1.5,(doc.width-2*margin)/b.w,(doc.height-2*margin)/b.h);
  for(const p of parts){
    p.x=(p.x-b.x)*scale+(doc.width-b.w*scale)/2;
    p.y=(p.y-b.y)*scale+(doc.height-b.h*scale)/2;
    p.w*=scale;p.h*=scale;
    if(p.size!==undefined)p.size=Math.max(1,p.size*scale);
    if(p.strokeWidth!==undefined)p.strokeWidth*=scale;
  }
  const byCard=new Map(cards.map(c=>[c.id,c.back]));
  const lines=source.edges.map(e=>{
    const a=byCard.get(e.from)!,b=byCard.get(e.to)!;
    const dx=b.x+b.w/2-a.x-a.w/2,dy=b.y+b.h/2-a.y-a.h/2;
    const horizontal=Math.abs(dx)>=Math.abs(dy);
    const from={x:horizontal?(dx>=0?1:0):.5,y:horizontal?.5:(dy>=0?1:0)};
    const to={x:horizontal?(dx>=0?0:1):.5,y:horizontal?.5:(dy>=0?0:1)};
    const ends:[End,End]=[{x:.05,y:.5,target:a.id,anchor:from},{x:.95,y:.5,target:b.id,anchor:to}];
    const p=world(a,from),q=world(b,to);
    const line=item("shape",{shape:e.direction?"arrow":"line",x:Math.min(p.x,q.x)-10,y:Math.min(p.y,q.y)-10,w:Math.abs(p.x-q.x)+20,h:Math.abs(p.y-q.y)+20,stroke:design.edgeColor,strokeWidth:Math.max(.5,2*scale),color:design.textColor,size:Math.max(1,14*scale),font,connection:{route:"straight",head:e.direction===2?"both":e.direction===1?"end":"none",ends},...(e.label?{html:escapeMaterialText(e.label)}:{})});
    return resolveLine(line,new Map([[a.id,a],[b.id,b]]));
  });
  const notes=[source.subtitle,"MysteryBoard-Import: Karten sind aus gruppierten, einzeln bearbeitbaren Folio-Elementen aufgebaut. Texte, Bilder, Quellen und Verbindungen wurden übernommen; das Folio-Layout kann vom Original abweichen.","Tabellenwerte sind als editierbarer Text übernommen.",source.omitted?source.omitted+" unveröffentlichte Entwurfskarten wurden nicht übernommen.":"",source.categories.some(Boolean)?"Kategorien: "+source.categories.map((x,i)=>x?i+": "+x:"").filter(Boolean).join("; "):"",scale*design.fontSize<12?"Viele Karten auf einer Folie: zum Lesen einzelne Karten vergrößern.":""].filter(Boolean).join("\n");
  return {media,items:[],slides:[{...slide(source.title||"MysteryBoard"),bg:design.background,notes,items:[...lines,...parts]}]};
}
