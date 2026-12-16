import { lifeCount, lifePrint } from "./life-lines";
import { stackItems } from "./layers";
import { slide, type Doc, type Item } from "./model";
import {
  batches,
  workshopLayout,
  workshopSize,
  type Workshop,
} from "./workshop";

// The PDF compositor splits slides around original PDF pages and marker ink.
// Pass geometry across that boundary without painting the target twice.
const printLinks = new WeakMap<Item, Item[]>();
export function printLayers(doc: Doc, slices: Doc["slides"]) {
  const all = new Map(
    doc.slides.flatMap((s) => s.items.map((i) => [i.id, i] as const)),
  );
  return slices.map((sl) => ({
    ...sl,
    items: sl.items.map((it) => {
      const copy = { ...it, global: false };
      if (it.connection?.ends[1].mark) {
        const refs = it.connection.ends.flatMap((e) =>
          e.target && all.has(e.target) ? [all.get(e.target)!] : [],
        );
        printLinks.set(copy, refs);
      }
      return copy;
    }),
  }));
}
export function addPrintTargets(items: Item[], targets: Map<string, Item>) {
  for (const obj of items)
    for (const ref of printLinks.get(obj) ?? [])
      if (!targets.has(ref.id)) targets.set(ref.id, ref);
}
// Only print copies have a view number. Never serialize it into the lesson.
export const printViews = new WeakMap<
  Workshop,
  { page: number; batch: number }
>();
export function methodPages(source: Doc, requested: number[]) {
  const doc = { ...source, slides: [...source.slides] },
    pages: number[] = [];
  for (const i of requested) {
    pages.push(i);
    for (const it of stackItems(source, source.slides[i])) {
      if (it.chart?.life && !it.hidden)
        for (let page = 1; page < lifeCount(it.chart); page++) {
          const extra = slide("Lebenslinien"),
            chart = { ...it.chart };
          lifePrint.set(chart, page);
          extra.items = [{ ...it, global: false, chart }];
          pages.push(doc.slides.push(extra) - 1);
        }
      const b = it.workshop;
      if (!b || it.hidden) continue;
      const { w, h, big } = workshopSize(it.w, it.h, b);
      if (!big) continue;
      for (let batch = 0; batch < batches(b).count; batch++) {
        const n = Math.max(
          ...workshopLayout(b, w, h, batch).pageCount.values(),
        );
        for (let j = batch ? 0 : 1; j < n; j++) {
          const workshop = { ...b };
          printViews.set(workshop, { page: j, batch });
          const extra = slide(b.title);
          extra.items = [{ ...it, global: false, workshop }];
          pages.push(doc.slides.push(extra) - 1);
        }
      }
    }
  }
  if (
    doc.slides.length > source.slides.length &&
    source.slides.some((s) => s.items.some((i) => i.global))
  ) {
    for (const [i, s] of source.slides.entries())
      doc.slides[i] = {
        ...s,
        items: stackItems(source, s).map((it) => ({ ...it, global: false })),
      };
  }
  return { doc, pages };
}
