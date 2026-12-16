import { remapChart, syncCharts } from "./chart";
import {remapValueLegend} from "./value-square";
import { remapStatistics, syncStatistics } from "./statistics";
import { remapEnds, syncLines } from "./connectors";
import { bounds, fitsMinimum, constrainGeometry } from "./geometry";
import {
  blank,
  clone,
  documentIds, documentVersion,
  reserveId,
  type Doc,
  type Item,
} from "./model";
import { stackItems } from "./layers";

/** Self-contained slide snapshot. App revisions reference the shared material library. */
export function captureSlides(doc: Doc, ids: string[]): Doc {
  const slides = doc.slides.filter((sl) => ids.includes(sl.id));
  if (!slides.length) throw Error("Keine Folien ausgewählt.");
  const result: Doc = { ...doc, slides: clone(slides), media: {} };
  const owned = new Set(slides.flatMap((sl) => sl.items.map((it) => it.id)));
  for (const [n, sl] of slides.entries()) {
    const stack = stackItems(doc, sl);
    result.slides[n].order = stack.map((it) => it.id);
    for (const it of stack)
      if (!owned.has(it.id)) {
        result.slides[0].items.push(clone(it));
        owned.add(it.id);
      }
  }
  for (const sl of result.slides.flatMap(s=>[s,...s.states??[]])) {
    for (const key of [
      sl.bgAsset,
      ...sl.items.flatMap((it) => [it.asset, it.pdfAsset]),
    ]) {
      if (key && Object.hasOwn(doc.media, key))
        result.media[key] = doc.media[key];
    }
  }
  syncStatistics(result);
  syncCharts(result);
  syncLines(result);
  return result;
}

export function insertSlides(target: Doc, snapshot: Doc, at: number): string[] {
  const media = new Map<string, string>(),
    items = new Map<string, string>(),
    groups = new Map<string, string>();
  const globals = new Set(
    target.slides.flatMap((sl) =>
      sl.items.filter((it) => it.global).map((it) => it.id),
    ),
  );
  const used = documentIds(target);
  for (const [id, data] of Object.entries(snapshot.media)) {
    const key =
      target.media[id] === data && Object.hasOwn(target.media, id)
        ? id
        : reserveId(used, id);
    media.set(id, key);
    target.media[key] = data;
  }
  const reuse = (it: Item) =>
    !snapshot.template &&
    snapshot.id === target.id &&
    it.global &&
    globals.has(it.id);
  for (const sl of snapshot.slides)
    for (const it of sl.items) {
      items.set(it.id, reuse(it) ? it.id : reserveId(used));
      if (it.group && !groups.has(it.group))
        groups.set(it.group, reserveId(used));
    }
  const scale = Math.min(
    target.width / snapshot.width,
    target.height / snapshot.height,
  );
  const x = (target.width - snapshot.width * scale) / 2,
    y = (target.height - snapshot.height * scale) / 2;
  const copies = clone(snapshot.slides);
  const slideIds = new Map(copies.map((sl) => [sl.id, reserveId(used)]));
  const existing = new Set(target.slides.map((sl) => sl.id));
  for (const sl of copies) {
    sl.id = slideIds.get(sl.id)!;
    // A frozen slide owns an independent local namespace. Apply exactly the
    // same geometry, connector and resource remapping as to the working copy.
    if(sl.states) sl.states=sl.states.map(state=>{
      const isolated:Doc={...target,template:undefined,slides:[],media:{}};
      const source:Doc={...snapshot,template:undefined,slides:[state],media:{}};
      if(state.bgAsset)state.bgAsset=media.get(state.bgAsset);
      for(const obj of state.items){
        if(obj.asset)obj.asset=media.get(obj.asset);
        if(obj.pdfAsset)obj.pdfAsset=media.get(obj.pdfAsset);
      }
      for(const key of [state.bgAsset,...state.items.flatMap(o=>[o.asset,o.pdfAsset])])
        if(key)source.media[key]=target.media[key];
      insertSlides(isolated,source,0);
      return isolated.slides[0];
    });
    if (sl.bgAsset) sl.bgAsset = media.get(sl.bgAsset);
    sl.order = sl.order?.flatMap((id) => items.get(id) ?? []);
    sl.items = sl.items.filter((it) => !reuse(it));
    const layout = new Map<string, { ratio: number; cx: number; cy: number }>();
    if (scale < 1) {
      const groups = new Map<string, Item[]>();
      for (const it of sl.items) {
        const key = it.group ?? it.id;
        groups.set(key, [...(groups.get(key) ?? []), it]);
      }
      for (const parts of groups.values()) {
        if (!parts.some((it) => it.kind === "chart")) continue;
        const fits = (ratio: number) =>
          parts.every((it) =>
            fitsMinimum(
              {
                ...it,
                w: it.w * ratio,
                h: it.h * ratio,
                ...(it.strokeWidth
                  ? { strokeWidth: it.strokeWidth * ratio }
                  : {}),
              },
              it,
            ),
          );
        if (fits(scale)) continue;
        let lo = scale,
          hi = 1;
        for (let i = 0; i < 54; i++) {
          const mid = (lo + hi) / 2;
          if (fits(mid)) hi = mid;
          else lo = mid;
        }
        const b = bounds(parts);
        for (const it of parts)
          layout.set(it.id, {
            ratio: hi,
            cx: b.x + b.w / 2,
            cy: b.y + b.h / 2,
          });
      }
    }
    for (const it of sl.items) {
      const transfer = layout.get(it.id);
      if (snapshot.template) delete it.global;
      if (it.link) {
        const to =
          slideIds.get(it.link) ??
          (target.id === snapshot.id && existing.has(it.link)
            ? it.link
            : undefined);
        if (to) it.link = to;
        else delete it.link;
      }
      it.id = items.get(it.id)!;
      if (
        target.width !== snapshot.width ||
        target.height !== snapshot.height
      ) {
        const before = { ...it };
        const ratio = transfer?.ratio ?? scale;
        it.x = x + it.x * ratio + (transfer?.cx ?? 0) * (scale - ratio);
        it.y = y + it.y * ratio + (transfer?.cy ?? 0) * (scale - ratio);
        it.w *= ratio;
        it.h *= ratio;
        if (it.size && it.kind !== "text" && it.kind !== "shape")
          it.size = Math.min(4096, Math.max(1, it.size * ratio));
        if (it.strokeWidth && it.kind !== "ink")
          it.strokeWidth = Math.min(4096, it.strokeWidth * ratio);
        constrainGeometry(it, before);
      }
      if (it.group) it.group = groups.get(it.group);
      if (it.asset) it.asset = media.get(it.asset);
      if (it.pdfAsset) it.pdfAsset = media.get(it.pdfAsset);
      remapChart(it, items);
      remapStatistics(it, items);
      remapValueLegend(it,items);
      remapEnds(it, items);
      if (it.targetIds) {
        const [a, b] = it.targetIds.map((id) => items.get(id));
        if (a && b) it.targetIds = [a, b];
        else delete it.targetIds;
      }
    }
  }
  target.slides.splice(at, 0, ...copies);
  syncStatistics(target);
  syncCharts(target);
  syncLines(target);
  target.version=documentVersion(target);
  return copies.map((sl) => sl.id);
}

