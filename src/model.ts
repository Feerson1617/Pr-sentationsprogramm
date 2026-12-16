import {fonts} from "./fonts";
export {fonts};
import { emptyChart, remapChart, type Chart } from "./chart";
import { stackItems } from "./layers";
import { fitContentFrame, outerBox } from "./geometry";
import { remapEnds, syncLines, type Connector } from "./connectors";
import { makeTable, type TableData } from "./table";
import { remapStatistics, type StatisticsSource } from "./statistics";
import { limitTranslation } from "./geometry";
import type { AppRef } from "./app-types";
import type { PhasePlan } from "./phase-plan";
import {emptyValueSquare,remapValueLegend,type ValueSquare} from "./value-square";
import type { Ink } from "./board";
export type Mode = "editor" | "live";
export type Kind =
  | "text"
  | "shape"
  | "image"
  | "timer"
  | "app"
  | "ink"
  | "camera"
  | "audio"
  | "video"
  | "chart"
  | "table"
  | "valueSquare"
  | "workshop"
  | "valueLegend";
export type Shape =
  "rect" | "round" | "ellipse" | "triangle" | "line" | "arrow";
export interface Item {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  locked: boolean;
  hidden: boolean;
  opacity: number;
  link?: string;
  group?: string;
  ink?: Ink;
  cover?: boolean;
  reveal?: number;
  app?: AppRef;
  phasePlan?: PhasePlan;
  loop?: boolean;
  chart?: Chart;
  table?: TableData;
  statisticsSource?: StatisticsSource;
  living?:string;
  statement?:boolean;
  workshop?:import("./workshop").Workshop;
  valueSquare?:ValueSquare;
  valueSource?:string;
  temporary?: boolean;
  proportional?: boolean;
  appViewport?: { w: number; h: number };
  html?: string;
  font?: string;
  size?: number;
  weight?: number;
  color: string;
  fill: string;
  align?: "left" | "center" | "right";
  verticalAlign?: "top" | "middle" | "bottom";
  leading?: number;
  shape?: Shape;
  stroke?: string;
  strokeWidth?: number;
  asset?: string;
  pdfAsset?: string;
  pdfPage?: number;
  fit?: "contain" | "cover" | "fill";
  labelHeight?: number;
  relationNode?: boolean;
  cropRect?: import("./image-crop").CropRect;
  cropZoom?: number;
  cropX?: number;
  cropY?: number;
  seconds?: number;
  wallClock?: true;
  timerName?: string;
  timerStyle?: import("./label-style").LabelStyle;
  global?: boolean;
  sound?: boolean;
  connection?: Connector;
  targetIds?: [string, string];
}
export type ResultSlide = Omit<Slide, 'states'>;
export interface Slide {
  states?: ResultSlide[];
  id: string;
  name: string;
  bg: string;
  bgAsset?: string;
  order?: string[];
  notes: string;
  items: Item[];
}
export interface Doc {
  design?: import("./design").Design;
  template?: { category: string; method?: 'style'|'full' };
  version: 1 | 2 | 3 | 4;
  id: string;
  name: string;
  width: number;
  height: number;
  slides: Slide[];
  media: Record<string, string>;
}
// Do not label new method data as a revision that older readers understand.
export function documentVersion(doc:Doc):2|3|4 {
  if(doc.version===4 || doc.template?.method || doc.slides.some(sl=>sl.states?.length || sl.items.some(it=>
    it.chart?.life?.covers || it.workshop && (it.workshop.midpoint!==undefined||it.workshop.arrangement==='swot'||it.workshop.arrangement==='venn'||it.workshop.preset || it.workshop.cards.some(c=>c.cover) || it.workshop.categories.some(g=>g.cover))
  )))return 4;
  return doc.version===3 || doc.slides.some(sl=>sl.items.some(it=>
    !!it.table?.ratings||!!it.chart?.life||!!it.workshop||!!it.living||it.connection?.ends.some(e=>!!e.mark)||it.connection?.route==="curve"||!!it.connection?.effect
  )) ? 3 : 2;
}
export interface Clock {
  left: number;
  end: number | null;
  finished: boolean;
  span?: number;
}
export interface Live {
  step?: number;
  doc: Doc;
  index: number;
  clocks: Record<string, Clock>;
}
export interface Entry {
  deferred?: { key: string; count: number; preview: string };
  doc: Doc;
  folder: string;
  favorite: boolean;
  touched: number;
}
export interface Folder {
  id: string;
  name: string;
  parent: string;
}
export interface Workspace {
  version: 1;
  entries: Entry[];
  folders: Folder[];
  active: string;
  live: Live | null;
}
export const uid = () => crypto.randomUUID();
export const clone = <T>(v: T): T => structuredClone(v);
export function item(kind: Kind, props: Partial<Item> = {}): Item {
  const base: Item = {
    id: uid(),
    kind,
    x: 120,
    y: 150,
    w: 400,
    h: 96,
    rotation: 0,
    locked: false,
    hidden: false,
    opacity: 1,
    color: "#252821",
    fill: "transparent",
  };
  const spec: Partial<Item> =
    kind === "valueSquare"?{w:760,h:610,font:fonts[0],valueSquare:emptyValueSquare()}:
    kind === "valueLegend"?{w:260,h:84,font:fonts[0]}:
    kind === "chart"
      ? { w: 520, h: 320, font: fonts[0], chart: emptyChart("line") }
      : kind === "table"
        ? {
            w: 570,
            h: 240,
            size: 26,
            font: fonts[0],
            weight: 400,
            align: "left",
            stroke: "#68816e",
            strokeWidth: 2,
            fill: "#ffffff",
            table: makeTable(3, 3),
          }
        : kind === "text"
          ? {
              html: "Neuer Text",
              h: 150,
              size: 30,
              font: fonts[0],
              leading: 1.15,
              weight: 400,
            }
          : kind === "camera"
            ? { w: 480, h: 320 }
            : kind === "timer"
              ? { w: 240, h: 250, color: "#ae532f", seconds: 300 }
              : kind === "shape"
                ? {
                    w: 260,
                    h: 160,
                    shape: "rect",
                    size: 30,
                    font: fonts[0],
                    weight: 400,
                    align: "center",
                    fill: "#cf7955",
                    stroke: "#93462c",
                    strokeWidth: 0,
                  }
                : { w: 420, h: 320, fit: "contain" };
  const obj = { ...base, ...spec, ...props };
  fitContentFrame(obj);
  return obj;
}
export function slide(name = "Neue Folie"): Slide {
  return { id: uid(), name, bg: "#faf7ef", notes: "", items: [] };
}
export function blank(name = "Neue Präsentation"): Doc {
  return {
    version: 2,
    id: uid(),
    name,
    width: 1280,
    height: 720,
    media: {},
    slides: [slide("Titelfolie")],
  };
}
export function documentIds(doc: Doc) {
  const used = new Set([doc.id, ...Object.keys(doc.media)]);
  for (const sl of doc.slides) {
    used.add(sl.id);
    for (const result of sl.states??[])used.add(result.id);
    for (const obj of sl.items) {
      used.add(obj.id);
      if (obj.group) used.add(obj.group);
    }
  }
  return used;
}
export function reserveId(used: Set<string>, preferred?: string) {
  let value = preferred ?? uid();
  while (used.has(value)) value = uid();
  used.add(value);
  return value;
}
export function copyItems(
  items: Item[],
  offset = 0,
  used = new Set<string>(),
  keepExternalTargets = true,
): Item[] {
  const shift = limitTranslation(items, offset, offset);
  const ids = new Map(items.map((it) => [it.id, reserveId(used)]));
  const groups = new Map<string, string>();
  return items.map((it) => {
    if (it.group && !groups.has(it.group))
      groups.set(it.group, reserveId(used));
    const copy = clone(it);
    if (!keepExternalTargets) delete copy.link;
    remapChart(copy, ids, keepExternalTargets);
    remapStatistics(copy, ids, keepExternalTargets);
    remapValueLegend(copy,ids,keepExternalTargets);
    remapEnds(copy, ids, keepExternalTargets);
    if (copy.targetIds) {
      const [a, b] = copy.targetIds.map(
        (k) => ids.get(k) ?? (keepExternalTargets ? k : undefined),
      );
      if (a && b) copy.targetIds = [a, b];
      else delete copy.targetIds;
    }
    return {
      ...copy,
      id: ids.get(it.id)!,
      x: it.x + shift.x,
      y: it.y + shift.y,
      group: it.group ? groups.get(it.group) : undefined,
    };
  });
}
export function startLive(w: Workspace, index: number): Workspace {
  if (w.live) return w;
  return {
    ...w,
    live: {
      doc: clone(w.entries.find((e) => e.doc.id === w.active)!.doc),
      index,
      clocks: {},
    },
  };
}
/** Session-only widgets are not part of the lesson saved after presentation. */
export function persistableLiveDoc(source:Doc):Doc {
  const temporary = new Set(
    source.slides.flatMap((s) =>
      s.items
        .filter((it) => (it.kind === "app" || it.kind === "timer") && it.temporary)
        .map((it) => it.id),
    ),
  );
  if(!temporary.size)return source;
  const doc=clone(source);
  for(const s of doc.slides){
    s.items=s.items.filter(it=>!temporary.has(it.id));
    if(s.order)s.order=s.order.filter(id=>!temporary.has(id));
  }
  syncLines(doc);
  return doc;
}
/** Only call at an explicit exit request, not during every timer tick.
 * A missing original is deliberately considered changed (never silently discard). */
