import type { Item } from "./model";

/** Cover is session-local; editor, exported material and saved source stay intact. */
export function concealed(it: Item, uncovered?: ReadonlySet<string>) {
  return uncovered !== undefined && !!it.cover && !uncovered.has(it.id);
}

export function shownAt(it: Item, step?: number) {
  return !it.hidden && (step === undefined || (it.reveal ?? 0) <= step);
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
