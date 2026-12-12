import { item, uid, type Doc, type Item, type Slide } from "./model";
import { mysteryPngPayload, readMystery, legacyMysteryPayload } from "./mystery-format";
import { mysteryResources } from "./mystery-import";
import { worksheetPDFResources } from "./worksheet-import";
import { wordResources } from "./word-import";
import { importPowerPoint } from "./pptx-import";
import { readPDFBundle } from "./pdf-bundle";
import { cleanMedia, dataUrl } from "./storage";
import { openPDF, importPages } from "./pdf";
import type { Ask } from "./ui";
export type DropFile = { file: File; directory?: boolean };
export interface ImportResult {
  media: Record<string, string>;
  items: Item[];
  slides: Slide[];
}
export async function imageResource(file: File, doc: Doc) {
  const type = imageType(file);
  if (!type)
    throw Error(
      file.name + ": Bitte PNG, JPG, WebP, SVG, HEIC oder HEIF auswählen.",
    );
  let blob: Blob = file.slice(0, file.size, type);
  const heif = heifTypes.has(type);
  const decode = window.folioDesktop?.decodeHEIF;
  if (heif && !decode)
    throw Error(
      file.name + ": HEIC und HEIF bitte in der macOS-App importieren.",
    );
  const img = new Image();
  let src: string;
  try {
    if (heif && decode)
      blob = new Blob([await decode(await file.arrayBuffer())], {
        type: "image/png",
      });
    src = cleanMedia(await dataUrl(blob));
    img.src = src;
    await img.decode();
  } catch (error) {
    if (!heif) throw error;
    throw Error(
      file.name +
        ": macOS konnte das HEIC-/HEIF-Bild nicht lesen. Die Datei ist möglicherweise beschädigt oder verwendet eine nicht unterstützte Kodierung.",
    );
  }
  const ratio = Math.min(
      1,
      (doc.width * 0.7) / img.naturalWidth,
      (doc.height * 0.7) / img.naturalHeight,
    ),
    asset = uid();
  return {
    src,
    element: item("image", {
      asset,
      w: img.naturalWidth * ratio,
      h: img.naturalHeight * ratio,
    }),
  };
}
export async function pdfResources(
  file: File,
  doc: Doc,
  ask: Ask,
  dropped: boolean,
  displayName=file.name,
  check=()=>{},
): Promise<ImportResult | null> {
  const pdf = await openPDF(file);
  try {
    check();
    const answer =
      dropped && pdf.numPages === 1
        ? { as: "items", pages: "" }
        : await ask(
            "PDF importieren",
            "Importieren",
            [
              {
                name: "pages",
                label: "Seiten (leer für alle)",
                optional: true,
                initial: "",
              },
              {
                name: "as",
                label: "Einfügen als",
                initial: dropped ? "items" : "slides",
                options: [
                  { value: "slides", label: "Neue Folien" },
                  { value: "items", label: "Elemente auf dieser Folie" },
                  { value: "tiles", label: "Visuelle Arbeitsblattbausteine" },
                  { value: "text", label: "PDF-Textbausteine mit Original" },
                ],
              },
            ],
            displayName + " · " + pdf.numPages + " Seiten",
          );
    check();
    if(answer?.as==="tiles"||answer?.as==="text")
      return await worksheetPDFResources(pdf,displayName,answer.pages,doc,answer.as,check);
    return answer
      ? await importPages(
          pdf,
          displayName,
          answer.pages,
          doc,
          answer.as === "items",
          {check},
        )
      : null;
  } finally {
    await pdf.destroy();
  }
}
const imageFormats: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  heic: "image/heic",
  heif: "image/heif",
};
const heifTypes = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);
export const imageAccept = [
  ...Object.values(imageFormats),
  ...heifTypes,
  ".heic",
  ".heif",
]
  .filter((type, index, list) => list.indexOf(type) === index)
  .join(",");
