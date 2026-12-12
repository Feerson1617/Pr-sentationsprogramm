import { openBoundedZip, pdfBundleEntries } from "./bounded-zip";
import { openPDF, importPages } from "./pdf";
import type { Doc } from "./model";
import type { ImportResult } from "./file-import";

/** Import PDF-only exports, including Goodnotes folder exports. HTML/SCORM ZIPs keep their existing import route. */
export async function readPDFBundle(file: File, doc: Doc, check = () => {}, required = false, projected = false): Promise<ImportResult | null> {
  if(file.size>35_000_000){
    if(required)throw Error("PDF-Archiv zu groß. Bitte einzelne PDFs oder kleinere Archive importieren.");
    return null;
  }
  let zip:ReturnType<typeof openBoundedZip>;
  try{zip=openBoundedZip(new Uint8Array(await file.arrayBuffer()));}
  catch(e){if(required)throw e;return null;}
  const names=pdfBundleEntries(zip.names);
  if(!names){
    if(required)throw Error("Bitte ein Archiv verwenden, das ausschließlich PDF-Dokumente enthält. Goodnotes-Ordner dafür als PDF exportieren.");
    return null;
  }
  if(names.length>20)throw Error("Bitte höchstens 20 PDF-Dateien pro Archiv importieren.");
  const output:ImportResult={media:{},items:[],slides:[]};
  let pages=0;
  for(const [index,name] of names.entries()){
    check();
    const bytes=await zip.read(name);
    if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes("%PDF-"))
      throw Error("Keine gültige PDF-Datei: "+name);
    const pdf=await openPDF(new File([new Uint8Array(bytes)],name,{type:"application/pdf"}));
    try{
      pages+=pdf.numPages;
      if(pages>40)throw Error("Bitte höchstens 40 PDF-Seiten pro Archiv importieren.");
      const result=await importPages(pdf,projected ? "PDF-Dokument "+(index+1) : name,"",{...doc,media:{...doc.media,...output.media}},false,{check});
      check();Object.assign(output.media,result.media);output.slides.push(...result.slides);
    }finally{await pdf.destroy();}
  }
  return output;
}
