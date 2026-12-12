import type { Doc, Item, Slide } from "./model";

/** Cover is session-local; editor, exported material and saved source stay intact. */
export function concealed(it: Item, uncovered?: ReadonlySet<string>) {
  return uncovered !== undefined && !!it.cover && !uncovered.has(it.id);
}

export function shownAt(it: Item, step?: number) {
  return !it.hidden && (step === undefined || (it.reveal ?? 0) <= step);
}

/** Derived values may be projected only after their source is visible. A reveal
 * step on another slide does not advance when the current slide advances. */
/** Visibility to be retained when an explicit snapshot is created.
 * Walk the complete dependency chain, not only the immediate source. */
export function inheritedProtection(doc:Doc,it:Item):Partial<Item>{
  const byId=new Map(doc.slides.flatMap(s=>s.items).map(o=>[o.id,o]));
  const seen=new Set<string>();
  let current:Item|undefined=it;
  let cover=false,hidden=false,reveal=0;
  while(current&&!seen.has(current.id)){
    seen.add(current.id);cover||=!!current.cover;hidden||=!!current.hidden;
    reveal=Math.max(reveal,current.reveal??0);
    const id:string|undefined=current.chart?.source?.table??current.statisticsSource?.table;
    if(!id)break;
    current=byId.get(id);
    if(!current){hidden=true;break;}
  }
  return {...(cover?{cover:true}:{}),...(hidden?{hidden:true}:{}),...(reveal?{reveal}: {})};
}
export function hiddenDataSources(doc: Doc, slide: Slide, uncovered: ReadonlySet<string>, step = 0) {
  const hidden = new Set<string>();
  const dependents = new Map<string, string[]>();
  const known=new Set(doc.slides.flatMap(s=>s.items.map(it=>it.id)));
  for (const owner of doc.slides) {
    for (const it of owner.items) {
      const currentStep = it.global || owner.id === slide.id ? step : 0;
      if (!shownAt(it, currentStep) || concealed(it, uncovered)) hidden.add(it.id);
      const source = it.statisticsSource?.table ?? it.chart?.source?.table ?? it.valueSource;
      if (source) {
        if(!known.has(source))hidden.add(source);
        const ids = dependents.get(source) ?? [];
        ids.push(it.id);
        dependents.set(source, ids);
      }
    }
  }
  const suppressed = new Set<string>();
  for (const id of hidden) {
    for (const dependent of dependents.get(id) ?? []) {
      suppressed.add(dependent);
      hidden.add(dependent);
    }
  }
  return suppressed;
}

/** Only currently eligible, still-covered members share a single reveal control.
 * Staggered reveal steps, manually hidden members and mixed older groups retain
 * their own semantics. The last member is the stable frontmost control owner.
 */
export function coverBatches(items: Item[], uncovered?: ReadonlySet<string>, step?: number): Item[][] {
  if (uncovered === undefined) return [];
  const batches = new Map<string, Item[]>();
  for (const it of items) {
    if (!shownAt(it, step) || !concealed(it, uncovered)) continue;
    const key = it.group ? "group:" + it.group : "item:" + it.id;
    const batch = batches.get(key);
    if (batch) batch.push(it);
    else batches.set(key, [it]);
  }
  return [...batches.values()];
}

export function revealIds(items: Item[], id: string, uncovered: readonly string[], step: number) {
  return coverBatches(items, new Set(uncovered), step)
    .find(batch => batch.some(it => it.id === id))?.map(it => it.id) ?? [];
}

/** A live group is transformed only when all members are currently visible.
 * In the editor retain the established behavior for groups with hidden members. */
export function canTransformSelection(items: Item[], uncovered?: ReadonlySet<string>, step?: number) {
  if (!items.length) return false;
  const visible = (it: Item) => shownAt(it, step) && !concealed(it, uncovered);
  return uncovered === undefined ? items.some(visible) : items.every(visible);
}
