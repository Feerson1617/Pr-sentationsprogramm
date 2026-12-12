import { mysteryCrc32 } from "./mystery-format";
const MAX_FILE=35_000_000,MAX_ENTRY=24_000_000,MAX_TOTAL=80_000_000,MAX_ENTRIES=1200;
type Entry={name:string;flags:number;method:number;packed:number;size:number;crc:number;offset:number;directory:boolean};
const bad=(message="Beschädigtes oder nicht unterstütztes ZIP-Archiv."):never=>{throw Error(message)};
/** Read only bounded, verified entries into memory. No files are extracted to disk. */
export function openBoundedZip(bytes:Uint8Array){
  if(bytes.length<22||bytes.length>MAX_FILE)return bad("ZIP-Datei zu groß oder unvollständig.");
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=(p:number)=>view.getUint16(p,true),u32=(p:number)=>view.getUint32(p,true);
  let eocd=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
    if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){eocd=p;break}
  }
  if(eocd<0||u16(eocd+4)||u16(eocd+6)||u16(eocd+8)!==u16(eocd+10))return bad();
  const count=u16(eocd+10),start=u32(eocd+16),size=u32(eocd+12);
  if(!count||count>MAX_ENTRIES||start+size!==eocd)return bad();
  const decode=(b:Uint8Array)=>new TextDecoder("utf-8",{fatal:true}).decode(b);
  const entries=new Map<string,Entry>();
  let p=start,total=0;
  for(let n=0;n<count;n++){
    if(p+46>eocd||u32(p)!==0x02014b50)return bad();
    const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),packed=u32(p+20),raw=u32(p+24),
      nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),offset=u32(p+42),end=p+46+nl+xl+cl;
    if(end>eocd||u16(p+34)||offset>=start)return bad();
    const name=decode(bytes.subarray(p+46,p+46+nl)),directory=name.endsWith("/");
    if(!name||name.includes("\\")||name.startsWith("/")||name.includes(":")||
       /[\u0000-\u001f\u007f]/.test(name)||name.split("/").some(part=>part===".."||part===".")||
       entries.has(name)||(flags&1)!==0||![0,8].includes(method))return bad("Unsichere oder verschlüsselte ZIP-Bestandteile.");
    total+=raw;
    if(total>MAX_TOTAL||raw>MAX_ENTRY||(raw>1_000_000&&raw>Math.max(1,packed)*300)||packed>bytes.length)return bad("ZIP-Inhalt überschreitet die Sicherheitsgrenzen.");
    entries.set(name,{name,flags,method,packed,size:raw,crc,offset,directory});p=end;
  }
  if(p!==eocd)return bad();
  const cache=new Map<string,Uint8Array>();
  async function read(name:string):Promise<Uint8Array>{
    if(cache.has(name))return cache.get(name)!;
    const entry=entries.get(name);
    if(!entry||entry.directory)return bad("ZIP-Bestandteil fehlt: "+name);
    const at=entry.offset;
    if(at+30>start||u32(at)!==0x04034b50||u16(at+6)!==entry.flags||u16(at+8)!==entry.method)return bad();
    const nl=u16(at+26),xl=u16(at+28),data=at+30+nl+xl,end=data+entry.packed;
    if(end>start||decode(bytes.subarray(at+30,at+30+nl))!==name)return bad("Widersprüchliche ZIP-Verzeichnisse.");
    if(!(entry.flags&8)&&(u32(at+14)!==entry.crc||u32(at+18)!==entry.packed||u32(at+22)!==entry.size))return bad("Widersprüchliche ZIP-Größen.");
    const raw=new Uint8Array(entry.size);
    if(entry.method===0){
      if(entry.size!==entry.packed)return bad();raw.set(bytes.subarray(data,end));
    }else{
      const stream=new Blob([new Uint8Array(bytes.subarray(data,end))]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const reader=stream.getReader();let n=0;
      try{
        while(true){const {done,value}=await reader.read();if(done)break;if(n+value.length>raw.length)return bad("ZIP-Dekompression überschreitet deklarierte Größe.");raw.set(value,n);n+=value.length}
      }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
      if(n!==raw.length)return bad("ZIP-Dekompression ist unvollständig.");
    }
    if(mysteryCrc32(raw)!==entry.crc)return bad("ZIP-Prüfsumme stimmt nicht.");
    cache.set(name,raw);return raw;
  }
  return {names:[...entries.values()].filter(e=>!e.directory).map(e=>e.name),read};
}

/** Finder metadata is not teaching content; a mixed application archive is not a PDF bundle. */
export function pdfBundleEntries(names:readonly string[]):string[]|null{
  const documents=names.filter(name=>!name.startsWith("__MACOSX/")&&name.split("/").at(-1)!==".DS_Store");
  return documents.length&&documents.every(name=>/\.pdf$/i.test(name))
    ? [...documents].sort((a,b)=>a.localeCompare(b,"de",{numeric:true,sensitivity:"base"}))
    : null;
}
