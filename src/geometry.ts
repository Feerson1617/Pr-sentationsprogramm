import { chartMinWidth, chartMinHeight } from "./chart";
import { frameFloor, fitTableFrame } from "./table-layout";
import type { Item } from "./model";
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const geometryLimit = 1e6;
export const smallestDimension = 0.01;
export function validGeometry(it: Box & { rotation: number }) {
  return (
    [it.x, it.y, it.rotation].every(
      (n) => Number.isFinite(n) && Math.abs(n) <= geometryLimit,
    ) &&
    [it.w, it.h].every(
      (n) => Number.isFinite(n) && n >= smallestDimension && n <= geometryLimit,
    )
  );
}
export function dimensionFloor(it: Item, axis: "w" | "h") {
  if(it.workshop)return Math.min(it[axis],["key","living"].includes(it.workshop.mode)?axis==="w"?175:70:axis==="w"?440:245);
  if (it.kind === "chart")
    return axis === "w" ? chartMinWidth : chartMinHeight(it.chart, it.w);
  if (it.kind === "table" && it.table)
    return frameFloor(it, axis === "w" ? "cols" : "rows");
  return Math.min(it[axis], it.kind === "timer" ? 104 : 1);
}
export function fitsMinimum(it: Item, before: Item = it) {
  return (["w", "h"] as const).every(
    (axis) =>
      it[axis] >=
      dimensionFloor(
        it.kind === "table" || it.kind === "chart" ? it : before,
        axis,
      ),
  );
}
export function fitContentFrame(it: Item) {
  if (it.kind === "chart") {
    it.w = Math.max(it.w, dimensionFloor(it, "w"));
    it.h = Math.max(it.h, dimensionFloor(it, "h"));
  } else fitTableFrame(it);
}
export function limited(
  value: number,
  min: number,
  max: number,
  fallback: number,
) {
  return Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;
}
export function limitTranslation(items: Item[], dx: number, dy: number) {
  let left = -Infinity,
    right = Infinity,
    top = -Infinity,
    bottom = Infinity;
  for (const it of items) {
    left = Math.max(left, -geometryLimit - it.x);
    right = Math.min(right, geometryLimit - it.x);
    top = Math.max(top, -geometryLimit - it.y);
    bottom = Math.min(bottom, geometryLimit - it.y);
  }
  return { x: limited(dx, left, right, 0), y: limited(dy, top, bottom, 0) };
}
export function constrainGeometry(it: Item, before: Item = it) {
  for (const axis of ["x", "y", "rotation"] as const)
    it[axis] = limited(
      it[axis],
      -geometryLimit,
      geometryLimit,
      Number.isFinite(before[axis]) ? before[axis] : 0,
    );
  for (const axis of ["w", "h"] as const) {
    const floor = Math.max(
      smallestDimension,
      (it.kind === "table" || it.kind === "chart"
        ? smallestDimension
        : dimensionFloor(before, axis)) || smallestDimension,
    );
    it[axis] = limited(
      it[axis],
      floor,
      geometryLimit,
      Number.isFinite(before[axis]) ? before[axis] : floor,
    );
  }
  fitContentFrame(it);
}
export function outerBox(it: Item): Box {
  const r = (it.rotation * Math.PI) / 180,
    c = Math.abs(Math.cos(r)),
    s = Math.abs(Math.sin(r)),
    w = it.w * c + it.h * s,
    h = it.w * s + it.h * c;
  return { x: it.x + (it.w - w) / 2, y: it.y + (it.h - h) / 2, w, h };
}
export function bounds(items: Item[]): Box {
  const boxes = items.map(outerBox);
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const b of boxes) {
    x = Math.min(x, b.x);
    y = Math.min(y, b.y);
    right = Math.max(right, b.x + b.w);
    bottom = Math.max(bottom, b.y + b.h);
  }
  return { x, y, w: right - x, h: bottom - y };
}
export function scaled(it: Item, box: Box, ratio: number) {
  return {
    x: box.x + (it.x - box.x) * ratio,
    y: box.y + (it.y - box.y) * ratio,
    w: it.w * ratio,
    h: it.h * ratio,
    ...(it.size ? { size: Math.min(4096, Math.max(1, it.size * ratio)) } : {}),
    ...((it.kind === "shape" || it.kind === "table") && it.strokeWidth
      ? { strokeWidth: Math.min(4096, it.strokeWidth * ratio) }
      : {}),
  };
}
export function fitRatio(items: Item[], value: number) {
  return Math.max(
    ...items.map((it) => Math.max(0.01 / it.w, 0.01 / it.h)),
    Math.min(value, ...items.map((it) => Math.min(1e6 / it.w, 1e6 / it.h))),
  );
}
export function overlaps(a: Box, b: Box) {
  return (
    a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y
  );
}
// Ease to zero at the outer boundary and halfway between competing
// guides. Otherwise crossing their midpoint jumps from one to the other.
export function magnet(delta: number, tolerance: number, opposite = Infinity, travel = Infinity) {
  const d = Math.abs(delta);
  const limit = Math.max(0, Math.min(tolerance - d, (opposite - d) / 2, travel - tolerance));
  // Subpixel noise from the pointer and the DOM must not hide an exact guide.
  return d <= limit + tolerance * 0.0001 && d < tolerance ? delta : Math.sign(delta) * limit;
}
export function snapAxis(
  pos: number,
  size: number,
  extent: number,
  others: { start: number; size: number }[],
  threshold: number,
  resize = false,
  neighbors = others,
  inset = extent * 0.05,
) {
  let negative = Infinity, positive = Infinity;
  let best = threshold,
    result:
      { line: number; delta: number; gaps?: [number, number][] } | undefined;
  const match = (line: number, edge: number, gaps?: [number, number][]) => {
    const delta = line - edge;
    // Reserve the slide edge for a flush fit. Filter the destination,
    // not the moving pointer, so a nearby centre cannot pull it off again.
    if (!resize && line !== 0 && line !== extent &&
        (Math.abs(pos + delta) < threshold ||
         Math.abs(pos + size + delta - extent) < threshold)) return;
    if (delta < 0) negative = Math.min(negative, -delta);
    if (delta > 0) positive = Math.min(positive, delta);
    if (Math.abs(delta) < best) {
      best = Math.abs(delta);
      result = gaps ? { line, delta, gaps } : { line, delta };
    }
  };
  const edges = resize ? [pos + size] : [pos, pos + size / 2, pos + size];
  const align = (line: number) => edges.forEach((e) => match(line, e));
  [0, extent / 2, extent].forEach(align);
  for (const line of [inset, extent - inset])
    for (const e of resize ? [pos + size] : [pos, pos + size]) match(line, e);
  for (const o of others)
    [o.start, o.start + o.size / 2, o.start + o.size].forEach(align);
  if (!resize) {
    const sorted = [
      ...neighbors,
      { start: inset, size: 0 },
      { start: extent - inset, size: 0 },
    ].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1],
        b = sorted[i],
        left = a.start + a.size,
        gap = b.start - left;
      if (gap <= 0) continue;
      if (!a.size && !b.size) continue;
      if (gap > size) {
        const x = left + (gap - size) / 2;
        match(x, pos, [
          [left, x],
          [x + size, b.start],
        ]);
      }
      const end = b.start + b.size;
      if (b.size && end + gap + size <= (sorted[i + 1]?.start ?? Infinity))
        match(end + gap, pos, [
          [left, b.start],
          [end, end + gap],
        ]);
      const prev = sorted[i - 2];
      if (
        a.size &&
        a.start - gap - size >= (prev ? prev.start + prev.size : -Infinity)
      )
        match(a.start - gap, pos + size, [
          [a.start - gap, a.start],
          [left, b.start],
        ]);
    }
  }
  if (result) return { ...result, opposite: result.delta < 0 ? positive : negative };
}
export function slidePoint(
  clientX: number,
  clientY: number,
  r: { left: number; top: number; width: number; height: number },
  w: number,
  h: number,
) {
  return {
    x: ((clientX - r.left) * w) / r.width,
    y: ((clientY - r.top) * h) / r.height,
  };
}

export function outsideSlide(it: Item, width: number, height: number) {
  const box = outerBox(it),
    tolerance = 0.01;
  return (
    box.x < -tolerance ||
    box.y < -tolerance ||
    box.x + box.w > width + tolerance ||
    box.y + box.h > height + tolerance
  );
}