export function liveChanges(w:Workspace):{changed:boolean;slides:number;details:string}{
  if(!w.live)return {changed:false,slides:0,details:""};
  const original=w.entries.find(e=>e.doc.id===w.live!.doc.id);
  if(!original||original.deferred)return {changed:true,slides:0,details:"Unterrichtsfassung prüfen"};
  const doc=persistableLiveDoc(w.live.doc),before=original.doc;
  // Layer order is a presentation property, not the physical representation
  // of the array. Compare effective stacking, including inherited elements.
  const canonicalSlide=(document:Doc,sl:Slide)=>{
    const {order:ignored,items,...rest}=sl;
    const stack=stackItems(document,sl).map(it=>it.id);
    // Local item ordering is redundant once the effective stack is known.
    return {...rest,items:[...items].sort((a,b)=>a.id.localeCompare(b.id)),stack};
  };
  const previous = new Map(before.slides.map(s => [s.id, canonicalSlide(before,s)]));
  let changedSlides = 0;
  for (const [index, slide] of doc.slides.entries()) {
    if (before.slides[index]?.id !== slide.id || JSON.stringify(previous.get(slide.id)) !== JSON.stringify(canonicalSlide(doc,slide)))
      changedSlides++;
    previous.delete(slide.id);
  }
  const slides = changedSlides + previous.size;
  if (slides) return {changed:true, slides, details:slides + (slides === 1 ? " Folie wurde geändert" : " Folien wurden geändert")};
  // Comparing the asset strings directly avoids serializing the entire media library at exit.
  const {media, slides: _slides, ...metadata} = doc;
  const {media: oldMedia, slides: _oldSlides, ...oldMetadata} = before;
  const assets = Object.keys(media);
  const changed = JSON.stringify(metadata) !== JSON.stringify(oldMetadata) ||
    assets.length !== Object.keys(oldMedia).length || assets.some(key => media[key] !== oldMedia[key]);
  return {changed, slides:0, details:changed ? "Die Unterrichtsfassung wurde verändert" : ""};
}
export function endLive(
  w: Workspace,
  decision: "apply" | "discard" | "copy",
  name?: string,
): Workspace {
  if (!w.live) return w;
  if (decision === "discard") return { ...w, live: null };
  const doc=persistableLiveDoc(w.live.doc),original=w.entries.find(e=>e.doc.id===doc.id)!;
  if (decision === "apply")
    return {
      ...w,
      live: null,
      entries: w.entries.map((e) =>
        e === original ? { ...e, doc, touched: Date.now() } : e,
      ),
    };
  const copy = {
    ...doc,
    id: reserveId(documentIds(doc)),
    name: name?.trim() || doc.name + " – Unterrichtsfassung",
  };
  return {
    ...w,
    live: null,
    active: copy.id,
    entries: [
      ...w.entries,
      {
        doc: copy,
        folder: original.folder,
        favorite: false,
        touched: Date.now(),
      },
    ],
  };
}
export function remaining(c: Clock | undefined, seconds: number, now: number) {
  return Math.max(
    0,
    c ? (c.end === null ? c.left : c.end - now) : seconds * 1000,
  );
}
export function clockAction(
  c: Clock | undefined,
  seconds: number,
  now: number,
  action: "toggle" | "reset" | "adjust",
  delta = 0,
): Clock {
  const left = remaining(c, seconds, now);
  if (action === "reset")
    return { left: seconds * 1000, end: null, finished: false };
  if (action === "adjust") {
    const next = Math.min(86400000, Math.max(0, left + delta * 1000));
    return {
      left: next,
      span:
        left === 0
          ? next
          : Math.min(
              86400000,
              Math.max(next, (c?.span ?? seconds * 1000) + next - left),
            ),
      end: c?.end != null && left > 0 && next > 0 ? now + next : null,
      finished: next === 0,
    };
  }
  if (left === 0) return { left: 0, end: null, finished: true };
  return {
    left,
    span: c?.span,
    end: c?.end != null ? null : now + left,
    finished: false,
  };
}
export function formatTime(ms: number) {
  const s = Math.ceil(ms / 1000);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
export function descendants(folders: Folder[], id: string) {
  const result = new Set([id]);
  for (let i = 0; i < folders.length; i++)
    for (const f of folders) if (result.has(f.parent)) result.add(f.id);
  return result;
}
export function slideNumbers(value: string, total: number): number[] {
  if (!value.trim()) return Array.from({ length: total }, (_, i) => i);
  const found = new Set<number>();
  for (const part of value.split(",")) {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
    if (!m) throw Error("Bitte Seiten wie 1, 3-5 eingeben.");
    const a = Number(m[1]),
      b = Number(m[2] ?? m[1]);
    if (a < 1 || b < a || b > total)
      throw Error("Die Seitenauswahl liegt außerhalb des Dokuments.");
    for (let i = a; i <= b; i++) found.add(i - 1);
  }
  return [...found].sort((a, b) => a - b);
}

/** Find a free starting position before inserting a tool on a populated slide. */
/** Prefer a free region; if the slide is crowded, choose the least covered
 * legal position without shrinking the new object or moving existing work. */
export function placeItem(obj: Item, s: Slide, d: Doc): Item {
  const margin=24;
  if(obj.w>d.width||obj.h>d.height)return obj;
  const obstacles=stackItems(d,s).filter(it=>it.id!==obj.id&&!it.hidden).map(outerBox);
  const xMax=d.width-obj.w,yMax=d.height-obj.h;
  const xs=[obj.x,margin,0,xMax,...obstacles.flatMap(b=>[b.x+b.w+margin,b.x-obj.w-margin])];
  const ys=[obj.y,margin,0,yMax,...obstacles.flatMap(b=>[b.y+b.h+margin,b.y-obj.h-margin])];
  const xClamp=(n:number)=>Math.max(0,Math.min(xMax,n)),yClamp=(n:number)=>Math.max(0,Math.min(yMax,n));
  const candidates=(values:number[],clamp:(v:number)=>number,origin:number,max:number)=>[...new Set(values.map(clamp))].sort((a,b)=>Math.abs(a-origin)-Math.abs(b-origin)).slice(0,36).concat(Array.from({length:7},(_,i)=>max*i/6));
  let best={x:xClamp(obj.x),y:yClamp(obj.y)},cost=Infinity;
  for(const x of candidates(xs,xClamp,obj.x,xMax))for(const y of candidates(ys,yClamp,obj.y,yMax)){
    const overlap=obstacles.reduce((n,b)=>n+Math.max(0,Math.min(x+obj.w+margin/2,b.x+b.w+margin/2)-Math.max(x-margin/2,b.x-margin/2))*Math.max(0,Math.min(y+obj.h+margin/2,b.y+b.h+margin/2)-Math.max(y-margin/2,b.y-margin/2)),0);
    const score=overlap*10+Math.hypot(x-obj.x,y-obj.y);
    if(score<cost){best={x,y};cost=score;}
    if(overlap===0&&x===obj.x&&y===obj.y)return obj;
  }
  return {...obj,...best};
}

export function duplicateFolder(
  w: Workspace,
  id: string,
  name: string,
): Workspace {
  const source = w.folders.find((f) => f.id === id);
  if (!source) return w;
  const ids = new Map([...descendants(w.folders, id)].map((k) => [k, uid()]));
  const folders = w.folders
    .filter((f) => ids.has(f.id))
    .map((f) => ({
      ...f,
      id: ids.get(f.id)!,
      parent: ids.get(f.parent) ?? f.parent,
      name: f.id === id ? name : f.name,
    }));
  const entries = w.entries
    .filter((e) => ids.has(e.folder))
    .map((e) => ({
      ...e,
      folder: ids.get(e.folder)!,
      doc: { ...clone(e.doc), id: reserveId(documentIds(e.doc)) },
      touched: Date.now(),
    }));
  return {
    ...w,
    folders: [...w.folders, ...folders],
    entries: [...w.entries, ...entries],
  };
}
