import { remapChart, syncCharts } from "./chart";
import { remapEnds, syncLines } from "./connectors";
import { constrainGeometry } from "./geometry";
import {
  blank,
  clone,
  documentIds,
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
  for (const sl of result.slides) {
    for (const key of [
      sl.bgAsset,
      ...sl.items.flatMap((it) => [it.asset, it.pdfAsset]),
    ]) {
      if (key && Object.hasOwn(doc.media, key))
        result.media[key] = doc.media[key];
    }
  }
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
    if (sl.bgAsset) sl.bgAsset = media.get(sl.bgAsset);
    sl.order = sl.order?.flatMap((id) => items.get(id) ?? []);
    sl.items = sl.items.filter((it) => !reuse(it));
    for (const it of sl.items) {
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
        it.x = x + it.x * scale;
        it.y = y + it.y * scale;
        it.w *= scale;
        it.h *= scale;
        if (it.size) it.size = Math.min(4096, Math.max(1, it.size * scale));
        if (it.strokeWidth && it.kind !== "ink")
          it.strokeWidth = Math.min(4096, it.strokeWidth * scale);
        constrainGeometry(it, before);
      }
      if (it.group) it.group = groups.get(it.group);
      if (it.asset) it.asset = media.get(it.asset);
      if (it.pdfAsset) it.pdfAsset = media.get(it.pdfAsset);
      remapChart(it, items);
      remapEnds(it, items);
      if (it.targetIds) {
        const [a, b] = it.targetIds.map((id) => items.get(id));
        if (a && b) it.targetIds = [a, b];
        else delete it.targetIds;
      }
    }
  }
  target.slides.splice(at, 0, ...copies);
  syncLines(target);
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
