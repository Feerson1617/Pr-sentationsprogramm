import type { Item } from "./model";
import { imageView, type CropRect } from "./image-crop";
type XY = { x: number; y: number };
export type Mark = { start: XY; end: XY; image?: { w: number; h: number } };
const unit = (t: number) => Math.max(0, Math.min(1, t));
export function makeMark(
  it: Item,
  start: XY,
  end: XY,
  image?: { w: number; h: number },
): Mark {
  const view = image && imageView(it, image.w, image.h);
  const normalize = ({ x, y }: XY) =>
    view
      ? { x: view.x + unit(x) * view.w, y: view.y + unit(y) * view.h }
      : { x: unit(x), y: unit(y) };
  return { start: normalize(start), end: normalize(end), image };
}
export function markBox(it: Item, mark: Mark): CropRect | undefined {
  const { image, start, end } = mark;
  const view = image && imageView(it, image.w, image.h);
  const project = ({ x, y }: XY) =>
    view ? { x: (x - view.x) / view.w, y: (y - view.y) / view.h } : { x, y };
  const a = project(start),
    b = project(end);
  const x = Math.max(0, Math.min(a.x, b.x)),
    y = Math.max(0, Math.min(a.y, b.y));
  const w = Math.min(1, Math.max(a.x, b.x)) - x,
    h = Math.min(1, Math.max(a.y, b.y)) - y;
  if (w < -1e-8 || h < -1e-8) return;
  return { x: unit(x), y: unit(y), w: unit(w), h: unit(h) };
}
export function validMark(m: Mark) {
  return (
    m &&
    [m.start, m.end].every(
      (p) =>
        p && [p.x, p.y].every((n) => Number.isFinite(n) && Math.abs(n) < 1e8),
    ) &&
    (m.image === undefined ||
      (m.image &&
        [m.image.w, m.image.h].every(
          (n) => Number.isInteger(n) && n > 0 && n <= 1e6,
        )))
  );
}
