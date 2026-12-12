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
// Exact Euclidean distance to an axis-aligned ellipse. The closest point
// outside the ellipse has a unique nonnegative Lagrange multiplier.
function ellipseHit(x: number, y: number, rx: number, ry: number, r: number) {
  x = Math.abs(x);
  y = Math.abs(y);
  if (x > rx + r || y > ry + r) return false;
  if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) return true;
  const a = rx * rx,
    b = ry * ry;
  let low = 0,
    high = Math.hypot(rx * x, ry * y);
  for (let i = 0; i < 48; i++) {
    const k = (low + high) / 2;
    if (((rx * x) / (k + a)) ** 2 + ((ry * y) / (k + b)) ** 2 > 1) low = k;
    else high = k;
  }
  return (
    Math.hypot((x * high) / (a + high), (y * high) / (b + high)) <= r + 1e-8
  );
}
// A stretched round stroke segment is an ellipse swept along a line.
// Its boundary consists of two parallel tangents and elliptical end caps.
function capsuleHit(
  a: Point,
  b: Point,
  p: Point,
  rx: number,
  ry: number,
  r: number,
) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy),
    x = p[0] - a[0],
    y = p[1] - a[1];
  if (len) {
    const nx = -dy / len,
      ny = dx / len,
      d = x * nx + y * ny,
      h = Math.hypot(rx * nx, ry * ny);
    if (Math.abs(d) > h + r + 1e-8) return false;
    const side = Math.sign(d),
      tx = x - (side * rx * rx * nx) / h,
      ty = y - (side * ry * ry * ny) / h;
    const along = (tx * dx + ty * dy) / len;
    if (along >= 0 && along <= len) return true;
  }
  return (
    ellipseHit(x, y, rx, ry, r) ||
    ellipseHit(p[0] - b[0], p[1] - b[1], rx, ry, r)
  );
}
function cross(a: Point, b: Point, p: Point) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
export function eraseHit(it: Item, start: Point, end: Point, radius: number) {
  const ink = it.ink;
  if (it.kind !== "ink" || it.locked || it.hidden || it.opacity === 0 || !ink)
    return false;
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
  const rx = ((it.strokeWidth ?? 1) * sx) / 2,
    ry = ((it.strokeWidth ?? 1) * sy) / 2;
  const reach = radius;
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
      capsuleHit(prev, curr, p, rx, ry, radius) ||
      capsuleHit(prev, curr, q, rx, ry, radius) ||
      capsuleHit(p, q, prev, rx, ry, radius) ||
      capsuleHit(p, q, curr, rx, ry, radius)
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
export function presentationKey(key: string) {
  switch (key.toLowerCase()) {
    case ".":
    case "b":
      return "blackout";
    case "t":
      return "tools";
    case " ":
    case "pagedown":
    case "arrowright":
      return "next";
    case "pageup":
    case "arrowleft":
      return "previous";
  }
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
