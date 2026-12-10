export type TableCell = {
  text: string;
  fill?: string;
  align?: "left" | "center" | "right";
};
export type TableData = {
  rows: number[];
  cols: number[];
  cells: TableCell[][];
};
export const tableLimit = 64,
  cellTextLimit = 16384;
const count = (n: number) => Number.isInteger(n) && n >= 1 && n <= tableLimit;
export function makeTable(rows: number, cols: number): TableData {
  if (!count(rows) || !count(cols))
    throw Error("Bitte 1 bis 64 Zeilen und Spalten wählen.");
  return {
    rows: Array(rows).fill(1),
    cols: Array(cols).fill(1),
    cells: Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({ text: "" })),
    ),
  };
}
export function validTable(t: TableData | undefined) {
  const weights = (w: number[]) =>
    Array.isArray(w) &&
    count(w.length) &&
    w.every((n) => Number.isFinite(n) && n >= 0.1 && n <= 100);
  return (
    !!t &&
    weights(t.rows) &&
    weights(t.cols) &&
    Array.isArray(t.cells) &&
    t.cells.length === t.rows.length &&
    t.cells.every(
      (row) =>
        Array.isArray(row) &&
        row.length === t.cols.length &&
        row.every(
          (c) =>
            !!c &&
            typeof c.text === "string" &&
            c.text.length <= cellTextLimit &&
            (c.fill === undefined || /^#[a-f0-9]{6}$/i.test(c.fill)) &&
            (c.align === undefined ||
              ["left", "center", "right"].includes(c.align)),
        ),
    )
  );
}
export function structure(
  t: TableData,
  axis: "rows" | "cols",
  index: number,
  delta: 1 | -1,
): TableData {
  if (!count(t[axis].length + delta)) return t;
  const out = structuredClone(t),
    at =
      Math.max(0, Math.min(index, out[axis].length - 1)) +
      (delta === 1 ? 1 : 0);
  if (delta === 1) out[axis].splice(at, 0, 1);
  else out[axis].splice(at, 1);
  if (axis === "rows") {
    if (delta === 1)
      out.cells.splice(
        at,
        0,
        out.cols.map(() => ({ text: "" })),
      );
    else out.cells.splice(at, 1);
  } else
    for (const row of out.cells) {
      if (delta === 1) row.splice(at, 0, { text: "" });
      else row.splice(at, 1);
    }
  return out;
}
export function pasteCells(
  t: TableData,
  r: number,
  c: number,
  plain: string,
): TableData {
  const lines = plain.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  const block = lines.map((line) => line.split("\t"));
  const cols = Math.max(...block.slice(0, tableLimit).map((row) => row.length));
  if (
    r + block.length > tableLimit ||
    c + cols > tableLimit ||
    block.some((row) => row.some((s) => s.length > cellTextLimit))
  )
    throw Error("Der Zellbereich ist zu groß (maximal 64 × 64 Zellen).");
  const out = structuredClone(t);
  while (out.cols.length < c + cols) {
    out.cols.push(1);
    for (const row of out.cells) row.push({ text: "" });
  }
  while (out.rows.length < r + block.length) {
    out.rows.push(1);
    out.cells.push(out.cols.map(() => ({ text: "" })));
  }
  block.forEach((row, i) =>
    row.forEach((text, j) => {
      out.cells[r + i][c + j].text = text;
    }),
  );
  return out;
}
