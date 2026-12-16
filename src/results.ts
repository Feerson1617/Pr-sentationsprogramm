import {
  copyItems,
  documentVersion,
  slide,
  blank,
  type Doc,
  type Item,
  type Slide,
  type ResultSlide,
} from "./model";
import { stackItems } from "./layers";
import {
  captureSlides,
  insertSlides,
  selectionProject,
} from "./slide-transfer";
import { concealed, shownAt, hiddenDataSources, projectParts } from "./cover";
import { syncLines } from "./connectors";

export function nextResultName(sl: Slide) {
  const used = new Set(sl.states?.map((s) => s.name));
  let i = 1;
  while (used.has("Zwischenstand " + i)) i++;
  return "Zwischenstand " + i;
}
const targets = (it: Item) =>
  [
    it.living,
    it.chart?.source?.table,
    it.statisticsSource?.table,
    it.valueSource,
    ...(it.targetIds ?? []),
    ...(it.connection?.ends.map((e) => e.target) ?? []),
  ].filter((v): v is string => !!v);

// Expand the chosen material through its references, within this slide only.
// A second, unconnected living method stays independent.
function related(items: Item[], selected: string[]) {
  if (!selected.length) return items;
  const graph = new Map<string, string[]>(),
    groups = new Map<string, string>();
  for (const it of items) {
    const links = targets(it);
    if (it.group) {
      const first = groups.get(it.group);
      if (first) links.push(first);
      else groups.set(it.group, it.id);
    }
    for (const to of links) {
      for (const [a, b] of [
        [it.id, to],
        [to, it.id],
      ]) {
        if (!graph.has(a)) graph.set(a, []);
        graph.get(a)!.push(b);
      }
    }
  }
  const ids = new Set(selected);
  for (const id of ids) for (const next of graph.get(id) ?? []) ids.add(next);
  return items.filter((it) => ids.has(it.id));
}

export function visibleResult(
  doc: Doc,
  sl: Slide,
  selection: string[] = [],
  shown: ReadonlySet<string> = new Set(),
  step?: number,
): ResultSlide {
  const suppressed = hiddenDataSources(doc, sl, shown, step ?? Infinity);
  const eligible = stackItems(doc, sl).filter(
    (o) =>
      !o.temporary &&
      !suppressed.has(o.id) &&
      shownAt(o, step) &&
      !concealed(o, shown),
  );
  const available = new Set(eligible.map((o) => o.id));
  // A detached arrow, a derived result or a mark must never reveal a concealed source.
  const visible = eligible.filter(
    (o) =>
      !o.chart?.sourceMissing && targets(o).every((id) => available.has(id)),
  );
  const result = {
    ...slide(nextResultName(sl)),
    bg: sl.bg,
    bgAsset: selection.length ? undefined : sl.bgAsset,
  };
  const included = related(visible, selection);
  result.items = copyItems(included, 0, new Set(), false);
  for (const [index, it] of result.items.entries()) {
    projectParts(it, shown, included[index].id);
    delete it.global;
    delete it.reveal;
    delete it.cover;
  }
  return result;
}

export function resultDocument(doc: Doc, states: ResultSlide[]) {
  const result = {
    ...blank("Unterrichtsergebnisse"),
    width: doc.width,
    height: doc.height,
    slides: [] as Slide[],
  };
  for (const state of states) {
    const one = captureSlides(
      { ...doc, slides: [state], template: undefined },
      [state.id],
    );
    insertSlides(result, one, result.slides.length);
  }
  return result;
}

export type MethodMode = "style" | "full";
export function templateItems(doc: Doc, sl: Slide, selected: string[], mode: MethodMode) {
  let source = related(
    stackItems(doc, sl).filter((o) => !o.temporary),
    selected,
  );
  if (mode === "style") {
    const nodes = new Set(
      source.filter((o) => o.relationNode).map((o) => o.id),
    );
    source = source.filter(
      (o) =>
        o.workshop ||
        o.valueSquare ||
        o.valueSource ||
        o.table?.ratings ||
        o.chart?.life ||
        o.relationNode ||
        o.connection?.ends.every((e) => e.target && nodes.has(e.target)),
    );
  }
  return source;
}

// Build a fresh document before collecting media. A design must never retain
// the lesson's original files, exercise answers, notes or earlier snapshots.
export function methodTemplate(
  doc: Doc,
  sl: Slide,
  selected: string[],
  name: string,
  mode: MethodMode,
): Doc {
  const part = slide("Methode");
  part.bg = sl.bg;
  const source = templateItems(doc,sl,selected,mode);
  part.items = copyItems(source, 0, new Set(), false);
  const hidden = new Set(part.items.filter(o=>o.hidden||o.cover||o.reveal).map(o=>o.id));
  for (const it of part.items) {
    delete it.global;
    if (mode === "full") continue;
    // Keep only the original role names and visibly fixed teacher labels.
    // A filled-in node may be a learner's answer, even when it is formatted.
    const fixedLabel = (it.relationNode || it.connection) && it.locked;
    const role = it.relationNode && ["Ursache", "Wirkung", "Weitere Folge", "Neue Karte"].includes(it.html ?? "");
    if ((!fixedLabel && !role) || hidden.has(it.id) || targets(it).some(id=>hidden.has(id))) delete it.html;
    delete it.asset;
    delete it.pdfAsset;
    delete it.pdfPage;
    delete it.cover;
    delete it.reveal;
    delete it.statisticsSource;
    if (it.workshop) {
      const b = it.workshop;
      if (b.cards.length)
        b.preset = { color: b.cards[0].color, style: { ...b.cards[0].style } };
      b.cards = [];
    }
    if (it.table) {
      it.table.cells.forEach((row, r) =>
        row.forEach((cell, c) => {
          if ((r && c) || cell.rating) cell.text = "";
          delete cell.rating;
        }),
      );
    }
    if (it.valueSquare) {
      it.valueSquare.positions = [];
      it.valueSquare.next = 1;
    }
    if (it.chart?.life) {
      for (const [i, row] of it.chart.data.entries()) {
        for (let j = 1; j < row.length; j++) row[j] = i ? "" : "Gruppe " + j;
      }
      delete it.chart.visibleSeries;
      delete it.chart.life.covers;
    }
  }
  if (!part.items.length)
    throw Error("Bitte zuerst eine Methode oder ihren Bereich auswählen.");
  const result = selectionProject(
    captureSlides({ ...doc, template: undefined, slides: [part] }, [part.id]),
  );
  result.name = name.trim().slice(0, 200);
  result.template = { category: "Methoden", method: mode };
  result.version = documentVersion(result);
  return result;
}

export function applyMethod(
  doc: Doc,
  snapshot: Doc,
  index: number,
  onSlide: boolean,
) {
  const at = index + 1;
  insertSlides(doc, snapshot, at);
  if (onSlide) {
    const [created] = doc.slides.splice(at, 1);
    const target = doc.slides[index];
    target.order = [
      ...stackItems(doc, target).map((it) => it.id),
      ...created.items.map((it) => it.id),
    ];
    target.items.push(...created.items);
    syncLines(doc);
  }
}
