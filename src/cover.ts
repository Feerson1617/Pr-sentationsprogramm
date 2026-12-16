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
export function inheritedProtection(doc: Doc, it: Item): Partial<Item> {
  const byId = new Map(
    doc.slides.flatMap((s) => s.items).map((o) => [o.id, o]),
  );
  const seen = new Set<string>();
  let current: Item | undefined = it;
  let cover = false,
    hidden = false,
    reveal = 0;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    cover ||= !!current.cover;
    hidden ||= !!current.hidden;
    reveal = Math.max(reveal, current.reveal ?? 0);
    const id: string | undefined =
      current.chart?.source?.table ?? current.statisticsSource?.table;
    if (!id) break;
    current = byId.get(id);
    if (!current) {
      hidden = true;
      break;
    }
  }
  return {
    ...(cover ? { cover: true } : {}),
    ...(hidden ? { hidden: true } : {}),
    ...(reveal ? { reveal } : {}),
  };
}
export function hiddenDataSources(
  doc: Doc,
  slide: Slide,
  uncovered: ReadonlySet<string>,
  step = 0,
) {
  const hidden = new Set<string>();
  const dependents = new Map<string, string[]>();
  const known = new Set(doc.slides.flatMap((s) => s.items.map((it) => it.id)));
  for (const owner of doc.slides) {
    for (const it of owner.items) {
      const currentStep = it.global || owner.id === slide.id ? step : 0;
      if (!shownAt(it, currentStep) || concealed(it, uncovered) || it.chart?.sourceMissing)
        hidden.add(it.id);
      const source =
        it.statisticsSource?.table ?? it.chart?.source?.table ?? it.valueSource;
      // Do not announce a concealed answer by its incoming arrow or mark.
      const refs = [
        source,
        it.living,
        ...(it.connection?.ends.map((end) => end.target) ?? []),
        ...(it.targetIds ?? []),
      ];
      for (const ref of refs) {
        if (!ref) continue;
        if (!known.has(ref)) hidden.add(ref);
        const ids = dependents.get(ref) ?? [];
        ids.push(it.id);
        dependents.set(ref, ids);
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
  for (const owner of doc.slides)
    for (const it of owner.items)
      if (it.chart?.sourceMissing) suppressed.add(it.id);
  return suppressed;
}

/** Only currently eligible, still-covered members share a single reveal control.
 * Staggered reveal steps, manually hidden members and mixed older groups retain
 * their own semantics. The last member is the stable frontmost control owner.
 */
export function coverBatches(
  items: Item[],
  uncovered?: ReadonlySet<string>,
  step?: number,
): Item[][] {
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

export function revealIds(
  items: Item[],
  id: string,
  uncovered: readonly string[],
  step: number,
) {
  if (
    id.startsWith("part:") &&
    !uncovered.includes(id) &&
    items.some(
      (it) =>
        shownAt(it, step) &&
        !concealed(it, new Set(uncovered)) &&
        partKeys(it).includes(id),
    )
  )
    return [id];
  return (
    coverBatches(items, new Set(uncovered), step)
      .find((batch) => batch.some((it) => it.id === id))
      ?.map((it) => it.id) ?? []
  );
}

/** A live group is transformed only when all members are currently visible.
 * In the editor retain the established behavior for groups with hidden members. */
export function canTransformSelection(
  items: Item[],
  uncovered?: ReadonlySet<string>,
  step?: number,
) {
  if (!items.length) return false;
  const visible = (it: Item) => shownAt(it, step) && !concealed(it, uncovered);
  return uncovered === undefined ? items.some(visible) : items.every(visible);
}

// Parts use the existing session history. Scope the key to its owning object,
// since duplicated boards intentionally retain their internal card IDs.
export function partKey(
  owner: string,
  kind: "card" | "category" | "life",
  id: string,
) {
  return "part:" + JSON.stringify([owner, kind, id]);
}
export function partKeys(it: Item) {
  return [
    ...(it.workshop?.categories.flatMap((z) =>
      z.cover ? [partKey(it.id, "category", z.id)] : [],
    ) ?? []),
    ...(it.workshop?.cards.flatMap((c) =>
      c.cover ? [partKey(it.id, "card", c.id)] : [],
    ) ?? []),
    ...(it.chart?.life?.covers?.flatMap((id) =>
      id ? [partKey(it.id, "life", id)] : [],
    ) ?? []),
  ];
}
export function visibleBoard(
  owner: string,
  b: NonNullable<Item["workshop"]>,
  shown?: ReadonlySet<string>,
) {
  if (!shown) return b;
  const closed = new Set(
    b.categories
      .filter((z) => z.cover && !shown.has(partKey(owner, "category", z.id)))
      .map((z) => z.id),
  );
  const categories = b.categories.map((z) =>
    closed.has(z.id)
      ? { id: z.id, name: "", color: "#88968f", cover: true }
      : z,
  );
  const cards = b.cards.filter(
    (c) =>
      !(c.category && closed.has(c.category)) &&
      (!c.cover || shown.has(partKey(owner, "card", c.id))),
  );
  return { ...b, cards, categories };
}
export function closedLines(
  owner: string,
  c: NonNullable<Item["chart"]>,
  shown?: ReadonlySet<string>,
) {
  return new Set(
    c.life?.covers?.flatMap((key, k) =>
      key && shown && !shown.has(partKey(owner, "life", key)) ? [k] : [],
    ) ?? [],
  );
}
// Never pass hidden student answers to a comparison, print view or portable export.
export function projectParts(
  it: Item,
  shown: ReadonlySet<string>,
  owner = it.id,
) {
  if (it.workshop) {
    const b = visibleBoard(owner, it.workshop, shown);
    if (b.swot)
      b.swot.terms = b.swot.terms.map((v, i) =>
        b.categories[i].cover && !b.categories[i].name ? "" : v,
      );
    for (const z of b.categories) delete z.cover;
    for (const card of b.cards) delete card.cover;
    it.workshop = b;
  }
  const c = it.chart;
  if (c?.life) {
    const closed = closedLines(owner, c, shown);
    const visible = c.visibleSeries ?? c.data[0].slice(1).map((_, k) => k);
    c.visibleSeries = visible.filter((k) => !closed.has(k));
    for (const [r, row] of c.data.entries())
      for (let k = 1; k < row.length; k++)
        if (!c.visibleSeries.includes(k - 1)) row[k] = r ? "" : "Gruppe " + k;
    delete c.life.covers;
  }
}
