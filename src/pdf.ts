import type { Doc, Item, Slide } from "./model";
import { item, slide, slideNumbers, uid } from "./model";
import workerURL from "pdfjs-dist/build/pdf.worker.min.mjs?url";
export async function openPDF(file: File) {
  return loadPDF(new Uint8Array(await file.arrayBuffer()));
}
export async function loadPDF(bytes: Uint8Array) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = workerURL;
  return await pdfjs.getDocument({
    data: bytes,
    cMapUrl: new URL("./pdfjs/cmaps/", document.baseURI).href,
    cMapPacked: true,
    standardFontDataUrl: new URL("./pdfjs/standard_fonts/", document.baseURI)
      .href,
    wasmUrl: new URL("./pdfjs/wasm/", document.baseURI).href,
  }).promise;
}
export async function importPages(
  pdf: Awaited<ReturnType<typeof openPDF>>,
  name: string,
  selection: string,
  doc: Doc,
  asItems: boolean,
  options: { check?:()=>void; keepSource?:boolean; maxRasterBytes?:number } = {},
) {
  const pages = slideNumbers(selection, pdf.numPages),
    media: Record<string, string> = {},
    slides: Slide[] = [],
    items: Item[] = [];
  const check=options.check??(()=>{});
  check();
  let pdfAsset:string|undefined;
  if(options.keepSource!==false){
    const { dataUrl } = await import("./storage");
    const source = await dataUrl(
      new Blob([new Uint8Array(await pdf.getData())], { type: "application/pdf" }),
    );
    check();
    const existing = Object.entries(doc.media).find(([,data])=>data===source)?.[0];
    pdfAsset=existing??uid();
    if(!existing)media[pdfAsset]=source;
  }
  let rasterBytes=0;
  for (const n of pages) {
    check();
    const page = await pdf.getPage(n + 1);
    const original = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: Math.min(2.5, 2560 / Math.max(original.width, original.height)),
    });
    const canvas = document.createElement("canvas");
    const id=uid();
    try{
      check();
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      check();
      const data=canvas.toDataURL("image/png");
      rasterBytes+=data.length;
      if(options.maxRasterBytes!==undefined&&rasterBytes>options.maxRasterBytes)
        throw Error("PDF-Vorschau benötigt zu viel Arbeitsspeicher. Bitte Datei verkleinern.");
      media[id]=data;
    }finally{
      canvas.width=0;canvas.height=0;
      page.cleanup();
    }
    const scale =
      Math.min(doc.width / original.width, doc.height / original.height) *
      (asItems ? 0.7 : 1);
    const w = original.width * scale,
      h = original.height * scale;
    const it = item("image", {
      asset: id,
      ...(pdfAsset?{pdfAsset,pdfPage:n+1}:{}),
      w,
      h,
      x: (doc.width - w) / 2,
      y: (doc.height - h) / 2,
    });
    if (asItems) items.push(it);
    else
      slides.push({
        ...slide(name.replace(/\.pdf$/i, "") + " · " + (n + 1)),
        bg: "#ffffff",
        items: [it],
      });
  }
  check();
  return { media, slides, items };
}
export async function printReady(node: HTMLElement) {
  await document.fonts.ready;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((i) => i.decode()),
  );
  await new Promise<void>((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => r())),
  );
}
