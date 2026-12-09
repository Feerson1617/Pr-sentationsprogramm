import { item, type Item, type Slide, type Doc } from "./model";
import { stackItems } from "./layers";
export type Point = [number, number];
export type BoardTool = "select" | "pen" | "marker" | "eraser" | "laser";
export interface Ink {
  tool: "pen" | "marker";
  width: number;
  height: number;
  points: Point[];
}
export function linePath(points: Point[]) {
  if (!points.length) return "";
  const [x, y] = points[0];
  return (
    "M" +
    x +
    " " +
    y +
    (points.length === 1
      ? "l0.001 0"
      : points
          .slice(1)
          .map(([a, b]) => "L" + a + " " + b)
          .join(""))
  );
}
export function strokeItem(
  points: Point[],
  tool: Ink["tool"],
  color: string,
  width: number,
) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const [x, y] of points) {
    left = Math.min(x, left);
    right = Math.max(x, right);
    top = Math.min(y, top);
    bottom = Math.max(y, bottom);
  }
  const x = left - width / 2,
    y = top - width / 2,
    w = right - left + width,
    h = bottom - top + width;
  return item("ink", {
    x,
    y,
    w,
    h,
    color,
    strokeWidth: width,
    ink: {
      tool,
      width: w,
      height: h,
      points: points.map(([a, b]) => [a - x, b - y]),
    },
  });
}
// Pastel source plus darken blending keeps overlapping marker passes legible.
export function inkColor(color: string, marker: boolean) {
  if (!marker) return color;
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(174 + (parseInt(color.slice(i, i + 2), 16) * 81) / 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
function segDistance(a: Point, b: Point, p: Point) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(
      0,
      Math.min(
        1,
        ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
}
function cross(a: Point, b: Point, p: Point) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
export function eraseHit(it: Item, start: Point, end: Point, radius: number) {
  const ink = it.ink;
  if (it.kind !== "ink" || it.locked || it.hidden || !ink) return false;
  const a = (-it.rotation * Math.PI) / 180,
    cos = Math.cos(a),
    sin = Math.sin(a);
  const local = ([px, py]: Point): Point => {
    const x = px - it.x - it.w / 2,
      y = py - it.y - it.h / 2;
    return [it.w / 2 + x * cos - y * sin, it.h / 2 + x * sin + y * cos];
  };
  const p = local(start),
    q = local(end),
    sx = it.w / ink.width,
    sy = it.h / ink.height;
  const reach = radius + ((it.strokeWidth ?? 1) * Math.max(sx, sy)) / 2;
  if (
    Math.max(p[0], q[0]) < -reach ||
    Math.min(p[0], q[0]) > it.w + reach ||
    Math.max(p[1], q[1]) < -reach ||
    Math.min(p[1], q[1]) > it.h + reach
  )
    return false;
  let prev: Point = [ink.points[0][0] * sx, ink.points[0][1] * sy];
  for (const [x, y] of ink.points) {
    const curr: Point = [x * sx, y * sy];
    if (
      (cross(prev, curr, p) * cross(prev, curr, q) < 0 &&
        cross(p, q, prev) * cross(p, q, curr) < 0) ||
      Math.min(
        segDistance(prev, curr, p),
        segDistance(prev, curr, q),
        segDistance(p, q, curr),
        segDistance(p, q, prev),
      ) <= reach
    )
      return true;
    prev = curr;
  }
  return false;
}
export function steps(doc: Doc, slide: Slide) {
  return [
    ...new Set(
      stackItems(doc, slide)
        .filter((i) => !i.hidden && i.reveal)
        .map((i) => i.reveal!),
    ),
  ].sort((a, b) => a - b);
}
export function navigateStep(
  doc: Doc,
  index: number,
  step: number,
  direction: number,
) {
  const order = steps(doc, doc.slides[index]);
  if (direction > 0) {
    const next = order.find((n) => n > step);
    if (next !== undefined) return { index, step: next };
    return index + 1 < doc.slides.length
      ? { index: index + 1, step: 0 }
      : { index, step };
  }
  if (step > 0)
    return { index, step: order.filter((n) => n < step).at(-1) ?? 0 };
  return index > 0
    ? { index: index - 1, step: steps(doc, doc.slides[index - 1]).at(-1) ?? 0 }
    : { index, step };
}
