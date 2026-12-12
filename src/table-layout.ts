// Measurements are slide coordinates, independent of editor zoom and device pixels.
import type { Item } from "./model";
export type Axis = "rows" | "cols";
export const cellMinimum = { cols: 28, rows: 20 } as const;
export function frameFloor(it: Item, axis: Axis) {
  const n = it.table![axis].length;
  return n * cellMinimum[axis] + (n + 1) * (it.strokeWidth ?? 0);
}
export function fitTableFrame(it: Item) {
  if (it.kind !== "table" || !it.table) return;
  it.w = Math.max(it.w, frameFloor(it, "cols"));
  it.h = Math.max(it.h, frameFloor(it, "rows"));
}
// A defensive fallback for detached/legacy frames. The editable document uses fitTableFrame.
export const effectiveGap = (length: number, n: number, gap: number) =>
  Math.max(0, Math.min(gap, (length - Math.min(length, n)) / (n + 1)));
export function gridTracks(
  weights: number[],
  length: number,
  requestedGap: number,
  min = 0,
) {
  const n = weights.length,
    gap = effectiveGap(length, n, requestedGap),
    space = Math.max(0, length - gap * (n + 1));
  const floor = Math.min(min, space / n),
    widths = Array<number>(n).fill(0);
  let left = space,
    total = weights.reduce((a, b) => a + b, 0);
  // Freeze short tracks at their minimum and share the remaining area by weight.
  for (const i of Array.from(weights.keys()).sort(
    (a, b) => weights[a] - weights[b],
  )) {
    if ((weights[i] * left) / total >= floor) break;
    widths[i] = floor;
    left -= floor;
    total -= weights[i];
  }
  let pos = gap;
  return weights.map((w, i) => {
    const width = widths[i] || (total > 0 ? (w * left) / total : floor),
      start = pos;
    pos += width + gap;
    return { start, width, end: pos - gap / 2 };
  });
}
export function gridStyle(
  weights: number[],
  length: number,
  gap: number,
  axis: Axis,
) {
  return gridTracks(weights, length, gap, cellMinimum[axis])
    .map((t) => t.width + "px")
    .join(" ");
}
