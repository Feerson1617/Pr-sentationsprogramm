const fs=require("node:fs/promises");
const {join,relative}=require("node:path");
const {createHash}=require("node:crypto");
const yazl=require("yazl");
const {revision,verifyBlob}=require("./app-resources.cjs");
const builtins=new Set(["stoppuhr.html","arbeitsphasen.html","sozialform.html","gruppen.html"]);
const MAX=120_000_000, nativeKinds=new Set(["text","shape","image","timer","ink","chart","table"]);
function escapeXML(v){return String(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));}
function manifest(title,paths){
  const label=escapeXML(title);
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<manifest xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2" xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2" identifier="folio-sco" version="1.0">'+
    '<metadata><schema>ADL SCORM</schema><schemaversion>1.2</schemaversion></metadata>'+
    '<organizations default="unterricht"><organization identifier="unterricht"><title>'+label+'</title><item identifier="praesentation" identifierref="folio-sco"><title>'+label+'</title></item></organization></organizations>'+
    '<resources><resource identifier="folio-sco" type="webcontent" adlcp:scormtype="sco" href="index.html">'+
    paths.map(p=>'<file href="'+escapeXML(p)+'"/>').join("")+'</resource></resources></manifest>';
}
async function buildSCORM(dist,resources,input){
  if(!input||!Array.isArray(input.slides)||!input.slides.length||input.slides.length>300)throw Error("Bitte 1 bis 300 Folien exportieren.");
  const doc=structuredClone(input),applications={},media={},hashes=new Set(),files=new Map();
  let total=0;
  const add=(name,bytes)=>{
    if(files.has(name)||!name||name.startsWith("/")||name.includes("\\")||name.split("/").some(p=>!p||p===".."||p==="."))throw Error("Ungültige SCORM-Ressource.");
    const buffer=Buffer.from(bytes);total+=buffer.length;
    if(total>MAX||files.size>=5000)throw Error("SCORM-Ressourcen überschreiten 120 MB oder 5000 Dateien.");
    files.set(name,buffer);
  };
  async function boundedRead(path,max=MAX){
    const s=await fs.lstat(path);
    if(!s.isFile()||s.isSymbolicLink()||s.size>max)throw Error("Ungültige oder zu große SCORM-Ressource.");
    return fs.readFile(path);
  }
  async function collect(dir){
    for(const entry of await fs.readdir(dir,{withFileTypes:true})){
      const path=join(dir,entry.name);
      if(entry.isSymbolicLink())throw Error("Symbolische Links sind im Export unzulässig.");
      if(entry.isDirectory())await collect(path);
      else if(entry.isFile())add(relative(dist,path),await boundedRead(path,MAX-total));
    }
  }
  const used=new Set();
  for(const s of doc.slides){
    s.notes="";
    if(s.bgAsset)used.add(s.bgAsset);
    for(const it of s.items){
      delete it.pdfAsset;delete it.pdfPage;
      if(it.asset)used.add(it.asset);
      if(it.hidden||it.temporary)throw Error("Nicht bereinigte Exportkopie.");
      if(it.kind==="image"&&(it.cropRect||it.fit==="cover"||(it.cropZoom??1)>1))
        throw Error("Nicht gesicherter Bildausschnitt. Bitte den Export über die Folio-Bibliothek erneut vorbereiten.");
      if(nativeKinds.has(it.kind))continue;
      if(!["app","audio","video"].includes(it.kind)||!it.app)throw Error("SCORM unterstützt dieses Element nicht: "+(it.kind==="camera"?"Dokumentenkamera":it.kind)+". Bitte vorher in ein Bild umwandeln oder entfernen.");
      const ref=it.app;
      if(!/^[a-f0-9]{64}$/.test(ref.rev))throw Error("Ungültige Anwendungsrevision.");
      const m=await revision(resources,ref.rev);
      if(m.files.length!==1||m.files[0][0]!==ref.entry)throw Error("SCORM-Export dieser Anwendung nicht freigegeben: "+ref.name+". Mehrteilige Lernspiele bitte separat als SCORM bereitstellen.");
      const blob=await verifyBlob(resources,m.files[0][1]);
      if(it.kind==="app"){
        if(!builtins.has(ref.entry))throw Error("SCORM-Export dieser HTML-Anwendung nicht freigegeben: "+ref.name);
        const bytes=await boundedRead(blob,200000),original=await boundedRead(join(dist,"unterricht",ref.entry),200000);
        if(!bytes.equals(original))throw Error("Nicht mitgelieferte oder ältere Widget-Revision: "+ref.name);
        const html=bytes.toString("utf8"),script=html.match(/<script>([\s\S]+?)<\/script>/);
        if(!script||/<script[^>]+src=|https?:\/\/|localStorage|sessionStorage|fetch\(|getUserMedia/.test(html))throw Error("Nicht portable Widget-Ressource.");
        applications[ref.rev]=html;
        hashes.add("'sha256-"+createHash("sha256").update(script[1]).digest("base64")+"'");
      }else{
        if(!/^clip\.(mp4|m4a|mp3|wav|webm|ogg)$/.test(ref.entry))throw Error("Dieses Medienformat wird nicht als SCORM bereitgestellt: "+ref.name);
        const path="media/"+ref.rev+"/"+ref.entry;
        if(!files.has(path))add(path,await boundedRead(blob,Math.min(40_000_000,MAX-total)));
        media[ref.rev]=ref.entry;
      }
    }
  }
  doc.media=Object.fromEntries([...used].map(id=>{
    if(!Object.hasOwn(doc.media,id)||typeof doc.media[id]!=="string"||!doc.media[id].startsWith("data:image/"))throw Error("SCORM-Bildressource fehlt.");
    return [id,doc.media[id]];
  }));
  delete doc.revision;delete doc.template;
  const pilot=JSON.stringify({doc,applications,media});
  if(Buffer.byteLength(pilot)>65_000_000)throw Error("SCORM-Präsentationsdaten zu groß.");
  let launch=(await boundedRead(join(dist,"index.html"),100000)).toString("utf8");
  if(!launch.includes("<head>")||!launch.includes("script-src "))throw Error("Nicht unterstützter Präsentationsplayer.");
  launch=launch.replace("<head>",'<head><meta name="folio-sco" content="1.2">');
  if(hashes.size)launch=launch.replace("script-src ","script-src "+[...hashes].join(" ")+" ");
  add("index.html",launch);add("pilot.json",pilot);add("folio-icon.png",await boundedRead(join(dist,"folio-icon.png"),1000000));
  for(const folder of ["assets","pdfjs","legal"])await collect(join(dist,folder));
  add("imsmanifest.xml",manifest(doc.name,[...files.keys()].sort()));
  const zip=new yazl.ZipFile(),chunks=[];
  const done=new Promise((resolve,reject)=>{zip.outputStream.on("data",b=>chunks.push(b));zip.outputStream.once("end",()=>resolve(Buffer.concat(chunks)));zip.outputStream.once("error",reject);zip.once("error",reject);});
  for(const [name,bytes] of files)zip.addBuffer(bytes,name);
  zip.end();
  return done;
}
module.exports={buildSCORM,manifest};