export function imageType(file: Pick<File, "type" | "name">) {
  const mime = file.type.split(";")[0].trim().toLowerCase();
  const extension = file.name.match(/\.([^.]+)$/)?.[1].toLowerCase() ?? "";
  const fromName = Object.hasOwn(imageFormats, extension)
    ? imageFormats[extension]
    : undefined;
  if (heifTypes.has(mime)) return mime;
  if (fromName && heifTypes.has(fromName)) return fromName;
  if (Object.values(imageFormats).includes(mime)) return mime;
  return !mime || mime === "application/octet-stream" ? fromName : undefined;
}
const mediaExtensions = /\.(mp3|m4a|aac|wav|ogg|mp4|m4v|webm|mov)$/i;
export const mediaAccept = ".mp3,.m4a,.aac,.wav,.ogg,.mp4,.m4v,.webm,.mov";
async function probeMedia(file: File) {
  const ext = file.name.split(".").at(-1)!.toLowerCase();
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer()),
    magic = String.fromCharCode(...head);
  const known = ["mp4", "m4a", "m4v", "mov"].includes(ext)
    ? ["ftyp", "moov", "mdat", "wide", "free"].includes(magic.slice(4, 8))
    : ext === "wav"
      ? ["RIFF", "RF64"].includes(magic.slice(0, 4)) &&
        magic.slice(8, 12) === "WAVE"
      : ext === "ogg"
        ? magic.startsWith("OggS")
        : ext === "webm"
          ? magic.startsWith("\x1a\x45\xdf\xa3")
          : magic.startsWith("ID3") ||
            (head[0] === 255 && (head[1] & 224) === 224);
  if (!known)
    throw Error(
      file.name + " hat keinen zur Endung passenden Mediencontainer.",
    );
  const video = document.createElement("video"),
    url = URL.createObjectURL(file);
  video.preload = "auto";
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () => {
        clearTimeout(timeout);
        reject(
          Error(
            file.name +
              " lässt sich nicht dekodieren. Bitte Container und Codec prüfen oder als MP4 (H.264/AAC) bzw. WAV exportieren.",
          ),
        );
      };
      const timeout = setTimeout(fail, 20000);
      video.onerror = fail;
      video.onloadeddata = () => {
        if (!Number.isFinite(video.duration) || video.duration <= 0)
          return fail();
        clearTimeout(timeout);
        resolve();
      };
      video.src = url;
    });
    return {
      video: !!video.videoWidth,
      aspect: video.videoWidth / video.videoHeight,
    };
  } finally {
    video.onerror = null;
    video.onloadeddata = null;
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
function needsFolder(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const d = template.content;
  return [
    ...d.querySelectorAll(
      "script[src],img[src],source[src],link[rel=stylesheet][href],video[src],audio[src],iframe[src]",
    ),
  ].some((el) => {
    const url = el.getAttribute("src") ?? el.getAttribute("href") ?? "";
    return !!url && !/^(data:|blob:|#|https?:|\/\/)/i.test(url);
  });
}
export async function readDrop(
  files: DropFile[],
  doc: Doc,
  ask: Ask,
  pos: { x: number; y: number },
  check = () => {},
  projected = false,
) {
  const result: ImportResult = { media: {}, items: [], slides: [] },
    api = window.folioDesktop?.apps;
  const staged: string[] = [],
    selections: { token: string; entry: string }[] = [];
  const unsupported = files.filter(
    ({ file, directory }) =>
      !directory &&
      !imageType(file) &&
      !mediaExtensions.test(file.name) &&
      !(
        /\.(pdf|html?|zip|mysteryboard|docx|pptx)$/i.test(file.name) || file.type === "application/pdf"
      ),
  );
  const goodnotes=unsupported.find(({file})=>/\.goodnotes$/i.test(file.name));
  if(goodnotes)throw Error(goodnotes.file.name+": In Goodnotes als PDF exportieren (ganze Ordner als PDF-ZIP). Das native Notizformat wird nicht direkt bearbeitet.");
  if(unsupported.some(({file})=>/\.(doc|ppt|pptm|key|pages|numbers|notability)$/i.test(file.name)))throw Error("Dieses native Dokumentformat wird nicht direkt bearbeitet. Bitte als PDF exportieren; DOCX kann auch als Textbausteine importiert werden.");
  if (unsupported.length)
    throw Error(
      "Dieses Dateiformat wird noch nicht unterstützt: " +
        unsupported.map((f) => f.file.name).join(", "),
    );
  try {
    for (const { file, directory } of files) {
      check();
      if(!directory&&/\.zip$/i.test(file.name)){
        const bundle=await readPDFBundle(file,{...doc,media:{...doc.media,...result.media}},check,false,projected);
        if(bundle){Object.assign(result.media,bundle.media);result.slides.push(...bundle.slides);continue;}
      }
      let mystery: Awaited<ReturnType<typeof readMystery>> | undefined;
      if (!directory && /\.mysteryboard$/i.test(file.name)) {
        if (file.size>20_000_000) throw Error("MysteryBoard-Datei ist zu groß.");
        mystery=await readMystery(new Uint8Array(await file.arrayBuffer()));
      } else if (!directory && imageType(file)==="image/png" && file.size<=30_000_000) {
        const payload=mysteryPngPayload(new Uint8Array(await file.arrayBuffer()));
        if (payload && legacyMysteryPayload(payload)) {
          const answer=await ask("Ältere MysteryBoard-Sicherung","Als Bild einfügen",[],
            "Diese PNG enthält keine Kartentexte oder Medien im Arbeitsstand. Ohne passende Originaldatei ist keine editierbare Rekonstruktion möglich.");
          if (!answer) return null;
        } else if (payload) mystery=await readMystery(payload,true);
      }
      if (!directory && /\.pptx$/i.test(file.name)) {
        const chunk=await importPowerPoint(file,doc,ask,check);if(!chunk)return null;
        Object.assign(result.media,chunk.media);result.slides.push(...chunk.slides);
      } else if (!directory && /\.docx$/i.test(file.name)) {
        const chunk=await wordResources(file,doc,check,projected?"Arbeitsblatt":file.name);
        Object.assign(result.media,chunk.media);result.slides.push(...chunk.slides);
      } else if (mystery) {
        if(mystery.omitted && !(await ask("MysteryBoard-Entwurf","Veröffentlichte Karten importieren",[],
          mystery.omitted+" noch nicht veröffentlichte Entwurfskarten werden nicht übernommen.")))return null;
        check();
        const chunk=await mysteryResources(mystery,doc);
        Object.assign(result.media,chunk.media);
        result.slides.push(...chunk.slides);
      } else if (imageType(file)) {
        const { src, element } = await imageResource(file, doc);
        result.media[element.asset!] = src;
        result.items.push(element);
      } else if (!directory && mediaExtensions.test(file.name)) {
        if (!api)
          throw Error(
            "Für den Import eigener Medien bitte die Desktopfassung verwenden.",
          );
        const info = await probeMedia(file);
        check();
        const build = await api.fromFile(file, true);
        if (!build) return null;
        staged.push(build.token);
        const entry = build.pages[0];
        selections.push({ token: build.token, entry });
        const w = info.video
          ? Math.min(doc.width * 0.58, doc.height * 0.64 * info.aspect)
          : Math.min(doc.width, 420);
        result.items.push(
          item(info.video ? "video" : "audio", {
            w,
            h: info.video ? w / info.aspect : 70,
            loop: false,
            app: { id: uid(), rev: build.rev, entry, name: projected?(info.video?"Video":"Audio"):file.name },
          }),
        );
      } else if (
        !directory &&
        (file.type === "application/pdf" || /\.pdf$/i.test(file.name))
      ) {
        const chunk = await pdfResources(
          file,
          { ...doc, media: { ...doc.media, ...result.media } },
          ask,
          true,
          projected?"PDF-Dokument":file.name,
          check,
        );
        if (!chunk) return null;
        Object.assign(result.media, chunk.media);
        result.items.push(...chunk.items);
        result.slides.push(...chunk.slides);
      } else {
        if (!api)
          throw Error(
            "Lokale HTML-Anwendungen und ZIP-Projekte können in der Desktopfassung eingefügt werden.",
          );
        let build;
        if (
          !directory &&
          /\.html?$/i.test(file.name) &&
          needsFolder(await file.text())
        ) {
          if (
            !(await ask(
              "Zugehörigen Projektordner übernehmen?",
              "Ordner wählen",
              [],
              (projected?"HTML-Datei":file.name) + " verweist auf lokale Dateien.",
            ))
          )
            return null;
          build = await api.choose("folder");
        } else build = await api.fromFile(file);
        if (!build) return null;
        staged.push(build.token);
        const entry =
          build.pages.length === 1
            ? build.pages[0]
            : (
                await ask(
                  "HTML-Einstiegspunkt",
                  "Einfügen",
                  [
                    {
                      name: "entry",
                      label: "Startseite",
                      initial:
                        build.pages.find((s) => s === "index.html") ??
                        build.pages[0],
                      options: build.pages.map((value) => ({
                        value,
                        label: projected?"Startseite "+(build.pages.indexOf(value)+1):value,
                      })),
                    },
                  ],
                  projected?"Lokale Anwendung":build.name,
                )
              )?.entry;
        if (!entry) return null;
        selections.push({ token: build.token, entry });
        result.items.push(
          item("app", {
            app: { id: uid(), rev: build.rev, name: projected?"Lokale Anwendung":build.name, entry },
            w: doc.width * 0.55,
            h: doc.height * 0.55,
          }),
        );
      }
    }
    for (const [n, it] of result.items.entries())
      Object.assign(it, {
        x: Math.max(
          0,
          Math.min(doc.width - Math.min(48, it.w), pos.x + n * 16),
        ),
        y: Math.max(
          0,
          Math.min(doc.height - Math.min(48, it.h), pos.y + n * 16),
        ),
      });
    check();
    if (selections.length) await api!.embed(selections);
    return result;
  } finally {
    if (api) await Promise.all(staged.map((token) => api.cancel(token)));
  }
}
