import { item, placeItem, type Doc, type Item, type Slide } from "./model";
import { workshop } from "./workshop";
import { local, world, resolveLine } from "./connectors";
import { makeMark, markBox } from "./references";
import { stackItems } from "./layers";

export type LivingAction = "whole" | "single" | "statement" | "tray" | "clear";
export type Binding = {
  source: string;
  target: string;
  start: { x: number; y: number };
  end: { x: number; y: number };
  image?: { w: number; h: number };
};
export function livingDock(d: Doc, legend = false) {
  return item("workshop", {
    x: d.width * 0.025,
    y: d.height * 0.035,
    w: legend ? 274 : 330,
    h: legend ? 157 : 176,
    workshop: workshop(legend ? "key" : "living"),
  });
}
export function adopt(d: Doc, sl: Slide, ids: string[], owner?: string) {
  const dock = owner
    ? sl.items.find((i) => i.id === owner && i.workshop?.mode === "living")
    : placeItem(livingDock(d), sl, d);
  if (!dock || dock.locked) return;
  const chosen = sl.items.filter(
    (i) =>
      ids.includes(i.id) &&
      !i.global &&
      !i.living &&
      i.workshop?.mode !== "living",
  );
  if (!chosen.length || chosen.length !== ids.length) return;
  if (!owner) sl.items.push(dock);
  for (const it of chosen) it.living = dock.id;
  return dock;
}
export function statement(d: Doc, sl: Slide, dock: Item, existing?: Item) {
  const card =
    existing ??
    item("shape", {
      shape: "round",
      html: "Aussage",
      size: 23,
      w: Math.min(316, dock.w),
      h: 76,
      fill: "#edf5ed",
      stroke: "#397658",
      strokeWidth: 3,
      living: dock.id,
      statement: true,
    });
  const others = stackItems(d, sl).filter(
    (it) => !it.hidden && it.id !== card.id,
  );
  const x = Math.min(
    d.width - card.w,
    Math.max(0, dock.x + (dock.w - card.w) / 2),
  );
  for (let y = dock.y + dock.h + 10; y + card.h < d.height; y += card.h + 9) {
    if (
      others.every(
        (i) =>
          i.x + i.w < x ||
          i.x > x + card.w ||
          i.y + i.h < y ||
          i.y > y + card.h,
      )
    ) {
      Object.assign(card, { x, y });
      return card;
    }
  }
  return placeItem(card, { ...sl, items: others }, d);
}
export function detach(sl: Slide, id: string) {
  sl.items = sl.items.filter(
    (it) =>
      !(it.connection?.ends[1].mark && it.connection.ends[0].target === id),
  );
}
export function attach(d: Doc, sl: Slide, binding: Binding) {
  const { start, end, image } = binding;
  const items = stackItems(d, sl),
    map = new Map(items.map((i) => [i.id, i]));
  const from = map.get(binding.source),
    to = map.get(binding.target);
  if (
    !from?.statement ||
    from.locked ||
    !from.living ||
    !to ||
    to.id === from.id ||
    to.global ||
    to.workshop?.mode === "living" ||
    (to.living && to.living !== from.living)
  )
    return;
  const mark = makeMark(to, local(to, start), local(to, end), image);
  const box = markBox(to, mark);
  if (!box) return;
  const anchor = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const p = local(from, world(to, anchor)),
    dx = p.x - 0.5,
    dy = p.y - 0.5,
    f = 0.5 / Math.max(1e-8, Math.abs(dx), Math.abs(dy));
  const edge = item("shape", {
    shape: "arrow",
    living: from.living,
    stroke: from.stroke ?? "#397658",
    strokeWidth: 3,
    connection: {
      route: "straight",
      head: "end",
      ends: [
        {
          x: 0,
          y: 0,
          target: from.id,
          anchor: { x: 0.5 + dx * f, y: 0.5 + dy * f },
        },
        { x: 1, y: 1, target: to.id, anchor, mark },
      ],
    },
  });
  detach(sl, from.id);
  for (const it of sl.items)
    if (it === to || (to.group && it.group === to.group))
      it.living = from.living;
  sl.items.push(resolveLine(edge, map));
  return edge.id;
}
