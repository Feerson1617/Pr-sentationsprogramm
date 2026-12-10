import type { Doc, Item } from "./model";
import type { TableData } from "./table";
export const chartNames = {
  line: "Liniendiagramm",
  column: "Säulendiagramm",
  bar: "Balkendiagramm",
  scatter: "Punktdiagramm",
};
export type ChartType = keyof typeof chartNames;
export interface Binding {
  table: string;
  x: string;
  series: string[];
  header?: string;
  rows?: string[];
}
export interface Chart {
  type: ChartType;
  data: string[][];
  source?: Binding;
  numeric: boolean;
  title?: string;
  xLabel?: string;
  yLabel?: string;
  colors?: string[];
  legend?: boolean;
}
export function numberValue(s: string) {
  const v = s.trim().replace("−", "-");
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(v)) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && !(n === 0 && /[1-9]/.test(v.split(/e/i)[0]))
    ? n
    : null;
}
export function identify(t: TableData) {
  t.rowIds ??= t.rows.map(() => crypto.randomUUID());
  t.colIds ??= t.cols.map(() => crypto.randomUUID());
}
export function bind(
  table: Item,
  type: ChartType,
  x: number,
  series: number[],
  header: number | undefined,
  rows: number[] | undefined,
  numeric: boolean,
): Chart {
  const t = table.table!;
  identify(t);
  const source: Binding = {
    table: table.id,
    x: t.colIds![x],
    series: series.map((c) => t.colIds![c]),
    header: header === undefined ? undefined : t.rowIds![header],
    rows: rows?.map((r) => t.rowIds![r]),
  };
  const chart: Chart = { type, data: [], source, numeric };
  refresh(chart, t);
  return chart;
}
function refresh(chart: Chart, t?: TableData) {
  const b = chart.source;
  if (!b) return;
  const x = t?.colIds?.indexOf(b.x) ?? -1,
    series = b.series.filter((id) => t?.colIds?.includes(id));
  if (!t?.rowIds || x < 0 || !series.length) {
    delete chart.source;
    return;
  }
  const cols = [x, ...series.map((id) => t.colIds!.indexOf(id))],
    header = t.rowIds.indexOf(b.header ?? "");
  const data = t.cells.flatMap((row, r) =>
    r !== header && (!b.rows || b.rows.includes(t.rowIds![r]))
      ? [cols.map((c) => row[c].text)]
      : [],
  );
  const labels = cols.map((c) => (header >= 0 ? t.cells[header][c].text : ""));
  chart.data = [labels, ...data];
  if (chart.colors && series.length !== b.series.length)
    chart.colors = series.map((id) => chartColor(chart, b.series.indexOf(id)));
  b.series = series;
}
export function syncCharts(d: Doc) {
  const all = d.slides.flatMap((s) => s.items),
    tables = new Map(
      all.filter((i) => i.kind === "table").map((i) => [i.id, i.table]),
    );
  for (const i of all)
    if (i.chart?.source) refresh(i.chart, tables.get(i.chart.source.table));
}
export function remapChart(it: Item, ids: Map<string, string>, keep = false) {
  const b = it.chart?.source;
  if (!b) return;
  const id = ids.get(b.table);
  if (id) b.table = id;
  else if (!keep) delete it.chart!.source;
}
export function emptyChart(type: ChartType): Chart {
  return {
    type,
    data: [
      ["", ""],
      ["", ""],
    ],
    numeric: type === "scatter" || type === "line",
  };
}
const key = (x: unknown) =>
  typeof x === "string" && x.length > 0 && x.length <= 512;
const keys = (a: unknown) =>
  Array.isArray(a) &&
  a.length <= 64 &&
  a.every(key) &&
  new Set(a).size === a.length;
