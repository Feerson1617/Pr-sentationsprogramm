import { fitsText } from "./text-layout";
import { fitsMinimum } from "./geometry";
import {
  bounds,
  outerBox,
  scaled,
  dimensionFloor,
  validGeometry,
  geometryLimit,
  snapAxis,
  magnet,
  type Box,
} from "./geometry";
import type { Item } from "./model";

export const grips = {
  nw: [-1, -1],
  n: [0, -1],
  ne: [1, -1],
  e: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  w: [-1, 0],
} as const;
export type Grip = keyof typeof grips;
export type Frame = Box & { rotation: number };
type Point = { x: number; y: number };
export type Guides = {
  x?: number;
  y?: number;
  gaps?: { axis: "x" | "y"; at: number; a: number; b: number }[];
};
export type Changes = Map<string, Partial<Item>>;
export function selectionFrame(items: Item[]): Frame {
  if (items.length === 1) {
    const { x, y, w, h, rotation } = items[0];
    return { x, y, w, h, rotation };
  }
  return { ...bounds(items), rotation: 0 };
}
function rotate(x: number, y: number, degrees: number): Point {
  const rad = (degrees * Math.PI) / 180,
    c = Math.cos(rad),
    s = Math.sin(rad);
  return { x: x * c - y * s, y: x * s + y * c };
}
export function gripPoint(f: Frame, hx: number, hy: number): Point {
  const v = rotate((hx * f.w) / 2, (hy * f.h) / 2, f.rotation);
  return { x: f.x + f.w / 2 + v.x, y: f.y + f.h / 2 + v.y };
}
function proportionalStyle(it: Item, ratio: number): Partial<Item> {
  const { size, strokeWidth } = scaled(it, it, ratio);
  return {
    ...(size !== undefined && it.kind !== "text" && it.kind !== "shape"
      ? { size }
      : {}),
    ...(strokeWidth !== undefined ? { strokeWidth } : {}),
  };
}
// Keep the orthogonal extent of a rotated member when stretching a group.
// A 45-degree rectangle cannot change just one projected axis without shear.
function groupDimensions(it: Item, sx: number, sy: number) {
  if (Math.abs(sx - sy) < 1e-10) return { w: it.w * sx, h: it.h * sy };
  const angle = (it.rotation * Math.PI) / 180,
    c = Math.abs(Math.cos(angle)),
    s = Math.abs(Math.sin(angle)),
    det = c * c - s * s;
  // Project the requested stretch onto the direction that preserves the
  // perpendicular extent. Multiplication by det is continuous through 45°.
  const horizontal = sy === 1;
  const u = horizontal ? c : -s,
    v = horizontal ? -s : c;
  const box = outerBox(it);
  const extent = Math.min(
    horizontal ? box.w : box.h,
    it.w / Math.abs(u),
    it.h / Math.abs(v),
  );
  const step = (horizontal ? sx - 1 : sy - 1) * extent * det;
  const dw = u * step,
    dh = v * step;
  const bound = (n: number, d: number, floor: number) =>
    d < 0 ? (n - floor) / -d : d > 0 ? (geometryLimit - n) / d : Infinity;
  const t = Math.min(
    1,
    bound(it.w, dw, dimensionFloor(it, "w")),
    bound(it.h, dh, dimensionFloor(it, "h")),
  );
  return {
    w: Math.max(dimensionFloor(it, "w"), it.w + dw * t),
    h: Math.max(dimensionFloor(it, "h"), it.h + dh * t),
  };
}
function frameAt(
  items: Item[],
  frame: Frame,
  hx: number,
  hy: number,
  ratio: number,
) {
  const sx = hx ? ratio : 1,
    sy = hy ? ratio : 1,
    anchor = gripPoint(frame, -hx, -hy);
  const offset = rotate(
    (hx * frame.w * sx) / 2,
    (hy * frame.h * sy) / 2,
    frame.rotation,
  );
  const w = frame.w * sx,
    h = frame.h * sy,
    x = anchor.x + offset.x - w / 2,
    y = anchor.y + offset.y - h / 2;
  const changes: Changes = new Map();
  if (items.length === 1) {
    const it = items[0];
    changes.set(it.id, {
      x,
      y,
      w,
      h,
      ...(hx && hy ? proportionalStyle(it, ratio) : {}),
    });
  } else {
    for (const it of items) {
      const size = groupDimensions(it, sx, sy);
      const ix = x + (it.x + it.w / 2 - frame.x) * sx - size.w / 2,
        iy = y + (it.y + it.h / 2 - frame.y) * sy - size.h / 2;
      changes.set(it.id, {
        x: ix,
        y: iy,
        ...size,
        ...(hx && hy ? proportionalStyle(it, ratio) : {}),
      });
    }
    const actual = bounds(
      items.map((it) => ({ ...it, ...changes.get(it.id) })),
    );
    const other = gripPoint({ ...actual, rotation: 0 }, -hx, -hy);
    for (const patch of changes.values()) {
      patch.x! += anchor.x - other.x;
      patch.y! += anchor.y - other.y;
    }
  }
  return changes;
}
export interface SnapScene {
  width: number;
  height: number;
  others: Box[];
  tolerance: number;
  travel?: number;
}
export function resizeSelection(
  items: Item[],
  grip: Grip,
  delta: Point,
  snap?: SnapScene,
) {
  const frame = selectionFrame(items),
    [hx, hy] = grips[grip];
  const vector = rotate(hx * frame.w, hy * frame.h, frame.rotation),
    length = Math.hypot(vector.x, vector.y);
  const min = Math.max(
    0.01 / (hx ? frame.w : Infinity),
    0.01 / (hy ? frame.h : Infinity),
  );
  const max = Math.min(
    ...items.map((it) =>
      Math.min(hx ? 1e6 / it.w : Infinity, hy ? 1e6 / it.h : Infinity),
    ),
  );
  let ratio = Math.max(
    min,
    Math.min(
      max,
      1 + (delta.x * vector.x + delta.y * vector.y) / (length * length),
    ),
  );
  function feasible(value: number) {
    const at = (r: number) => frameAt(items, frame, hx, hy, r);
    const valid = (patches: Changes) =>
      items.every((it) => {
        const obj = { ...it, ...patches.get(it.id) };
        return validGeometry(obj) && fitsMinimum(obj, it) && fitsText(obj, it);
      });
    let changes = at(value);
    if (valid(changes)) return changes;
    let low = 1,
      high = value;
    changes = new Map(
      items.map((it) => [it.id, { x: it.x, y: it.y, w: it.w, h: it.h }]),
    );
    for (let n = 0; n < 54; n++) {
      const mid = (low + high) / 2;
      if (mid === low || mid === high) break;
      const next = at(mid);
      if (valid(next)) {
        low = mid;
        changes = next;
      } else high = mid;
    }
    return changes;
  }
  let changes = feasible(ratio);
  const guides: Guides = {};
  if (snap) {
    const actualPoint = (patches: Changes) =>
      gripPoint(
        selectionFrame(items.map((it) => ({ ...it, ...patches.get(it.id) }))),
        hx,
        hy,
      );
    const point = actualPoint(changes);
    if (snap.travel !== undefined && snap.travel <= snap.tolerance)
      return { changes, guides };
    const probe = 0.001,
      near = actualPoint(feasible(ratio + probe));
    let best = snap.tolerance, change = 0;
    let negative = Infinity, positive = Infinity;
    const matches: { axis: "x" | "y"; line: number }[] = [];
    for (const axis of ["x", "y"] as const) {
      const extent = axis === "x" ? "w" : "h",
        slope = (near[axis] - point[axis]) / probe;
      if (Math.abs(slope) < 1e-6) continue;
      const match = snapAxis(
        point[axis],
        0,
        axis === "x" ? snap.width : snap.height,
        snap.others.map((b) => ({ start: b[axis], size: b[extent] })),
        snap.tolerance * 2,
        true,
        undefined,
        Math.min(snap.width, snap.height) * 0.05,
      );
      if (!match) continue;
      matches.push({ axis, line: match.line });
      const adjustment = match.delta / slope,
        cost = Math.abs(adjustment) * length;
      const competing = (match.opposite / Math.abs(slope)) * length;
      negative = Math.min(negative, adjustment < 0 ? cost : competing);
      positive = Math.min(positive, adjustment > 0 ? cost : competing);
      if (
        cost < best &&
        ratio + adjustment >= min &&
        ratio + adjustment <= max
      ) {
        best = cost;
        change = adjustment * length;
      }
    }
    if (change) {
      ratio += magnet(change, snap.tolerance, change < 0 ? positive : negative, snap.travel) / length;
      changes = feasible(ratio);
    }
    const end = actualPoint(changes);
    for (const { axis, line } of matches)
      if (Math.abs(end[axis] - line) < 0.01) guides[axis] = line;
  }
  return { changes, guides };
}

// A rigid rotation about the common selection centre. All members keep their own dimensions.
export function rotateSelection(items: Item[], degrees: number, snap = true) {
  const f = selectionFrame(items),
    cx = f.x + f.w / 2,
    cy = f.y + f.h / 2,
    raw = f.rotation + degrees,
    nearest = Math.round(raw / 15) * 15;
  const delta =
    (snap && Math.abs(raw - nearest) <= 3 ? nearest : raw) - f.rotation;
  const changes: Changes = new Map();
  for (const it of items) {
    const p = rotate(it.x + it.w / 2 - cx, it.y + it.h / 2 - cy, delta);
    const patch = {
      x: cx + p.x - it.w / 2,
      y: cy + p.y - it.h / 2,
      rotation: ((((it.rotation + delta + 180) % 360) + 360) % 360) - 180,
    };
    if (!validGeometry({ ...it, ...patch }))
      return { changes: new Map() as Changes, delta: 0 };
    changes.set(it.id, patch);
  }
  return { changes, delta };
}
