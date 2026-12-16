import { validLabelStyle } from "./label-style";
import { validChart, syncCharts } from "./chart";
import { validStatisticsSource, syncStatistics } from "./statistics";
import { fitTableFrame } from "./table-layout";
import { validDesign } from "./design";
import { cleanLinks } from "./slide-transfer";
import { validConnection, isLine, syncLines } from "./connectors";
import { validTable } from "./table";
import { fitContentFrame, validGeometry } from "./geometry";
import DOMPurify from "dompurify";
import {validWorkshop} from "./workshop";
import {documentVersion} from "./model";
import type { Doc, Workspace, Folder, Entry, Live } from "./model";
import { validTimerName } from "./timer-caption";
import { validPhasePlan } from "./phase-plan";
import {validValueSquare} from "./value-square";
// Only a single bounded font size is allowed. Never accept arbitrary CSS
// declarations, URLs or layout instructions from pasted HTML or files.
if (DOMPurify.isSupported) DOMPurify.addHook("uponSanitizeAttribute", (node,data)=>{
  if(data.attrName==="style" && (node.nodeName!=="FONT" ||
     !/^font-size: ?(?:[6-9]|[1-9]\d|1[0-5]\d|160)px;?$/i.test(data.attrValue)))
    data.keepAttr=false;
});
export const cleanHTML = (html: string) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "b",
      "strong",
      "i",
      "em",
      "u",
      "s",
      "br",
      "p",
      "div",
      "ul",
      "ol",
      "li",
      "span",
      "font",
    ],
    ALLOWED_ATTR: ["color", "face", "size","style"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
const record = (x: unknown) =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown) => typeof x === "string";
const id = (x: unknown): x is string =>
  typeof x === "string" &&
  x.trim() !== "" &&
  !["__proto__", "prototype", "constructor"].includes(x);
const inRange = (n: unknown, min: number, max: number) =>
  typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
