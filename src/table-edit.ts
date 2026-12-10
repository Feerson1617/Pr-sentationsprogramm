import { tableLimit, type TableData, type TableCell } from "./table";
export type Axis = "rows" | "cols";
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
  const order = tracks.map((_, i) => i),
    out = structuredClone(t);
  if (op === "equal") {
    const mean =
      selected.reduce((sum, i) => sum + tracks[i], 0) / selected.length;
    selected.forEach((i) => (out[axis][i] = mean));
    return out;
  }
  if (op === "insert") order.splice(at, 0, -1);
  if (op === "duplicate") order.splice(selected.at(-1)! + 1, 0, ...selected);
  const parts =
    op === "delete" ? order.filter((i) => !selected.includes(i)) : order;
  out[axis] = parts.map((i) => tracks[i] ?? tracks[Math.max(0, at - 1)] ?? 1);
  const copy = (cell: TableCell, empty: boolean) =>
    empty ? { ...cell, text: "" } : { ...cell };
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
// Grid gaps consume fixed space. Only the two neighbouring fractional tracks exchange width.
export function gridTracks(weights: number[], length: number, gap: number) {
  const total = weights.reduce((a, b) => a + b, 0),
    space = Math.max(0, length - gap * (weights.length + 1));
  let pos = gap;
  return weights.map((w) => {
    const width = (w / total) * space,
      start = pos;
    pos += width + gap;
    return { start, width, end: pos - gap / 2 };
  });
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
