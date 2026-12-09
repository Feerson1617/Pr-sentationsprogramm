import { item, uid, type Doc, type Item, type Slide } from "./model";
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
  const src = cleanMedia(
      await dataUrl(
        type && type !== file.type ? file.slice(0, file.size, type) : file,
      ),
    ),
    img = new Image();
  img.src = src;
  await img.decode();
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
): Promise<ImportResult | null> {
  const pdf = await openPDF(file);
  try {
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
                ],
              },
            ],
            file.name + " · " + pdf.numPages + " Seiten",
          );
    return answer
      ? await importPages(
          pdf,
          file.name,
          answer.pages,
          doc,
          answer.as === "items",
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
};
function imageType(file: File) {
  if (Object.values(imageFormats).includes(file.type)) return file.type;
  if (file.type && file.type !== "application/octet-stream") return undefined;
  return imageFormats[file.name.split(".").at(-1)?.toLowerCase() ?? ""];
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
) {
  const result: ImportResult = { media: {}, items: [], slides: [] },
    api = window.folioDesktop?.apps;
  const staged: string[] = [],
    selections: { token: string; entry: string }[] = [];
  const unsupported = files.filter(
    ({ file, directory }) =>
      !directory &&
      !imageType(file) &&
      !(
        /\.(pdf|html?|zip)$/i.test(file.name) || file.type === "application/pdf"
      ),
  );
  if (unsupported.length)
    throw Error(
      "Dieses Dateiformat wird noch nicht unterstützt: " +
        unsupported.map((f) => f.file.name).join(", "),
    );
  try {
    for (const { file, directory } of files) {
      if (imageType(file)) {
        const { src, element } = await imageResource(file, doc);
        result.media[element.asset!] = src;
        result.items.push(element);
      } else if (
        !directory &&
        (file.type === "application/pdf" || /\.pdf$/i.test(file.name))
      ) {
        const chunk = await pdfResources(
          file,
          { ...doc, media: { ...doc.media, ...result.media } },
          ask,
          true,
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
              file.name + " verweist auf lokale Dateien.",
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
                        label: value,
                      })),
                    },
                  ],
                  build.name,
                )
              )?.entry;
        if (!entry) return null;
        selections.push({ token: build.token, entry });
        result.items.push(
          item("app", {
            app: { id: uid(), rev: build.rev, name: build.name, entry },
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