export function selectionProject(snapshot: Doc): Doc {
  const result = {
    ...blank(snapshot.name),
    ...(snapshot.design ? { design: clone(snapshot.design) } : {}),
    width: snapshot.width,
    height: snapshot.height,
    slides: [],
  };
  insertSlides(result, snapshot, 0);
  return result;
}

export function moveSlides(doc: Doc, ids: string[], to: number) {
  const parts = doc.slides.filter((sl) => ids.includes(sl.id)),
    rest = doc.slides.filter((sl) => !ids.includes(sl.id));
  rest.splice(Math.max(0, Math.min(to, rest.length)), 0, ...parts);
  doc.slides = rest;
}

export function removeSlides(doc: Doc, ids: string[]) {
  const keep = doc.slides.filter((sl) => !ids.includes(sl.id));
  if (!keep.length) return;
  const inherited = doc.slides
    .filter((sl) => ids.includes(sl.id))
    .flatMap((sl) => sl.items.filter((it) => it.global));
  keep[0].order = stackItems(doc, keep[0]).map((it) => it.id);
  keep[0].items.unshift(...inherited);
  doc.slides = keep;
  cleanLinks(doc);
}

export function cleanLinks(doc: Doc) {
  const valid = new Set(doc.slides.map((sl) => sl.id));
  for (const sl of doc.slides)
    for (const obj of sl.items)
      if (obj.link !== undefined && !valid.has(obj.link)) delete obj.link;
}
export function makeTemplate(
  doc: Doc,
  slideId: string,
  name: string,
  category: string,
): Doc {
  const fresh = selectionProject(captureSlides(doc, [slideId]));
  fresh.name = name.trim().slice(0, 200);
  fresh.template = { category: category.trim().slice(0, 120) };
  for (const it of fresh.slides[0].items) delete it.temporary;
  return fresh;
}
const styleFields = {
  workshop:["opacity"],valueSquare:["font","opacity"],valueLegend:["font","opacity"],
  chart: ["font", "color", "opacity"],
  table: [
    "font",
    "size",
    "weight",
    "color",
    "fill",
    "align",
    "stroke",
    "strokeWidth",
    "opacity",
  ],
  camera: ["opacity"],
  audio: ["opacity"],
  video: ["opacity"],
  ink: ["color", "opacity"],
  text: [
    "font",
    "size",
    "weight",
    "color",
    "fill",
    "align",
    "leading",
    "opacity",
  ],
  shape: [
    "fill",
    "stroke",
    "strokeWidth",
    "opacity",
    "font",
    "size",
    "verticalAlign",
    "leading",
    "weight",
    "color",
    "align",
  ],
  image: ["opacity"],
  timer: ["color", "opacity"],
  app: ["opacity"],
} as const;
export function captureFormat(it: Item) {
  return {
    kind: it.kind,
    values: Object.fromEntries(
      styleFields[it.kind].map((key) => [key, it[key]]),
    ),
  };
}
export function applyFormat(
  target: Item,
  format: ReturnType<typeof captureFormat>,
) {
  if (target.kind !== format.kind || target.locked) return;
  Object.assign(target, format.values);
}
