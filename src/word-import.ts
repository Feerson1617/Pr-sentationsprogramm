import { openBoundedZip } from "./bounded-zip";
import { item,slide,uid,type Doc,type Item,type Slide } from "./model";
import { dataUrl,cleanMedia } from "./storage";
import { growText } from "./text-layout";
import { escapeMaterialText } from "./mystery-import";
import type { ImportResult } from "./file-import";

const W=new Set(["http://schemas.openxmlformats.org/wordprocessingml/2006/main","http://purl.oclc.org/ooxml/wordprocessingml/main"]);
const R=["http://schemas.openxmlformats.org/officeDocument/2006/relationships","http://purl.oclc.org/ooxml/officeDocument/relationships"];
type Block={kind:"text";text:string;heading?:boolean}|{kind:"image";path:string};
const word=(e:Element,name:string)=>W.has(e.namespaceURI??"")&&e.localName===name;
function xml(bytes:Uint8Array){
  if(bytes.length>5_000_000)throw Error("Word-XML ist zu groß.");
  const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error("Aktive XML-Inhalte werden nicht übernommen.");
  const parsed=new DOMParser().parseFromString(text,"application/xml");
  if(parsed.getElementsByTagName("parsererror").length)throw Error("Beschädigtes Word-XML.");
  return parsed;
}
function attr(e:Element,name:string){
  return R.map(ns=>e.getAttributeNS(ns,name)).find(Boolean)??"";
}
function wordAttr(e:Element,name:string){return [...W].map(ns=>e.getAttributeNS(ns,name)).find(Boolean)??""}
function plain(root:Element){
  let out="";
  function visit(e:Element){
    if(word(e,"del")||word(e,"moveFrom"))return;
    if(word(e,"t")){out+=e.textContent??"";return}
    if(word(e,"tab")){out+="\t";return}
    if(word(e,"br")||word(e,"cr")){out+="\n";return}
    for(const child of e.children)visit(child);
    if(word(e,"p"))out+="\n";
  }
  visit(root);return out.replace(/\n+$/,"");
}
export async function wordResources(file:File,doc:Doc,check=()=>{},displayName=file.name):Promise<ImportResult>{
  if(file.size>35_000_000)throw Error("Word-Datei zu groß.");
  const zip=openBoundedZip(new Uint8Array(await file.arrayBuffer()));
  if(!zip.names.includes("[Content_Types].xml")||!zip.names.includes("word/document.xml"))throw Error("Kein gültiges DOCX-Dokument.");
  if(zip.names.some(n=>/(?:vbaProject|embeddings\/|\.exe$|\.js$|\.html?$)/i.test(n)))throw Error("Aktive oder eingebettete ausführbare Word-Inhalte werden nicht importiert.");
  const types=xml(await zip.read("[Content_Types].xml"));
  if(![...types.documentElement.children].some(el=>el.getAttribute("PartName")==="/word/document.xml"&&
      el.getAttribute("ContentType")==="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"))
    throw Error("Kein normales DOCX-Hauptdokument.");
  const documentXml=xml(await zip.read("word/document.xml"));
  if(!word(documentXml.documentElement,"document"))throw Error("Unbekanntes Word-XML-Format.");
  const body=[...documentXml.documentElement.children].find(e=>word(e,"body"));
  if(!body)throw Error("Word-Dokument enthält keinen Haupttext.");
  if([...body.getElementsByTagNameNS("*","altChunk")].some(e=>word(e,"altChunk")))throw Error("Extern eingebettete Word-Inhalte werden nicht importiert.");
  const rels=new Map<string,string>(),warnings=new Set<string>();
  if(zip.names.includes("word/_rels/document.xml.rels")){
    const r=xml(await zip.read("word/_rels/document.xml.rels"));
    for(const el of r.documentElement.children){
      if(el.localName!=="Relationship"||!el.getAttribute("Type")?.endsWith("/image"))continue;
      const id=el.getAttribute("Id")??"",target=el.getAttribute("Target")??"";
      if(el.getAttribute("TargetMode")==="External"){warnings.add("Externe Bilder wurden nicht geladen.");continue}
      const path=target.startsWith("/")?target.slice(1):"word/"+target;
      if(!/^word\/media\/[A-Za-z0-9._/-]+\.(png|jpe?g|webp)$/i.test(path)||path.split("/").includes("..")||!zip.names.includes(path)){
        warnings.add("Nicht unterstützte oder fehlende Word-Bildformate wurden ausgelassen.");continue;
      }
      if(!id||rels.has(id))throw Error("Widersprüchliche Bildbeziehungen.");
      rels.set(id,path);
    }
  }
  const blocks:Block[]=[];
  function paragraph(e:Element){
    let text="";
    const style=[...e.getElementsByTagNameNS("*","pStyle")].find(x=>word(x,"pStyle"));
    const heading=!!style&&/heading|überschrift|title/i.test(wordAttr(style,"val"));
    function flush(){if(text.trim())blocks.push({kind:"text",text,heading});text=""}
    function visit(n:Element){
      if(word(n,"del")||word(n,"moveFrom")||word(n,"pPr"))return;
      if(word(n,"t")){text+=n.textContent??"";return}
      if(word(n,"tab")){text+="\t";return}
      if(word(n,"br")||word(n,"cr")){text+="\n";return}
      if(n.localName==="AlternateContent"){
        const choice=[...n.children].find(x=>x.localName==="Choice")??[...n.children].find(x=>x.localName==="Fallback");
        if(choice)visit(choice);return;
      }
      if(n.localName==="blip"||n.localName==="imagedata"){
        const id=attr(n,"embed")||attr(n,"id");
        const path=rels.get(id);
        if(path){flush();blocks.push({kind:"image",path})}
        else warnings.add("Nicht unterstützte Word-Grafik wurde ausgelassen.");
        return;
      }
      for(const child of n.children)visit(child);
    }
    visit(e);flush();
  }
  function visitBody(e:Element){
    if(word(e,"p")){paragraph(e);return}
    if(word(e,"tbl")){
      const rows=[...e.children].filter(x=>word(x,"tr")).map(row=>[...row.children].filter(x=>word(x,"tc")).map(plain).join(" | "));
      if(rows.length)blocks.push({kind:"text",text:rows.join("\n")});
      // Embedded images are retained separately; their original cell geometry is not claimed.
      for(const n of e.getElementsByTagNameNS("*","blip")){
        const path=rels.get(attr(n,"embed"));
        if(path)blocks.push({kind:"image",path});else warnings.add("Nicht unterstützte Tabellengrafik wurde ausgelassen.");
      }
      return;
    }
    for(const child of e.children)visitBody(child);
  }
  visitBody(body);
  if(!blocks.length)throw Error("Keine unterstützten Text- oder Bildbausteine gefunden.");
  if(blocks.length>1000)throw Error("Zu viele Word-Bausteine. Bitte Datei aufteilen.");
  await document.fonts.ready;
  const media:Record<string,string>={},slides:Slide[]=[];
  const base=displayName.replace(/\.docx$/i,""),margin=Math.min(doc.width,doc.height)*.06,width=doc.width-2*margin;
  const normal=Math.max(9,24*Math.min(doc.width/1280,doc.height/720));
  let current=slide(base+" · Bausteine 1"),y=margin;
  function next(){
    if(current.items.length)slides.push(current);
    current=slide(base+" · Bausteine "+(slides.length+1));y=margin;
  }
  function add(t:Item){
    if(y+t.h>doc.height-margin&&current.items.length)next();
    t.x=(doc.width-t.w)/2;t.y=y;current.items.push(t);y+=t.h+normal*.6;
  }
  const decoded=new Map<string,{asset:string;w:number;h:number}>();
  let pixels=0;
  for(const block of blocks){
    check();
    if(block.kind==="text"){
      // Bounded chunks; every source character is retained, no text is invented.
      let remaining=block.text;
      while(remaining.length){
        let n=Math.min(remaining.length,1400);
        if(n<remaining.length){const boundary=remaining.lastIndexOf(" ",n);if(boundary>n*.65)n=boundary+1}
        const text=remaining.slice(0,n);remaining=remaining.slice(n);
        const t=item("text",{w:width,h:normal*1.35,size:normal*(block.heading?1.18:1),weight:block.heading?700:400,
          html:escapeMaterialText(text),font:"DM Sans",align:"left",leading:1.18});
        growText(t);
        const scale=Math.min(1,(doc.height-2*margin)/t.h,width/t.w);
        if(scale<1){t.w*=scale;t.h*=scale;t.size=Math.max(1,t.size!*scale)}
        add(t);
      }
    }else{
      let image=decoded.get(block.path);
      if(!image){
        const bytes=await zip.read(block.path),ext=block.path.split(".").at(-1)!.toLowerCase();
        const mime=ext==="png"?"image/png":ext==="webp"?"image/webp":"image/jpeg";
        const src=cleanMedia(await dataUrl(new Blob([new Uint8Array(bytes)],{type:mime}))),img=new Image();
        img.src=src;await img.decode();
        pixels+=img.naturalWidth*img.naturalHeight;
        if(!img.naturalWidth||!img.naturalHeight||pixels>32_000_000)throw Error("Word-Bilder überschreiten die Bildgrößengrenze.");
        image={asset:uid(),w:img.naturalWidth,h:img.naturalHeight};media[image.asset]=src;decoded.set(block.path,image);
      }
      const k=Math.min(width/image.w,(doc.height-2*margin)*.65/image.h,1);
      add(item("image",{asset:image.asset,w:image.w*k,h:image.h*k,fit:"contain"}));
    }
  }
  next();
  if(slides.length>200)throw Error("Zu viele Folien aus Word. Bitte Dokument aufteilen.");
  const notes=["DOCX-Inhaltsimport: editierbare Absätze und Tabellenwerte als Text sowie unterstützte eingebettete Bilder. Kein Word-Seitenlayout; Kopf-/Fußzeilen, Fußnoten, Felder, Kommentare und Sonderobjekte werden nicht vollständig rekonstruiert. Für visuelle Layouttreue zusätzlich PDF importieren.",...warnings].join("\n");
  for(const s of slides)s.notes=notes;
  return {media,items:[],slides};
}
