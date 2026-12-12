import type { Doc, Item, Slide } from "./model";
export const layerCommands = {
  forward: "Eine Ebene nach vorne",
  backward: "Eine Ebene nach hinten",
  front: "Ganz nach vorne",
  back: "Ganz nach hinten",
} as const;
export type LayerCommand = keyof typeof layerCommands;
export function stackItems(doc: Doc, slide: Slide): Item[] {
  const inherited = doc.slides
    .filter((s) => s.id !== slide.id)
    .flatMap((s) => s.items.filter((it) => it.global));
  const items = [...inherited, ...slide.items];
  if (!slide.order?.length) return items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const result: Item[] = [];
  for (const id of slide.order) {
    const obj = byId.get(id);
    if (obj) {
      result.push(obj);
      byId.delete(id);
    }
  }
  return [...result, ...byId.values()];
}
/** Last item paints on top. A selection crosses one unselected neighbour per step. */
export function reorder(
  items: Item[],
  ids: Set<string>,
  cmd: LayerCommand,
): Item[] {
  const group = items.filter((i) => ids.has(i.id) && !i.locked),
    moved = new Set(group);
  const rest = items.filter((i) => !moved.has(i));
  if (cmd === "front") return [...rest, ...group];
  if (cmd === "back") return [...group, ...rest];
  const out = [...items];
  const step = cmd === "forward" ? 1 : -1;
  for (
    let i = step === 1 ? out.length - 2 : 1;
    i >= 0 && i < out.length;
    i -= step
  ) {
    const j = i + step;
    if (j >= 0 && j < out.length && moved.has(out[i]) && !moved.has(out[j]))
      [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function setLayer(
  doc: Doc,
  slide: Slide,
  ids: Set<string>,
  cmd: LayerCommand,
) {
  const next = reorder(stackItems(doc, slide), ids, cmd);
  const local = new Set(slide.items);
  slide.items = next.filter((i) => local.has(i));
  slide.order = next.map((i) => i.id);
}
