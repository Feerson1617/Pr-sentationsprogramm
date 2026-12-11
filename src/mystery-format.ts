// MysteryBoard document version 3 and MBX3 PNG payload, verified against the
// source project Feerson1617/Vorlage-Mysteryboard, src/core/documents.ts and png.ts.
// No network, active HTML, external images or unbounded decompression.
const MAX_RAW=20_000_000, MAX_PNG=30_000_000;
const signature=[137,80,78,71,13,10,26,10];
const colors=["#ffffff","#e0ebe4","#e0e9f1","#f3e8ce","#eadfea","#f0ded8"];
type Obj=Record<string,unknown>;
export type MysteryImage={src:string;caption:string;alt:string;source:string};
export type MysteryCard={id:number;label:string;title:string;text:string;source:string;images:MysteryImage[];firstImageBefore:boolean;imageScale:number;table?:{caption:string;headers:string[];rows:string[][]}};
export type MysteryPosition={id:number;x:number;y:number;color:number};
export type MysteryEdge={from:number;to:number;direction:0|1|2;label:string};
export type MysteryImport={title:string;subtitle:string;kind:string;cards:MysteryCard[];positions:MysteryPosition[];edges:MysteryEdge[];categories:string[];ordered:boolean;columns?:number;design:{fontSize:number;serif:boolean;textColor:string;cardColor:string;borderColor:string;edgeColor:string;background:string;spacing:number;radius:number};omitted:number};
export const mysteryColor=(color:number)=>colors[color]??colors[0];
function fail(message="Ungültige oder beschädigte MysteryBoard-Datei."):never{throw Error(message)}
function obj(x:unknown):Obj{if(!x||typeof x!=="object"||Array.isArray(x))return fail();return x as Obj}
function list(x:unknown,max:number):unknown[]{if(!Array.isArray(x)||x.length>max)return fail();return x}
function str(x:unknown,max:number,optional=false):string{if(optional&&x===undefined)return "";if(typeof x!=="string"||x.length>max)return fail();return x}
function num(x:unknown,min:number,max:number,integer=false):number{if(typeof x!=="number"||!Number.isFinite(x)||x<min||x>max||(integer&&!Number.isInteger(x)))return fail();return x}
function hex(x:unknown,fallback:string){return x===undefined?fallback:typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x)?x:fail("Ungültige MysteryBoard-Farbe.")}
export function canonicalMystery(value:unknown,depth=0):string{
  if(depth>32)return fail("MysteryBoard-Datei ist zu tief verschachtelt.");
  if(Array.isArray(value))return "["+value.map(v=>canonicalMystery(v,depth+1)).join(",")+"]";
  if(value!==null&&typeof value==="object"){
    const o=obj(value);
    return "{"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+canonicalMystery(o[k],depth+1)).join(",")+"}";
  }
  return JSON.stringify(value);
}
async function sha(bytes:Uint8Array){
  const copy=new Uint8Array(bytes);
  return new Uint8Array(await crypto.subtle.digest("SHA-256",copy));
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
export function mysteryCrc32(bytes:Uint8Array){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}

/** Ordinary PNGs remain ordinary images. Only a genuine mySt chunk is recognized. */
export function mysteryPngPayload(bytes:Uint8Array):Uint8Array|null{
  if(bytes.length<45||bytes.length>MAX_PNG||!signature.every((b,i)=>bytes[i]===b))return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const chunks:{type:string;at:number;end:number}[]=[];
  let at=8,found:Uint8Array|null=null,ended=false,hasData=false;
  while(at+12<=bytes.length&&chunks.length<10000){
    const len=view.getUint32(at),end=at+12+len;
    if(end>bytes.length)break;
    const type=String.fromCharCode(...bytes.subarray(at+4,at+8));
    chunks.push({type,at,end});
    if(type==="IDAT")hasData=true;
    if(type==="mySt"){
      if(found)return fail("PNG enthält mehrere MysteryBoard-Sicherungen.");
      found=bytes.subarray(at+8,end-4);
    }
    at=end;
    if(type==="IEND"){ended=len===0&&at===bytes.length;break}
  }
  if(!found)return null;
  if(!ended||!hasData||chunks[0]?.type!=="IHDR"||view.getUint32(8)!==13)return fail("PNG-Sicherung unvollständig.");
  for(const [i,p] of chunks.entries()){
    if(!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(p.type)||(i>0&&p.type==="IHDR")||
       mysteryCrc32(bytes.subarray(p.at+4,p.end-4))!==view.getUint32(p.end-4))return fail("PNG-Sicherungsprüfsumme stimmt nicht.");
  }
  return found;
}
export function legacyMysteryPayload(payload:Uint8Array){return payload[0]===77&&payload[1]===66&&payload[2]===83}
async function unpack(payload:Uint8Array):Promise<Uint8Array>{
  if(legacyMysteryPayload(payload))return fail("Diese ältere Sicherung enthält nur den Arbeitsstand, keine Kartentexte oder Bilder. Die ursprüngliche MysteryBoard-Datei wird benötigt.");
  if(payload.length<41||payload.length>MAX_RAW||![77,66,88,3].every((b,i)=>payload[i]===b))return fail("Unbekannte MysteryBoard-PNG-Sicherung.");
  const length=new DataView(payload.buffer,payload.byteOffset,payload.byteLength).getUint32(4);
  if(!length||length>MAX_RAW)return fail("MysteryBoard-Sicherung zu groß.");
  const raw=new Uint8Array(length);
  const stream=new Blob([new Uint8Array(payload.subarray(40))]).stream().pipeThrough(new DecompressionStream("deflate"));
  const reader=stream.getReader();
  let n=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(n+value.length>length)return fail("Entpackte MysteryBoard-Sicherung überschreitet ihre deklarierte Größe.");
      raw.set(value,n);n+=value.length;
    }
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  if(n!==length||!(await sha(raw)).every((b,i)=>b===payload[8+i]))return fail("Prüfsumme der MysteryBoard-Sicherung stimmt nicht.");
  return raw;
}
function position(value:unknown,ids:Set<number>):MysteryPosition{
  const c=obj(value),id=num(c.id,1,1000,true);
  if(!ids.has(id))return fail("Unbekannte Karte in der Anordnung.");
  return {id,x:num(c.x,-100000,100000),y:num(c.y,-100000,100000),color:num(c.color,0,5,true)};
}
function edge(value:unknown,ids:Set<number>):MysteryEdge{
  const e=obj(value),from=num(e.from,1,1000,true),to=num(e.to,1,1000,true);
  if(from===to||!ids.has(from)||!ids.has(to))return fail("Ungültige MysteryBoard-Verbindung.");
  return {from,to,direction:num(e.direction,0,2,true) as 0|1|2,label:str(e.label,500)};
}
export async function readMystery(bytes:Uint8Array,payload=false):Promise<MysteryImport>{
  if(bytes.length>MAX_RAW)return fail("MysteryBoard-Datei überschreitet 20 MB.");
  const raw=payload?await unpack(bytes):bytes;
  let value:unknown;
  try{value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw))}catch{return fail("MysteryBoard-Datei enthält kein vollständiges UTF-8-JSON.")}
  const doc=obj(value);
  if(doc.format!=="MysteryBoard"||doc.formatVersion!==3||!["draft","task","student"].includes(String(doc.kind)))return fail("Nur vollständige MysteryBoard-Dateien im Format 3 werden unterstützt.");
  const c=obj(doc.content),digest=Array.from(await sha(new TextEncoder().encode(canonicalMystery(c))),b=>b.toString(16).padStart(2,"0")).join("");
  if(doc.contentHash!==digest)return fail("Prüfsumme des MysteryBoard-Inhalts stimmt nicht.");
  const sourceCards=list(c.cards,100);
  if(!sourceCards.length)return fail("Dieser MysteryBoard-Entwurf enthält noch keine Karten.");
  const title=str(c.title,100),subtitle=str(c.subtitle,1000,true);
  const ids=new Set<number>(),groups=c.cardGroups===undefined?{}:obj(c.cardGroups);
  const counters=new Map<string,number>();
  let totalImage=0;
  function image(src:unknown,caption:unknown,alt:unknown,source:unknown):MysteryImage{
    const data=str(src,MAX_RAW);
    if(!/^data:image\/(?:svg\+xml|png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data))return fail("Nur eingebettete MysteryBoard-Bilder werden übernommen.");
    totalImage+=data.length;
    if(totalImage>16_500_000)return fail("MysteryBoard-Bilddaten sind zu groß.");
    return {src:data,caption:str(caption,500,true),alt:str(alt,300,true),source:str(source,1000,true)};
  }
  const cards=sourceCards.map(value=>{
    const a=obj(value),id=num(a.id,1,sourceCards.length,true);
    if(ids.has(id))return fail("Doppelte Kartennummer.");ids.add(id);
    const group=str(a.group,40,true);
    if(group&&!Object.hasOwn(groups,group))return fail("Unbekannte Kartengruppe.");
    const prefix=group?str(obj(groups[group]).prefix,3):"";
    const count=(counters.get(prefix)??0)+1;counters.set(prefix,count);
    const label=prefix+(c.numbering==="by-group"?count:id);
    const images:MysteryImage[]=[];
    if(a.image!==undefined)images.push(image(a.image,a.imageCaption,a.imageAlt,undefined));
    if(a.extraImages!==undefined)for(const e of list(a.extraImages,3)){const x=obj(e);images.push(image(x.src,x.caption,x.alt,x.source))}
    let table:MysteryCard["table"];
    if(a.table!==undefined){
      const t=obj(a.table),headers=list(t.headers,6).map(v=>str(v,80)),rows=list(t.rows,20).map(row=>list(row,6).map(v=>str(v,120)));
      if(!headers.length||!rows.length||headers.some(h=>!h.trim())||rows.some(row=>row.length!==headers.length))return fail("Ungültige MysteryBoard-Tabelle.");
      table={caption:str(t.caption,200,true),headers,rows};
    }
    return {id,label,title:str(a.title,100),text:str(a.text,4000),source:str(a.source,1000,true),images,firstImageBefore:a.imagePosition==="before-text",imageScale:a.imageScale===undefined?100:num(a.imageScale,50,100),table};
  });
  const initial=obj(c.initial),initialPositions=list(initial.cards,100).map(v=>position(v,ids));
  if(initialPositions.length!==ids.size||new Set(initialPositions.map(p=>p.id)).size!==ids.size)return fail("MysteryBoard-Anordnung unvollständig.");
  let positions=initialPositions,edges=list(initial.edges,300).map(v=>edge(v,ids)),categories=list(initial.categories,6).map(v=>str(v,40));
  let ordered=c.startLayout!==undefined&&obj(c.startLayout).mode==="ordered";
  const columns=c.startLayout!==undefined&&obj(c.startLayout).columns!==undefined?num(obj(c.startLayout).columns,1,12,true):undefined;
  const hidden=new Set<number>();
  if(doc.kind==="student"){
    const work=obj(doc.work);
    if(work.mystery!==c.id||work.version!==c.version||![1,2].includes(Number(work.schema)))return fail("Arbeitsstand passt nicht zum Mystery.");
    positions=list(work.cards,100).map(v=>position(v,ids));
    edges=list(work.edges,300).map(v=>edge(v,ids));
    categories=list(work.categories,6).map(v=>str(v,40));
    ordered=false;
  }
  if(doc.kind==="draft"){
    const author=obj(doc.author);
    for(const id of list(author.hiddenCards,100)){const n=num(id,1,1000,true);if(!ids.has(n))return fail();hidden.add(n)}
    if(author.board!==undefined){
      const board=list(author.board,100).map(v=>position(v,ids));
      if(new Set(board.map(p=>p.id)).size!==board.length)return fail("Doppelte Autorenposition.");
      positions=positions.map(p=>board.find(b=>b.id===p.id)??p);ordered=false;
    }
    if(author.edges!==undefined)edges.push(...list(author.edges,300).map(v=>edge(v,ids)));
  }
  if(positions.length!==ids.size||new Set(positions.map(p=>p.id)).size!==ids.size||edges.length>300||categories.length!==6)return fail("MysteryBoard-Arbeitsstand unvollständig.");
  const pairs=new Set<string>();
  for(const e of edges){const key=[e.from,e.to].sort((a,b)=>a-b).join(":");if(pairs.has(key))return fail("Doppelte MysteryBoard-Verbindung.");pairs.add(key)}
  if(hidden.size===ids.size)return fail("Der Entwurf enthält ausschließlich unveröffentlichte Karten.");
  const d=c.design===undefined?{}:obj(c.design);
  return {title,subtitle,kind:String(doc.kind),cards:cards.filter(a=>!hidden.has(a.id)),positions:positions.filter(a=>!hidden.has(a.id)),edges:edges.filter(e=>!hidden.has(e.from)&&!hidden.has(e.to)),categories,ordered,columns,omitted:hidden.size,
    design:{fontSize:d.fontSize===undefined?16:num(d.fontSize,14,22),serif:d.font==="serif",textColor:hex(d.textColor,"#343f38"),cardColor:hex(d.cardColor,"#ffffff"),borderColor:hex(d.borderColor,"#bcc8c0"),edgeColor:hex(d.edgeColor,"#526558"),background:hex(d.background,"#edf1ed"),spacing:d.spacing===undefined?80:num(d.spacing,40,160),radius:d.radius===undefined?10:num(d.radius,0,22)}};
}