const check = (value: unknown, message: string) => {
  if (!value) throw Error(message);
};
const color = (s: unknown) =>
  typeof s === "string" &&
  /^(#[\da-f]{3,8}|transparent|[a-z]+|rgba?\([\d.,%\s]+\))$/i.test(s) &&
  CSS.supports("color", s);
const allowed = (s: unknown, values: string[]) =>
  s == null || values.includes(String(s));
const optionalRange = (n: unknown, min: number, max: number) =>
  n === undefined || inRange(n, min, max);
// SVG is drawn as an image. Strip active content and external references before
// saving it as well, so portable files cannot transport active markup.
export function cleanMedia(data: string) {
  const prefix =
    /^data:(image\/(?:png|jpeg|webp|svg\+xml)|application\/pdf);base64,/.exec(
      data,
    );
  check(prefix, "Unbekannter Medientyp.");
  const content = data.slice(prefix![0].length);
  check(
    content.length > 0 &&
      content.length % 4 === 0 &&
      !/[^A-Za-z0-9+/=]/.test(content) &&
      (!content.includes("=") ||
        /^={1,2}$/.test(content.slice(content.indexOf("=")))),
    "Ungültige Base64-Mediendaten.",
  );
  const head = atob(content.slice(0, 20));
  const mime = prefix![1];
  if (mime === "image/svg+xml") {
    const xml = new TextDecoder().decode(
      Uint8Array.from(atob(content), (c) => c.charCodeAt(0)),
    );
    const document = new DOMParser().parseFromString(xml, "image/svg+xml");
    check(
      document.documentElement.localName === "svg" &&
        !document.querySelector("parsererror"),
      "Beschädigte SVG-Grafik.",
    );
    const safe = DOMPurify.sanitize(xml, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: [
        "style",
        "image",
        "foreignObject",
        "a",
        "animate",
        "animateTransform",
        "set",
      ],
      FORBID_ATTR: ["style"],
      RETURN_DOM_FRAGMENT: true,
    });
    const svg = safe?.querySelector("svg");
    check(svg, "Ungültige SVG-Grafik.");
    for (const node of [svg!, ...svg!.querySelectorAll("*")])
      for (const attr of [...node.attributes]) {
        if (
          ["href", "xlink:href"].includes(attr.name) &&
          !/^#[\w.-]+$/.test(attr.value)
        )
          node.removeAttribute(attr.name);
        if (
          /url\s*\(/i.test(attr.value) &&
          !/^url\(#[\w.-]+\)$/i.test(attr.value)
        )
          node.removeAttribute(attr.name);
      }
    const bytes = new TextEncoder().encode(
      new XMLSerializer().serializeToString(svg!),
    );
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return prefix![0] + btoa(binary);
  }
  check(
    mime === "image/png"
      ? head.startsWith("\x89PNG\r\n\x1a\n")
      : mime === "image/jpeg"
        ? head.startsWith("\xff\xd8\xff")
        : mime === "image/webp"
          ? head.startsWith("RIFF") && head.slice(8, 12) === "WEBP"
          : head.startsWith("%PDF-"),
    "Ressource und Dateityp stimmen nicht überein.",
  );
  return data;
}
export function readDoc(value: unknown): Doc {
  return checkedDocument(value,false);
}
function checkedDocument(value: unknown, frozen:boolean): Doc {
  const source = value as Doc;
  check(
    source &&
      [1, 2, 3, 4].includes(source.version) &&
      id(source.id) &&
      text(source.name) &&
      record(source.media) &&
      Array.isArray(source.slides) &&
      source.slides.length,
    "Unbekanntes oder beschädigtes Folio-Projekt.",
  );
  const d = {
    ...source,
    media: { ...source.media },
    slides: structuredClone(source.slides),
  };
  // Chromium print and raster backends have finite coordinate precision.
  check(
    inRange(d.width, 1, 32767) && inRange(d.height, 1, 32767),
    "Folienmaße liegen außerhalb des darstellbaren Bereichs.",
  );
  const ids = new Set<string>([d.id]),
    positions = new Map<string, string[]>(),
    globals = new Set<string>(),
    groups = new Map<string, Set<string>>();
  const unique = (s: string) => {
    check(id(s) && !ids.has(s), "Ungültige oder doppelte Objekt-ID.");
    ids.add(s);
  };
  for (const [key, data] of Object.entries(d.media)) {
    unique(key);
    check(text(data), "Ungültige Ressource.");
    if(!frozen) d.media[key] = cleanMedia(data);
  }
  const image = (s: string) =>
    id(s) && Object.hasOwn(d.media, s) && d.media[s].startsWith("data:image/");
  for (const s of d.slides) {
    unique(s.id);
    check(
      text(s.name) && text(s.notes) && color(s.bg) && Array.isArray(s.items),
      "Ungültige Folie.",
    );
    if (s.states !== undefined) {
      check(!frozen && Array.isArray(s.states), "Ungültige oder verschachtelte Zwischenstände.");
      s.states = s.states.map(state=>{
        check(record(state) && !Object.hasOwn(state,"states"),"Ungültiger Zwischenstand.");
        unique(state.id);
        const copy=checkedDocument({...d,template:undefined,slides:[state]},true).slides[0];
        check(!copy.items.some(i=>i.global||i.temporary),"Ein Zwischenstand braucht lokale, dauerhaft verfügbare Elemente.");
        return copy;
      });
    }
    if (s.bgAsset !== undefined)
      check(image(s.bgAsset), "Das Hintergrundbild fehlt.");
    for (const it of s.items) {
      unique(it.id);
      check((it.living===undefined||id(it.living)&&it.living!==it.id&&!it.global&&it.workshop?.mode!=="living")&&(it.statement===undefined||it.statement===true&&it.living&&it.kind==="shape"&&!isLine(it)),"Ungültiger Methodenbezug.");
      check(it.kind==="workshop"?validWorkshop(it.workshop):it.workshop===undefined,"Ungültige Methodenkarten.");
      check(it.kind==="valueSquare"?validValueSquare(it.valueSquare):it.valueSquare===undefined,"Ungültiges Wertequadrat.");
      check(it.valueSource===undefined||(it.kind==="valueLegend"&&id(it.valueSource)&&it.valueSource!==it.id),"Ungültige Wertequadrat-Legende.");
      check(it.phasePlan===undefined||(it.kind==="app"&&it.app?.entry==="arbeitsphasen.html"&&validPhasePlan(it.phasePlan)),"Ungültige Vorbereitung der Arbeitsphasen.");
      check(it.statisticsSource===undefined||(it.kind==="table"&&validStatisticsSource(it.statisticsSource)&&it.statisticsSource.table!==it.id),"Ungültige Auswertungsverknüpfung.");
      check(
        [
          "text",
          "image",
          "shape",
          "timer",
          "app",
          "ink",
          "camera",
          "audio",
          "video",
          "chart",
          "table",
          "workshop","valueSquare","valueLegend",
        ].includes(it.kind),
        "Unbekannter Elementtyp.",
      );
      check(
        validGeometry(it) && inRange(it.opacity, 0, 1),
        "Ungültige Objektgeometrie oder Deckkraft.",
      );
      check(
        typeof it.locked === "boolean" &&
          typeof it.hidden === "boolean" &&
          color(it.color) &&
          color(it.fill),
        "Ungültige Elementeigenschaften.",
      );
      check(
        it.reveal === undefined ||
          (Number.isSafeInteger(it.reveal) &&
            it.reveal >= 0 &&
            it.reveal <= 999),
        "Ungültige Einblendreihenfolge.",
      );
      check(
        it.cover === undefined || typeof it.cover === "boolean",
        "Ungültige Abdeckung.",
      );
      check(it.wallClock === undefined || (it.kind === "timer" && it.wallClock === true),
        "Ungültige Uhrzeit-Anzeige.");
      check(it.timerStyle === undefined || (it.kind === "timer" && validLabelStyle(it.timerStyle)),
        "Ungültiges Format der Timerbeschriftung.");
      check(it.timerName === undefined || (it.kind === "timer" && validTimerName(it.timerName)),
        "Ungültiger Timername.");
      check(it.relationNode===undefined||(typeof it.relationNode==="boolean"&&it.kind==="shape"),
        "Ungültige Wirkungsgefüge-Karte.");
      if (it.labelHeight !== undefined)
        check(
          isLine(it) && inRange(it.labelHeight, 1, 1e6),
          "Ungültige Beschriftungshöhe.",
        );
      if (it.connection !== undefined)
        check(
          isLine(it) && validConnection(it.connection),
          "Ungültige Verbindung.",
        );
      if (it.group !== undefined) {
        check(id(it.group), "Ungültige Gruppe.");
        const owners = groups.get(it.group) ?? new Set<string>();
        if (!it.global) owners.add(s.id);
        groups.set(it.group, owners);
      }
      if (it.global !== undefined)
        check(typeof it.global === "boolean", "Ungültige Folienzuordnung.");
      if (it.global) globals.add(it.id);
      if(it.temporary!==undefined)check(typeof it.temporary==="boolean","Ungültige Werkzeug-Lebensdauer.");
      if (it.kind === "image") {
        check(
          image(it.asset!) &&
            allowed(it.fit, ["contain", "cover", "fill"]) &&
            optionalRange(it.cropZoom, 1, 8) &&
            (!it.cropRect ||
              (record(it.cropRect) &&
                [it.cropRect.x, it.cropRect.y].every((n) =>
                  Number.isFinite(n),
                ) &&
                [it.cropRect.w, it.cropRect.h].every(
                  (n) => Number.isFinite(n) && n > 0,
                ))) &&
            [it.cropX, it.cropY].every((n) => optionalRange(n, 0, 100)),
          "Ungültiges Bild oder fehlende Ressource.",
        );
        check(
          it.pdfAsset !== undefined || it.pdfPage === undefined,
          "PDF-Seite ohne Quelle.",
        );
        if (it.pdfAsset !== undefined)
          check(
            Object.hasOwn(d.media, it.pdfAsset) &&
              d.media[it.pdfAsset].startsWith("data:application/pdf;") &&
              Number.isSafeInteger(it.pdfPage) &&
              it.pdfPage! >= 1,
            "Fehlende PDF-Seite.",
          );
      } else if(it.kind==="workshop"||it.kind==="valueSquare"||it.kind==="valueLegend"){
        check(it.font===undefined||text(it.font),"Ungültige Beschriftung des Wertequadrats.");
      } else if (it.kind === "chart") {
        check(validChart(it.chart), "Ungültige Diagrammdaten.");
      } else if (it.kind === "table") {
        check(
          validTable(it.table) &&
            text(it.font) &&
            optionalRange(it.leading, 0.1, 10) &&
            inRange(it.size, 1, 4096) &&
            inRange(it.weight, 1, 1000) &&
            color(it.stroke) &&
            inRange(it.strokeWidth, 0, 4096) &&
            allowed(it.align, ["left", "center", "right"]),
          "Ungültige Tabelle.",
        );
        fitTableFrame(it);
      } else if (it.kind === "text") {
        check(
          text(it.html) &&
            text(it.font) &&
            optionalRange(it.size, 1, 4096) &&
            optionalRange(it.weight, 1, 1000) &&
            optionalRange(it.leading, 0.1, 10) &&
            allowed(it.align, ["left", "right", "center"]),
          "Ungültige Texteigenschaften.",
        );
        it.html = cleanHTML(it.html!);
      } else if (
        it.kind === "app" ||
        it.kind === "audio" ||
        it.kind === "video"
      ) {
        const a = it.app;
        check(
          a &&
            id(a.id) &&
            /^[a-f0-9]{64}$/.test(a.rev) &&
            text(a.name) &&
            text(a.entry) &&
            (it.kind === "app"
              ? /\.html?$/i.test(a.entry)
              : /^clip\.(mp3|m4a|aac|wav|ogg|mp4|m4v|webm|mov)$/.test(
                  a.entry,
                )) &&
            (it.loop === undefined || typeof it.loop === "boolean") &&
            !/[\\:?#]/.test(a.entry) &&
            a.entry.split("/").every((p) => p && p !== "." && p !== "..") &&
            (!a.preview ||
              /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(
                a.preview,
              )) &&
            (!it.appViewport ||
              (inRange(it.appViewport.w, 1, 100000) &&
                inRange(it.appViewport.h, 1, 100000))) &&
            (it.proportional === undefined ||
              typeof it.proportional === "boolean") &&
            (it.temporary === undefined || typeof it.temporary === "boolean"),
          "Ungültige Anwendungsreferenz.",
        );
      } else if (it.kind === "ink") {
        const ink = it.ink;
        check(
          ink &&
            ["pen", "marker"].includes(ink.tool) &&
            /^#[a-f0-9]{6}$/i.test(it.color) &&
            inRange(ink.width, 0.01, 1e6) &&
            inRange(ink.height, 0.01, 1e6) &&
            inRange(it.strokeWidth, 0.1, 4096) &&
            Array.isArray(ink.points) &&
            ink.points.length > 0 &&
            ink.points.every(
              (p) =>
                Array.isArray(p) &&
                p.length === 2 &&
                inRange(p[0], -0.01, ink.width + 0.01) &&
                inRange(p[1], -0.01, ink.height + 0.01),
            ),
          "Ungültiger Tafelstrich.",
        );
      } else if (it.kind === "camera") {
        const fields = [
          "id",
          "kind",
          "x",
          "y",
          "w",
          "h",
          "rotation",
          "locked",
          "hidden",
          "opacity",
          "color",
          "fill",
          "group",
          "global",
          "link",
          "temporary",
          "reveal",
          "cover",
        ];
        check(
          Object.keys(it).every((k) => fields.includes(k)),
          "Die Dokumentenkamera enthält unbekannte oder flüchtige Daten.",
        );
      } else if (it.kind === "timer") {
        check(
          inRange(it.seconds, 1, 86400) &&
            Number.isInteger(it.seconds) &&
            (it.sound === undefined || typeof it.sound === "boolean"),
          "Ungültige Timerdauer.",
        );
      } else {
        check(
          allowed(it.shape, [
            "rect",
            "round",
            "ellipse",
            "triangle",
            "line",
            "arrow",
          ]) &&
            optionalRange(it.strokeWidth, 0, 4096) &&
            (it.stroke === undefined || color(it.stroke)),
          "Ungültige Form.",
        );
        check(
          (it.html === undefined || text(it.html)) &&
            (it.font === undefined || text(it.font)) &&
            optionalRange(it.size, 1, 4096) &&
            optionalRange(it.weight, 1, 1000) &&
            optionalRange(it.leading, 0.1, 10) &&
            allowed(it.verticalAlign, ["top", "middle", "bottom"]) &&
            allowed(it.align, ["left", "center", "right"]),
          "Ungültige Formbeschriftung.",
        );
        if (it.html !== undefined) it.html = cleanHTML(it.html);
      }
    }
    positions.set(
      s.id,
      s.items.map((it) => it.id),
    );
  }
  for (const [group, owners] of groups)
    check(
      !ids.has(group) && owners.size <= 1,
      "Ungültige folienübergreifende Gruppe oder ID-Kollision.",
    );
  for (const s of d.slides)
    if (s.order !== undefined) {
      const visible = new Set([...positions.get(s.id)!, ...globals]);
      check(
        Array.isArray(s.order) &&
          s.order.every((i) => visible.has(i)) &&
          new Set(s.order).size === s.order.length,
        "Ungültiger Ebenenverweis.",
      );
    }
  cleanLinks(d);
  check(
    d.design === undefined || validDesign(d.design),
    "Ungültige Präsentationsvorgaben.",
  );
  check(
    d.template === undefined ||
      (d.slides.length === 1 &&
        d.template &&
        typeof d.template.category === "string" &&
        d.template.category.length <= 120 &&
        (d.template.method===undefined||["style","full"].includes(d.template.method))),
    "Ungültige Folienvorlage.",
  );
  syncStatistics(d);
  syncCharts(d);
  for (const s of d.slides)
    for (const obj of s.items) if (obj.kind === "chart") fitContentFrame(obj);
  syncLines(d);
  // Drop envelope fields supplied by an external library. A new publication
  // always gets its revision from the storage adapter.
  return {
    version: documentVersion(d),
    ...(d.design ? { design: structuredClone(d.design) } : {}),
    ...(d.template ? { template: { category: d.template.category,...(d.template.method?{method:d.template.method}:{}) } } : {}),
    id: d.id,
    name: d.name,
    width: d.width,
    height: d.height,
    media: d.media,
    slides: d.slides,
  };
}
// Keep only digests and page counts between transactions. Autosave frequently
// sees the same large source PDF after an unrelated text or timer edit.
const decodedResources = new Map<string, number>();
export async function verifiedDoc(
  raw: unknown,
  verified = new Map<string, number>(),
) {
  const d = readDoc(raw);
  for (const data of Object.values(d.media)) {
    if (verified.has(data)) continue;
    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data)),
    );
    const key = Array.from(digest, (n) => n.toString(16).padStart(2, "0")).join(
      "",
    );
    const cached = decodedResources.get(key);
    if (cached !== undefined) {
      verified.set(data, cached);
      continue;
    }
    let pages = 0;
    if (data.startsWith("data:image/")) {
      const img = new Image();
      img.src = data;
      try {
        await img.decode();
      } catch {
        throw Error("Ein eingebettetes Bild lässt sich nicht decodieren.");
      }
    } else {
      const { loadPDF } = await import("./pdf");
      const bytes = Uint8Array.from(
        atob(data.slice(data.indexOf(",") + 1)),
        (c) => c.charCodeAt(0),
      );
      const pdf = await loadPDF(bytes).catch(() => {
        throw Error("Ein eingebettetes PDF lässt sich nicht öffnen.");
      });
      try {
        pages = pdf.numPages;
      } finally {
        await pdf.destroy();
      }
    }
    decodedResources.set(key, pages);
    if (decodedResources.size > 256)
      decodedResources.delete(decodedResources.keys().next().value!);
    verified.set(data, pages);
  }
  for (const sl of d.slides.flatMap(s=>[s,...s.states??[]]))
    for (const obj of sl.items)
      if (obj.pdfAsset)
        check(
          obj.pdfPage! <= verified.get(d.media[obj.pdfAsset])!,
          "PDF-Seitennummer außerhalb der Quelldatei.",
        );
  return d;
}
export async function readWorkspace(
  input: unknown,
  issues: string[],
): Promise<Workspace> {
  const verified = new Map<string, number>();

  const w = input as Workspace;
  check(
    w?.version === 1 && Array.isArray(w.entries) && Array.isArray(w.folders),
    "Bibliotheksmetadaten sind unvollständig.",
  );
  const folders: Folder[] = [],
    entries: Entry[] = [],
    folderIds = new Set<string>(),
    docIds = new Set<string>();
  for (const f of w.folders) {
    if (
      f &&
      id(f.id) &&
      !folderIds.has(f.id) &&
      text(f.name) &&
      text(f.parent)
    ) {
      folders.push({ ...f });
      folderIds.add(f.id);
    } else issues.push("Ungültiger oder doppelter Ordner übergangen.");
  }
  const parents = new Map(folders.map((f) => [f.id, f]));
  const done = new Set<string>();
  for (const f of folders) {
    const seen = new Set<string>();
    let cursor = f;
    while (cursor.parent && !done.has(cursor.id)) {
      seen.add(cursor.id);
      const next = parents.get(cursor.parent);
      if (!next || seen.has(next.id)) {
        issues.push("Ordnerstruktur repariert · " + cursor.name);
        cursor.parent = "";
        break;
      }
      cursor = next;
    }
    for (const k of seen) done.add(k);
  }
  for (const e of w.entries) {
    try {
      const doc = await verifiedDoc(e.doc, verified);
      check(!docIds.has(doc.id), "Doppelte Projekt-ID.");
      docIds.add(doc.id);
      if (e.folder && !folderIds.has(e.folder))
        issues.push(
          doc.name + " · Ordner fehlt. Projekt im Hauptordner verfügbar.",
        );
      entries.push({
        doc,
        folder: folderIds.has(e.folder) ? e.folder : "",
        favorite: e.favorite === true,
        touched: inRange(e.touched, 0, 8640000000000000) ? e.touched : 0,
      });
    } catch (err) {
      issues.push((e?.doc?.name ?? "Unlesbares Projekt") + " · " + String(err));
    }
  }
  let live: Live | null = null;
  if (w.live)
    try {
      const doc = await verifiedDoc(w.live.doc, verified);
      check(
        !doc.template,
        "Eine Folienvorlage kann keine laufende Sitzung sein.",
      );
      check(
        inRange(w.live.index, 0, doc.slides.length - 1) &&
          Number.isInteger(w.live.index) &&
          record(w.live.clocks),
        "Ungültige Sitzung.",
      );
      const timers = new Set(
        doc.slides.flatMap((s) =>
          s.items.filter((it) => it.kind === "timer" && !it.wallClock).map((it) => it.id),
        ),
      );
      const clocks = Object.fromEntries(
        Object.entries(w.live.clocks).filter(
          ([id, c]) =>
            timers.has(id) &&
            c &&
            inRange(c.left, 0, 86400000) &&
            (c.end === null || inRange(c.end, 0, 8640000000000000)) &&
            typeof c.finished === "boolean" &&
            optionalRange(c.span, 0, 86400000),
        ),
      );
      if (!docIds.has(doc.id)) {
        doc.name += " – Sitzungswiederherstellung";
        issues.push(
          "Das Original der lokalen Live-Sitzung fehlt. Eine Arbeitskopie steht zur Wiederherstellung bereit.",
        );
        entries.push({
          doc: structuredClone(doc),
          folder: "",
          favorite: false,
          touched: Date.now(),
        });
      }
      live = {
        doc,
        index: w.live.index,
        clocks,
        ...(Number.isSafeInteger(w.live.step) && inRange(w.live.step, 0, 999)
          ? { step: w.live.step }
          : {}),
      };
    } catch (err) {
      issues.push("Lokale Live-Sitzung · " + String(err));
    }
  return {
    version: 1,
    folders,
    entries,
    active:
      live?.doc.id ??
      (
        entries.find((e) => e.doc.id === w.active && !e.doc.template) ??
        entries.find((e) => !e.doc.template)
      )?.doc.id ??
      "",
    live,
  };
}
