import { gridTracks, cellMinimum, type Axis } from "./table-layout";
export { gridTracks, type Axis } from "./table-layout";
import { tableLimit, type TableData, type TableCell } from "./table";

export type CellRange = {
  id: string;
  r: number;
  c: number;
  anchor?: [number, number];
  axis?: Axis;
  indices?: number[];
  cells?: string[];
};
export function inRange(s: CellRange, r: number, c: number) {
  if (s.cells) return s.cells.includes(r + "-" + c);
  if (s.axis) return !!s.indices?.includes(s.axis === "rows" ? r : c);
  const [ar, ac] = s.anchor ?? [s.r, s.c];
  return (
    r >= Math.min(ar, s.r) &&
    r <= Math.max(ar, s.r) &&
    c >= Math.min(ac, s.c) &&
    c <= Math.max(ac, s.c)
  );
}
export function formatCells(
  t: TableData,
  s: CellRange,
  style: Partial<Omit<TableCell, "text">>,
) {
  const out = structuredClone(t);
  out.cells.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (inRange(s, r, c)) Object.assign(cell, style);
    }),
  );
  return out;
}
export function alterTracks(
  t: TableData,
  axis: Axis,
  op: "insert" | "delete" | "duplicate" | "equal",
  indices: number[],
  at = 0,
): TableData {
  if(t.ratings&&op==="insert"&&at===0)at=1;
  if(t.ratings&&op==="delete"&&(indices.includes(0)||new Set(indices).size>=t[axis].length-1))return t;
  const tracks = t[axis],
    n = tracks.length,
    selected = [...new Set(indices)]
      .filter((i) => Number.isInteger(i) && i >= 0 && i < n)
      .sort((a, b) => a - b);
  if (
    op === "insert" &&
    (n >= tableLimit || at < 0 || at > n || !Number.isInteger(at))
  )
    return t;
  if (
    (op !== "insert" && !selected.length) ||
    (op === "delete" && n === selected.length) ||
    (op === "duplicate" && n + selected.length > tableLimit)
  )
    return t;
  if (op === "equal") {
    const first = tracks[selected[0]],
      low = Math.min(...selected.map((i) => tracks[i])),
      high = Math.max(...selected.map((i) => tracks[i]));
    if (high - low <= 1e-12 * Math.max(1, high)) return t;
    const mean = Math.max(
      low,
      Math.min(
        high,
        first +
          selected.reduce((sum, i) => sum + (tracks[i] - first), 0) /
            selected.length,
      ),
    );
    const weights = tracks.slice();
    selected.forEach((i) => (weights[i] = mean));
    return { ...t, [axis]: weights };
  }
  const order = tracks.map((_, i) => i),
    out = structuredClone(t);
  if (op === "insert") order.splice(at, 0, -1);
  if (op === "duplicate") order.splice(selected.at(-1)! + 1, 0, ...selected);
  const parts =
    op === "delete" ? order.filter((i) => !selected.includes(i)) : order;
  const key = axis === "rows" ? "rowIds" : "colIds",
    keys = t[key];
  if (keys) {
    const seen = new Set<number>();
    out[key] = parts.map((i) => {
      if (i < 0 || seen.has(i)) return crypto.randomUUID();
      seen.add(i);
      return keys[i];
    });
  }
  out[axis] = parts.map((i) => tracks[i] ?? tracks[Math.max(0, at - 1)] ?? 1);
  const copy = (cell: TableCell, empty: boolean) =>
    empty ? { ...cell, rating:undefined,text: "" } : { ...cell };
  if (axis === "rows")
    out.cells = parts.map((i) =>
      t.cells[i < 0 ? Math.max(0, at - 1) : i].map((cell) => copy(cell, i < 0)),
    );
  else
    out.cells = t.cells.map((row) =>
      parts.map((i) => copy(row[i < 0 ? Math.max(0, at - 1) : i], i < 0)),
    );
  return out;
}
export function resizeTracks(
  weights: number[],
  i: number,
  delta: number,
  length: number,
  gap: number,
  min: number,
) {
  const total = weights.reduce((a, b) => a + b, 0),
    space = length - gap * (weights.length + 1);
  if (i < 0 || i + 1 >= weights.length || space <= 0 || !Number.isFinite(delta))
    return weights;
  const a = weights[i],
    b = weights[i + 1],
    floor = Math.max(0.1, (min * total) / space),
    low = Math.max(Math.min(floor, a), a + b - 100),
    high = Math.min(a + b - Math.min(floor, b), 100);
  const next = weights.slice();
  next[i] = Math.max(low, Math.min(high, a + (delta * total) / space));
  next[i + 1] = Math.max(0.1, Math.min(100, a + b - next[i]));
  return next;
}

export function resizeGrid(
  weights: number[],
  i: number,
  delta: number,
  length: number,
  gap: number,
  axis: Axis,
  minimum = cellMinimum[axis] as number,
) {
  if (!delta) return weights;
  const tracks = gridTracks(weights, length, gap, cellMinimum[axis]),
    space = tracks.reduce((s, k) => s + k.width, 0),
    total = weights.reduce((a, b) => a + b, 0);
  if (!space) return weights;
  let base = weights;
  if (
    tracks.some(
      (t, k) => Math.abs(t.width - (space * weights[k]) / total) > 1e-7,
    )
  ) {
    const widths = tracks.map((t) => t.width);
    const ratio = Math.max(
      0.1 / Math.min(...widths),
      Math.min(100 / Math.max(...widths), total / space),
    );
    base = widths.map((v) => Math.max(0.1, Math.min(100, v * ratio)));
  }
  const next = resizeTracks(
    base,
    i,
    delta,
    length,
    gap,
    Math.max(cellMinimum[axis], minimum),
  );
  return next.every((v, k) => Math.abs(v - base[k]) < 1e-10) ? weights : next;
}
export function validRange(s: CellRange, t: TableData): CellRange {
  const limit = (v: number, n: number) =>
    Math.max(0, Math.min(Math.trunc(v) || 0, n - 1));
  const nr = t.rows.length,
    nc = t.cols.length,
    r = limit(s.r, nr),
    c = limit(s.c, nc);
  const next: CellRange = { id: s.id, r, c };
  if (s.axis) {
    next.axis = s.axis;
    next.indices = [
      ...new Set(
        (s.indices ?? []).filter(
          (i) => Number.isInteger(i) && i >= 0 && i < t[s.axis!].length,
        ),
      ),
    ];
    if (!next.indices.length) next.indices = [s.axis === "rows" ? r : c];
  } else if (s.cells) {
    next.cells = s.cells.filter((key) => {
      const [y, x] = key.split("-").map(Number);
      return (
        Number.isInteger(y) &&
        y >= 0 &&
        y < nr &&
        Number.isInteger(x) &&
        x >= 0 &&
        x < nc
      );
    });
    if (!next.cells.length) next.cells = [r + "-" + c];
  } else if (s.anchor)
    next.anchor = [limit(s.anchor[0], nr), limit(s.anchor[1], nc)];
  return next;
}