export function validChart(c?: Chart) {
  if (
    !c ||
    !Object.hasOwn(chartNames, c.type) ||
    typeof c.numeric !== "boolean" ||
    !Array.isArray(c.data) ||
    c.data.length < 1 ||
    c.data.length > 65
  )
    return false;
  const n = c.data[0]?.length;
  if (
    !(n >= 2 && n <= 64) ||
    !c.data.every(
      (row) =>
        Array.isArray(row) &&
        row.length === n &&
        row.every((s) => typeof s === "string" && s.length <= 16384),
    )
  )
    return false;
  if (
    ![c.title, c.xLabel, c.yLabel].every(
      (s) => s === undefined || (typeof s === "string" && s.length <= 16384),
    ) ||
    (c.legend !== undefined && typeof c.legend !== "boolean") ||
    (c.colors !== undefined &&
      (!Array.isArray(c.colors) ||
        c.colors.length > 64 ||
        !c.colors.every((v) => /^#[0-9a-f]{6}$/i.test(v))))
  )
    return false;
  const b = c.source;
  return (
    b === undefined ||
    (!!b &&
      key(b.table) &&
      key(b.x) &&
      keys(b.series) &&
      b.series.length > 0 &&
      !b.series.includes(b.x) &&
      (b.header === undefined || key(b.header)) &&
      (b.rows === undefined || keys(b.rows)))
  );
}
export type Mapping = {
  x: number;
  series: number[];
  header: boolean;
  numeric: boolean;
};
export function suggest(
  t: TableData,
  rows: number[],
  cols: number[],
  type: ChartType,
) {
  const val = (r: number, c: number) => t.cells[r][c].text.trim();
  const header =
    rows.length > 1 &&
    cols.some((c) => val(rows[0], c)) &&
    cols.every((c) => numberValue(val(rows[0], c)) === null);
  const body = rows.slice(header ? 1 : 0);
  const score = (c: number) =>
    body.filter((r) => numberValue(val(r, c)) !== null).length;
  const word = (c: number) =>
    body.some((r) => val(r, c) !== "" && numberValue(val(r, c)) === null);
  const categories = cols.filter((c) => word(c) && score(c) === 0);
  const x =
    type !== "scatter" && categories.length === 1 ? categories[0] : cols[0];
  const series = cols.filter((c) => c !== x && score(c) > 0);
  const numeric = type === "scatter" || score(x) > 0;
  const ambiguous =
    cols.length < 2 ||
    !series.length ||
    categories.length > 1 ||
    (!header && numeric && cols.length > 2) ||
    cols.some((c) => c !== x && word(c)) ||
    (type === "scatter" && (!score(x) || word(x))) ||
    (numeric && word(x));
  return {
    ambiguous,
    mapping: {
      x,
      series: series.length ? series : cols.filter((c) => c !== x),
      header,
      numeric,
    },
  };
}
export function chartColor(c: Chart, k: number, palette: string[] = []) {
  const base = [
    "#356951",
    "#a94d2b",
    "#32699a",
    "#80528f",
    "#906011",
    "#256e77",
  ];
  return (
    c.colors?.[k] ??
    palette.filter(
      (v) =>
        /^#[0-9a-f]{6}$/i.test(v) &&
        ![0, 2, 4].every((n) => parseInt(v.slice(n + 1, n + 3), 16) > 190),
    )[k] ??
    base[k % base.length]
  );
}
export function axisScale(values: number[], includeZero = false) {
  const finite = values.filter(Number.isFinite);
  const largest = Math.max(...finite.map(Math.abs), 0) || 1,
    unit = 10 ** Math.floor(Math.log10(largest)) || largest;
  const ns = finite.map((v) => v / unit);
  let lo = ns.length ? Math.min(...ns) : 0,
    hi = ns.length ? Math.max(...ns) : 1;
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (lo === hi) {
    if (lo === 0) hi = 1;
    else if (lo > 0) lo = 0;
    else hi = 0;
  }
  const raw = (hi - lo) / 4,
    power = 10 ** Math.floor(Math.log10(raw)),
    step =
      (raw / power <= 1
        ? 1
        : raw / power <= 2
          ? 2
          : raw / power <= 5
            ? 5
            : 10) * power;
  const lower = Math.floor(lo / step + 1e-12) * step,
    upper = Math.ceil(hi / step - 1e-12) * step;
  const min = Number.isFinite(lower * unit) ? Math.min(lo, lower) : lo,
    max = Number.isFinite(upper * unit) ? Math.max(hi, upper) : hi;
  const norm = (n: number) => (n - min) / (max - min);
  const ticks: { at: number; value: number }[] = [];
  for (let i = 0, start = Math.ceil(min / step - 1e-10); i <= 12; i++) {
    const n = (start + i) * step;
    if (n > max + step * 1e-9) break;
    const value = n * unit;
    if (Number.isFinite(value) && ticks.at(-1)?.value !== value)
      ticks.push({ at: norm(n), value });
  }
  return { at: (value: number) => norm(value / unit), ticks };
}
export function formatNumber(v: number) {
  return Intl.NumberFormat("de-DE", {
    maximumSignificantDigits: 5,
    notation:
      v !== 0 && (Math.abs(v) < 0.001 || Math.abs(v) >= 1e6)
        ? "scientific"
        : "standard",
  }).format(v);
}
