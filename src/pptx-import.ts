import {openBoundedZip} from "./bounded-zip";
import {packageTarget,pptxFrame} from "./pptx-layout";
import {item,slide,uid,type Doc,type Item,type Slide,type Shape} from "./model";
import {cleanMedia,dataUrl} from "./storage";
import {escapeMaterialText} from "./mystery-import";
import {growText} from "./text-layout";
import {makeTable} from "./table";
import type {ImportResult} from "./file-import";
import type {Ask} from "./ui";

// Deliberately limited PresentationML subset. No macros, scripts, external
// relationships, Office execution or fetching linked resources.
const P=["http://schemas.openxmlformats.org/presentationml/2006/main","http://purl.oclc.org/ooxml/presentationml/main"];
const A=["http://schemas.openxmlformats.org/drawingml/2006/main","http://purl.oclc.org/ooxml/drawingml/main"];
const R=["http://schemas.openxmlformats.org/officeDocument/2006/relationships","http://purl.oclc.org/ooxml/officeDocument/relationships"];
const tag=(e:Element|undefined,name:string,ns:string[])=>!!e&&e.localName===name&&ns.includes(e.namespaceURI??"");
const children=(e:Element|undefined,name:string,ns:string[])=>[...(e?.children??[])].filter(x=>tag(x,name,ns));
const child=(e:Element|undefined,name:string,ns:string[])=>children(e,name,ns)[0];
const attr=(e:Element|undefined,name:string)=>e?.getAttribute(name)??"";
const relId=(e:Element|undefined,name="id")=>R.map(ns=>e?.getAttributeNS(ns,name)).find(Boolean)??"";
function number(e:Element|undefined,name:string,fallback=NaN){const v=attr(e,name);return v&&/^-?\d+$/.test(v)?Number(v):fallback}
function xml(bytes:Uint8Array){
  if(bytes.length>5_000_000)throw Error("PowerPoint-XML ist zu groß.");
  const value=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  if(/<!DOCTYPE|<!ENTITY/i.test(value))throw Error("Aktive XML-Inhalte werden nicht übernommen.");
  const parsed=new DOMParser().parseFromString(value,"application/xml");
  if(parsed.getElementsByTagNameNS("*","parsererror").length)throw Error("Beschädigtes PowerPoint-XML.");
  return parsed.documentElement;
}
type Zip=ReturnType<typeof openBoundedZip>;
async function relationships(zip:Zip,part:string){
  const seg=part.split("/"),name=seg.pop(),path=[...seg,"_rels",name+".rels"].join("/");
  const map=new Map<string,{type:string;path:string}>();
  if(!zip.names.includes(path))return map;
  const root=xml(await zip.read(path));
  if(root.localName!=="Relationships")throw Error("Ungültige Paketbeziehungen.");
  for(const el of root.children){
    if(el.localName!=="Relationship"||attr(el,"TargetMode")==="External")continue;
    const id=attr(el,"Id"),type=attr(el,"Type");
    if(!id||map.has(id))throw Error("Widersprüchliche Paketbeziehung.");
    // Unused unsupported links are never resolved or followed.
    if(!/\/(?:slide|image)$/.test(type))continue;
    const target=packageTarget(part,attr(el,"Target"));
    map.set(id,{type,path:target});
  }
  return map;
}
function rgb(e:Element|undefined){const c=attr(child(child(e,"solidFill",A),"srgbClr",A),"val");return /^[\da-f]{6}$/i.test(c)?"#"+c.toLowerCase():undefined}
function textOf(body:Element|undefined){
  const paragraphs=children(body,"p",A),runs=paragraphs.flatMap(p=>children(p,"r",A));
  let chars=0;
  const lines=paragraphs.map(p=>{
    const pp=child(p,"pPr",A);
    const bullet=child(pp,"buChar",A)?"• ":"";
    return bullet+[...p.children].map(r=>{
      if(tag(r,"br",A))return "<br>";
      if(!tag(r,"r",A)&&!tag(r,"fld",A))return "";
      const value=child(r,"t",A)?.textContent??"";
      chars+=value.length;
      let html=escapeMaterialText(value),props=child(r,"rPr",A);
      if(["1","true"].includes(attr(props,"b")))html="<b>"+html+"</b>";
      if(["1","true"].includes(attr(props,"i")))html="<i>"+html+"</i>";
      if(attr(props,"u")==="sng")html="<u>"+html+"</u>";
      const color=rgb(props);if(color)html='<font color="'+color+'">'+html+"</font>";
      return html;
    }).join("");
  });
  if(chars>100000)throw Error("PowerPoint-Textblock ist zu groß.");
  const plain=paragraphs.map(p=>[...p.children].map(r=>tag(r,"br",A)?"\n":child(r,"t",A)?.textContent??"").join("")).join("\n");
  const props=child(runs[0],"rPr",A),pPr=child(paragraphs[0],"pPr",A);
  const alignment=attr(pPr,"algn"),align:Item["align"]=alignment==="ctr"?"center":alignment==="r"?"right":"left";
  return {html:lines.join("<br>"),plain,point:number(props,"sz",1800),align};
}
const shapes:Record<string,Shape>={rect:"rect",roundRect:"round",ellipse:"ellipse",triangle:"triangle"};
const disclaimer="PowerPoint-Grundimport: explizite Geometrien und einfache Inhalte, kein vollständiger Office-Renderer. Master/Design, Schriften, Textumbrüche und Effekte können abweichen; Animationen, verknüpfte Medien und Notizen werden nicht übernommen. Für visuelle Layouttreue zusätzlich PDF verwenden.";
export async function pptxResources(file:File,doc:Doc,check=()=>{}):Promise<ImportResult&{warnings:string[]}>{
  if(file.size>35_000_000)throw Error("PowerPoint-Datei zu groß.");
  const zip=openBoundedZip(new Uint8Array(await file.arrayBuffer())),part="ppt/presentation.xml";
  if(!zip.names.includes("[Content_Types].xml")||!zip.names.includes(part))throw Error("Kein gültiges PPTX-Dokument.");
  if(zip.names.some(n=>/(?:vbaProject|embeddings\/|\.exe$|\.js$|\.html?$)/i.test(n)))throw Error("Makros, eingebettete aktive Objekte und ausführbare Inhalte werden nicht importiert.");
  const types=xml(await zip.read("[Content_Types].xml"));
  if(![...types.children].some(el=>attr(el,"PartName")==="/"+part&&attr(el,"ContentType")==="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"))throw Error("Kein normales PPTX-Hauptdokument.");
  const root=xml(await zip.read(part));
  if(!tag(root,"presentation",P))throw Error("Unbekanntes Präsentationsformat.");
  const size=child(root,"sldSz",P),source={w:number(size,"cx"),h:number(size,"cy")};
  const scale=pptxFrame(source,doc,{x:0,y:0,w:source.w,h:source.h}).scale;
  const ids=children(child(root,"sldIdLst",P),"sldId",P),rels=await relationships(zip,part);
  if(!ids.length||ids.length>60)throw Error("Bitte 1 bis 60 PowerPoint-Folien importieren.");
  const media:Record<string,string>={},slides:Slide[]=[],warnings:string[]=[],decoded=new Map<string,string>();
  let total=0,pixels=0;
  const seen=new Set<string>();
  await document.fonts.ready;
  for(const [index,id] of ids.entries()){
    check();
    const ref=rels.get(relId(id));
    if(!ref?.type.endsWith("/slide")||!/^ppt\/slides\/[^/]+\.xml$/i.test(ref.path)||seen.has(ref.path))throw Error("Ungültige Folienreihenfolge.");
    seen.add(ref.path);
    const raw=xml(await zip.read(ref.path));
    if(!tag(raw,"sld",P))throw Error("Beschädigte PowerPoint-Folie.");
    if(["0","false"].includes(attr(raw,"show"))){warnings.push("Folie "+(index+1)+": ausgeblendete Folie nicht übernommen.");continue;}
    const cs=child(raw,"cSld",P),tree=child(cs,"spTree",P);
    if(!tree)throw Error("PowerPoint-Folieninhalt fehlt.");
    const out=slide("PowerPoint "+(index+1));out.bg=rgb(child(child(cs,"bg",P),"bgPr",P))??"#ffffff";
    const note=new Set<string>(),fallback:string[]=[];
    const sr=await relationships(zip,ref.path);
    function frame(transform:Element|undefined){
      if(!transform)return undefined;
      if(["1","true"].includes(attr(transform,"flipH"))||["1","true"].includes(attr(transform,"flipV")))return undefined;
      const off=child(transform,"off",A),ext=child(transform,"ext",A);
      const f=pptxFrame(source,doc,{x:number(off,"x"),y:number(off,"y"),w:number(ext,"cx"),h:number(ext,"cy"),rotation:number(transform,"rot",0)});
      return {x:f.x,y:f.y,w:f.w,h:f.h,rotation:f.rotation};
    }
    function textSize(point:number){return Math.max(8,Math.min(160,point/100*12700*scale));}
    for(const el of tree.children){
      if(["nvGrpSpPr","grpSpPr","extLst"].includes(el.localName))continue;
      if(++total>1500)throw Error("Zu viele PowerPoint-Objekte.");
      const nonVisual=el.children[0],properties=child(nonVisual,"cNvPr",P);
      if(["1","true"].includes(attr(properties,"hidden")))continue;
      const spPr=child(el,"spPr",P);
      const g=frame(child(spPr,"xfrm",A)??child(el,"xfrm",P));
      if(tag(el,"sp",P)){
        const text=textOf(child(el,"txBody",P)),preset=attr(child(spPr,"prstGeom",A),"prst");
        if(!g){if(text.plain.trim())fallback.push(text.plain);note.add("Platzhalter oder gespiegelte Elemente ohne nutzbare Geometrie: Text separat übernommen.");continue;}
        const shape=Object.hasOwn(shapes,preset)?shapes[preset]:undefined,fill=rgb(spPr),stroke=rgb(child(spPr,"ln",A));
        if(!shape&&!text.plain.trim()){note.add("Nicht unterstützte Form ausgelassen.");continue;}
        if(!shape&&preset)note.add("Spezialform nur als Text übernommen.");
        const asShape=!!shape&&(!!fill||!!stroke||!text.plain.trim());
        const it=item(asShape?"shape":"text",{...g,html:text.html,size:textSize(text.point),font:"DM Sans",align:text.align,color:"#26382d",
          ...(asShape?{shape,fill:fill??"transparent",stroke:stroke??"#26382d",strokeWidth:stroke?Math.max(.5,Math.min(15,number(child(spPr,"ln",A),"w",12700)*scale)):0,verticalAlign:"middle" as const}:{})});
        if(text.plain.trim())growText(it);
        out.items.push(it);
      }else if(tag(el,"pic",P)){
        const fill=child(el,"blipFill",P),entry=sr.get(relId(child(fill,"blip",A),"embed"));
        if(!g||!entry?.type.endsWith("/image")||!/^ppt\/media\/[^/]+\.(png|jpe?g|webp)$/i.test(entry.path)){note.add("Verknüpftes, gespiegeltes oder nicht unterstütztes Bild ausgelassen.");continue;}
        let asset=decoded.get(entry.path);
        if(!asset){
          const ext=entry.path.split(".").at(-1)!.toLowerCase(),mime=ext==="png"?"image/png":ext==="webp"?"image/webp":"image/jpeg";
          const src=cleanMedia(await dataUrl(new Blob([new Uint8Array(await zip.read(entry.path))],{type:mime}))),img=new Image();
          img.src=src;await img.decode();
          pixels+=img.naturalWidth*img.naturalHeight;
          if(!img.naturalWidth||!img.naturalHeight||pixels>32_000_000)throw Error("PowerPoint-Bilder überschreiten die Bildgrößengrenze.");
          asset=uid();media[asset]=src;decoded.set(entry.path,asset);
        }
        const crop=child(fill,"srcRect",A),l=number(crop,"l",0)/100000,t=number(crop,"t",0)/100000,r=number(crop,"r",0)/100000,b=number(crop,"b",0)/100000;
        const valid=[l,t,r,b].every(v=>v>=0&&v<1)&&l+r<1&&t+b<1;
        if(!valid)note.add("Besonderer Bildzuschnitt nicht übernommen.");
        out.items.push(item("image",{...g,asset,fit:"fill",...(valid&&(l||t||r||b)?{cropRect:{x:l,y:t,w:1-l-r,h:1-t-b}}:{})}));
      }else if(tag(el,"graphicFrame",P)){
        const graphic=child(child(el,"graphic",A),"graphicData",A),table=child(graphic,"tbl",A),rows=children(table,"tr",A);
        const cols=children(rows[0],"tc",A).length;
        if(!g||!rows.length||!cols||rows.length>64||cols>64||rows.some(row=>children(row,"tc",A).length!==cols||children(row,"tc",A).some(cell=>["gridSpan","rowSpan","hMerge","vMerge"].some(a=>cell.hasAttribute(a))))){note.add("Komplexes Tabellen- oder Grafikobjekt ausgelassen.");continue;}
        const data=makeTable(rows.length,cols);
        rows.forEach((row,r)=>children(row,"tc",A).forEach((cell,c)=>{
          const text=textOf(child(cell,"txBody",A)).plain;
          if(text.length>16384)throw Error("PowerPoint-Tabellenzelle zu groß.");
          data.cells[r][c]={text,fill:rgb(child(cell,"tcPr",A))};
        }));
        out.items.push(item("table",{...g,table:data,size:textSize(1500),strokeWidth:1}));
        note.add("Tabellen: Werte editierbar, Zellmaße und Stile vereinfacht.");
      }else note.add("Gruppen, Diagramme, Medien oder andere Spezialobjekte ausgelassen.");
    }
    if(fallback.length)note.add("Textbausteine auf einer zusätzlichen Folie.");
    out.notes=[disclaimer,...note].join("\n");
    slides.push(out);
    for(const n of note)warnings.push("Folie "+(index+1)+": "+n);
    if(fallback.length){
      const combined=fallback.join("\n\n");if(combined.length>18000)throw Error("Zu viele nicht positionierte Texte. Bitte als PDF importieren.");
      for(let i=0;i<combined.length;i+=1600){
        const extra=slide("PowerPoint "+(index+1)+" · Textbausteine");extra.bg="#ffffff";extra.notes=out.notes;
        const t=item("text",{x:doc.width*.06,y:doc.height*.06,w:doc.width*.88,h:doc.height*.82,size:Math.max(8,Math.min(25,doc.width/45)),html:escapeMaterialText(combined.slice(i,i+1600))});growText(t);
        const k=Math.min(1,doc.height*.88/t.h,doc.width*.88/t.w);t.w*=k;t.h*=k;t.size=Math.max(1,t.size!*k);
        extra.items.push(t);slides.push(extra);
      }
    }
  }
  if(!slides.length)throw Error("Keine sichtbaren PowerPoint-Folien vorhanden.");
  check();
  return {slides,media,items:[],warnings:[disclaimer,...warnings]};
}
export async function importPowerPoint(file:File,doc:Doc,ask:Ask,check=()=>{}){
  const result=await pptxResources(file,doc,check);
  const detail=result.warnings.slice(0,20).join("\n")+(result.warnings.length>20?"\nWeitere Hinweise stehen bei den importierten Folien.":"");
  check();
  if(!(await ask("PowerPoint-Grundimport","Importieren",[],detail)))return null;
  check();return result;
}
