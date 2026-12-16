import { validLabelStyle, type LabelStyle } from "./label-style";
import type { Doc, Item } from "./model";
import type { TableData } from "./table";
import { linearFit } from "./linear-fit";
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
import {validLife} from "./life-lines";
export interface Chart {
  life?:{ticks:string[];widths:number[];covers?:(string|null)[]};
  type: ChartType;
  data: string[][];
  source?: Binding;
  sourceMissing?: true;
  numeric: boolean;
  xScale?: "auto" | "category" | "numeric";
  unitGroup?: string;
  visibleSeries?: number[];
  title?: string;
  labels?: Record<string,LabelStyle>;
  xLabel?: string;
  yLabel?: string;
  colors?: string[];
  legend?: boolean;
  trend?: boolean;
}
export function seriesLabels(chart: Chart, oldIndices:number[]){
  if (!chart.labels) return undefined;
  const labels = Object.fromEntries(Object.entries(chart.labels).filter(([key])=>!key.startsWith("legend")));
  oldIndices.forEach((old,k)=>{
    const style=chart.labels?.["legend"+old];
    if(style)labels["legend"+k]=style;
  });
  return labels;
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
/** Stored statistics and other generated numbers use an unambiguous German
 * decimal representation, never locale thousands grouping or rounded labels. */
export function numericCellText(value:number):string {
  if(!Number.isFinite(value))throw Error("Ungültiger Zahlenwert.");
  return String(value===0?0:value).replace(".",",");
}
function missingSource(chart:Chart){
  // No stale measurements or source headings survive a lost binding.
  const n=Math.max(2,Math.min(64,(chart.source?.series.length??1)+1));
  chart.data=[Array(n).fill(""),Array(n).fill("")];
  chart.sourceMissing=true;
  delete chart.visibleSeries;
  delete chart.unitGroup;
}
function refresh(chart: Chart, t?: TableData) {
  const b = chart.source;
  if (!b) return;
  const x = t?.colIds?.indexOf(b.x) ?? -1,
    series = b.series.filter((id) => t?.colIds?.includes(id));
  if (!t?.rowIds || x < 0 || !series.length) {
    missingSource(chart);
    return;
  }
  const cols = [x, ...series.map((id) => t.colIds!.indexOf(id))],
    header = t.rowIds.indexOf(b.header ?? "");
  const previous = chart.data[0] ?? [];
  if (b.header && header < 0) {
    missingSource(chart);
    return;
  }
  if (b.rows) {
    const keep = b.rows.filter((id) => t.rowIds!.includes(id));
    if (!keep.some((id) => id !== b.header)) {
      missingSource(chart);
      return;
    }
    b.rows = keep;
  }
  const data = t.cells.flatMap((row, r) =>
    r !== header && (!b.rows || b.rows.includes(t.rowIds![r]))
      ? [cols.map((c) => row[c].text)]
      : [],
  );
  const labels = cols.map((c, i) =>
    header >= 0
      ? t.cells[header][c].text
      : (previous[i === 0 ? 0 : 1 + b.series.indexOf(series[i - 1])] ?? ""),
  );
  if (chart.visibleSeries && series.length !== b.series.length) {
    const surviving = series.flatMap((id, k) =>
      chart.visibleSeries!.includes(b.series.indexOf(id)) ? [k] : [],
    );
    chart.visibleSeries = surviving.length ? surviving : undefined;
  }
  chart.data = [labels, ...data];
  delete chart.sourceMissing;
  if (chart.colors && series.length !== b.series.length)
    chart.colors = series.map((id) => chartColor(chart, b.series.indexOf(id)));
  if(chart.labels && series.length!==b.series.length)
    chart.labels=seriesLabels(chart,series.map(id=>b.series.indexOf(id)));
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
  else if (!keep) {
    missingSource(it.chart!);
    // Never accidentally bind to a different document's same-named ID.
    delete it.chart!.source;
  }
}
export function emptyChart(type: ChartType): Chart {
  return {
    type,
    data: [
      ["", ""],
      ["", ""],
    ],
    xScale: "auto",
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
    (!c.life&&c.data.length > 65)
  )
    return false;
  const n = c.data[0]?.length;
  if (
    !(n >= 2 && n <= 64) ||
    (c.labels!==undefined && (!c.labels || typeof c.labels!=="object" || Array.isArray(c.labels) ||
      !Object.entries(c.labels).every(([key,v])=>validLabelStyle(v) &&
        (["title","xLabel","yLabel"].includes(key) ||
         (/^legend(0|[1-9]\d?)$/.test(key) && Number(key.slice(6))<n-1))))) ||
    !c.data.every(
      (row) =>
        Array.isArray(row) &&
        row.length === n &&
        row.every((s) => typeof s === "string" && s.length <= 16384),
    )
  )
    return false;
  if (
    (c.xScale !== undefined &&
      !(["auto", "category", "numeric"] as unknown[]).includes(c.xScale)) ||
    ![c.title, c.xLabel, c.yLabel, c.unitGroup].every(
      (s) => s === undefined || (typeof s === "string" && s.length <= 16384),
    ) ||
    (c.visibleSeries !== undefined &&
      (!Array.isArray(c.visibleSeries) ||
        c.visibleSeries.length >= n ||
        new Set(c.visibleSeries).size !== c.visibleSeries.length ||
        c.visibleSeries.some(
          (k) => !Number.isInteger(k) || k < 0 || k >= n - 1,
        ))) ||
    (c.sourceMissing !== undefined && c.sourceMissing !== true) ||
    (c.legend !== undefined && typeof c.legend !== "boolean") ||
    (c.trend !== undefined && typeof c.trend !== "boolean") ||
    (c.colors !== undefined &&
      (!Array.isArray(c.colors) ||
        c.colors.length > 64 ||
        !c.colors.every((v) => /^#[0-9a-f]{6}$/i.test(v))))
  )
    return false;
  if(c.life!==undefined&&!validLife(c))return false;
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
// A unit-bearing sample (e.g. "Probe A (g)") is a measurement, even when still empty.
export function identifierHeading(s: string) {
  const label = s.trim();
  if (unitOf(label)) return false;
  return (
    /(?:^|[-\s(])(?:id|nr\.?|nummer|kennung)\)?$/iu.test(label) ||
    /^(?:gruppen|proben|versuchs)(?:nummer|kennung|nr\.?)$/iu.test(label) ||
    /^(?:gruppe|probe|versuch|klasse|ort|material|kategorie|art|tierart|name|typ|bedingung|versuchsbedingung|altersgruppe|jahresbereich)$/iu.test(
      label,
    )
  );
}
const pendingValue = (s: string) =>
  /^(?:|fehlt|fehlend|nicht gemessen|#NV|#N\/A|k\.?\s?a\.?|n\/?a|n\.?\s?v\.?|[-–—?]+)$/i.test(
    s,
  );
const noteHeading = (s: string) =>
  /^(?:notiz|bemerkung|kommentar|anmerkung|beobachtung|beschreibung|hinweis|text)(?:en|e)?(?:$|\s)/i.test(
    s,
  );
const measurementHeading = (s: string) =>
  !!unitOf(s) ||
  /^(?:probe|reihe|messreihe|messwert|messgröße|messung|wert|gruppe|versuch|temperatur|masse|länge|höhe|gewicht|anzahl|strecke|volumen|druck)(?:$|[\s_0-9-])/iu.test(
    s,
  ) ||
  /^[A-Z][0-9]*$/u.test(s);
// This preference only compares plausible quantitative axes. It never turns an ID into a series.
function coordinatePreference(s: string) {
  if (/^(?:x|t)\b/iu.test(s)) return 3;
  if (/^(?:zeit|time|jahr|datum|tag|monat)\b/iu.test(s)) return 2;
  return /^(?:dauer|abstand|strecke|weg|frequenz)\b/iu.test(s) ? 1 : 0;
}
export function mappedNumericX(
  t: TableData,
  rows: number[],
  header: boolean,
  x: number,
  type: ChartType,
) {
  if (type === "scatter") return true;
  if (header && identifierHeading(t.cells[rows[0]][x].text)) return false;
  const values = (header ? rows.slice(1) : rows).map((r) =>
    t.cells[r][x].text.trim(),
  );
  if (
    header &&
    coordinatePreference(t.cells[rows[0]][x].text.trim()) > 0 &&
    values.every(pendingValue)
  )
    return true;
  return (
    values.some((v) => numberValue(v) !== null) &&
    !values.some((v) => !pendingValue(v) && xKind(v) === "category")
  );
}
export function suggest(
  t: TableData,
  rows: number[],
  cols: number[],
  type: ChartType,
) {
  const val = (r: number, c: number) => t.cells[r][c].text.trim();
  const first = rows[0],
    rest = rows.slice(1);
  const allText =
    rest.length > 0 && cols.every((c) => numberValue(val(first, c)) === null);
  // Look for independent evidence in two different headings, irrespective of column order.
  const header =
    allText &&
    cols.some((c) => {
      const label = val(first, c);
      return (
        (identifierHeading(label) ||
          coordinatePreference(label) > 0 ||
          !!unitOf(label)) &&
        cols.some((k) => {
          if (k === c) return false;
          const other = val(first, k);
          return (
            !pendingValue(other) &&
            (noteHeading(other) ||
              identifierHeading(other) ||
              measurementHeading(other) ||
              coordinatePreference(other) > 0 ||
              rest.some((r) => numberValue(val(r, k)) !== null) ||
              (!!unitOf(label) &&
                rest.some((r) => numberValue(val(r, c)) !== null) &&
                rest.some(
                  (r) =>
                    !pendingValue(val(r, k)) && xKind(val(r, k)) === "category",
                )))
          );
        })
      );
    });
  const body = header ? rest : rows;
  const profiles = cols.map((c) => {
    const label = header ? val(first, c) : "",
      note = noteHeading(label),
      id = identifierHeading(label),
      axis = coordinatePreference(label),
      measured = !note && !id && (measurementHeading(label) || axis > 0);
    const values = body.map((r) => val(r, c)),
      numbers = values.filter((s) => numberValue(s) !== null).length;
    const words = values.some(
      (s) => !pendingValue(s) && xKind(s) === "category",
    );
    const category =
      !note && (id || (!measured && words && (!numbers || header)));
    const couldBeCode =
      !!label &&
      !note &&
      !category &&
      !measured &&
      numbers >= 2 &&
      values.every((v) => pendingValue(v) || /^\d+$/.test(v));
    return {
      c,
      label,
      note,
      id,
      axis,
      measured,
      numbers,
      category,
      couldBeCode,
      invalid: values.some((s) => !pendingValue(s) && numberValue(s) === null),
      gaps: values.some((s) => s !== "" && numberValue(s) === null),
    };
  });
  const groups = profiles.filter((p) => p.category);
  const quantities = profiles.filter(
    (p) => !p.category && !p.note && (p.measured || p.numbers),
  );
  const observed = quantities.filter((p) => p.numbers);
  // A prepared coordinate keeps its role before the first measurement.
  const ranked = quantities
    .filter((p) => p.axis && (p.numbers || !p.invalid))
    .sort((a, b) => b.axis - a.axis);
  const preferCoordinates =
    type === "scatter" &&
    (observed.length > 0 || ranked.length > 0) &&
    quantities.length >= 2;
  const dimension = groups.find((p) => p.id) ?? groups[0];
  const x =
    (!preferCoordinates && dimension) ||
    ranked[0] ||
    (preferCoordinates && observed[0]) ||
    dimension ||
    profiles.find((p) => !p.note && (p.numbers || p.measured)) ||
    profiles[0];
  const series = quantities.filter((p) => p !== x);
  const numeric = mappedNumericX(t, rows, header, x.c, type);
  const units = header ? series.map((p) => unitOf(p.label)) : [];
  const mixed = new Set(units.filter(Boolean)).size > 1;
  const competingAxes =
    !groups.length &&
    (ranked.length
      ? ranked[1]?.axis === ranked[0].axis
      : quantities.length > 1);
  const competingRoles =
    groups.length > 1 ||
    (groups.length > 0 &&
      (type === "scatter" ||
        (ranked.length > 0 &&
          quantities.length > 1 &&
          (observed.length > 1 || !ranked[0].numbers))));
  const ambiguous =
    mixed ||
    competingAxes ||
    (!groups.length && series.some((p) => p.couldBeCode)) ||
    competingRoles ||
    (allText && !header) ||
    !series.length ||
    (!header && numeric && cols.length > 2) ||
    (numeric && (!x.numbers || x.gaps)) ||
    series.some((p) => p.invalid) ||
    profiles.some(
      (p) =>
        p !== x &&
        !p.category &&
        !p.note &&
        p.label &&
        !p.numbers &&
        !p.measured,
    );
  return {
    ambiguous,
    mapping: {
      x: x.c,
      series: series
        .filter((_, k) => !mixed || units[k] === units.find(Boolean))
        .map((p) => p.c),
      header,
      numeric,
    },
  };
}
// Only explicit, recognisable unit annotations are used. Free prose never
// acquires a unit and values are never converted.
export function unitOf(label: string) {
  const m = label.trim().match(/(?:\(([^()]+)\)|\[([^\[\]]+)\])$/u);
  const u = (m?.[1] ?? m?.[2] ?? "").trim().replace(/μ/g, "µ");
  const atom =
    "(?:[kMGTcmµndhp]?(?:g|m|s|L|l|A|V|W|J|N|Pa|Hz|F|Ω|mol|K|C)|°[CF]|°|%|‰|min|h|d|bar|eV)";
  return new RegExp(
    "^" +
      atom +
      "(?:[²³]|\\^?-?[123]|[⁻¹²³]+)?(?:\\s*[/·⋅* ]\\s*" +
      atom +
      "(?:[²³]|\\^?-?[123]|[⁻¹²³]+)?)*$",
    "u",
  ).test(u)
    ? u
    : "";
}
export function displayedSeries(c: Chart) {
  const names = c.data[0].slice(1),
    units = names.map(s=>c.life?"":unitOf(s)),
    known = [...new Set(units.filter(Boolean))],
    mixed = known.length > 1,
    unit = units.includes(c.unitGroup ?? "__") ? c.unitGroup! : known[0];
  const available = names.flatMap((_, k) =>
    !mixed || units[k] === unit ? [k] : [],
  );
  const selected =
    c.visibleSeries && available.filter((k) => c.visibleSeries!.includes(k));
  // Older documents and changed units can leave a selection with no compatible member.
  const indices = c.life?selected??available:selected?.length ? selected : available.slice(0, 12);
  return {
    mixed,
    unit,
    units: [...new Set(units)],
    available,
    indices,
    summary:
      indices.length < names.length
        ? indices.length +
          " von " +
          names.length +
          " Reihen" +
          (unit ? " · " + unit : "")
        : "",
  };
}
export function xKind(value: string) {
  const v = value.trim();
  if (!v) return "missing";
  if (numberValue(v) !== null) return "number";
  // Closed numeric ranges (including years and signed endpoints) name categories.
  if (/^[+−-]?\d+(?:[.,]\d+)?\s*[-–—−]\s*[+−-]?\d+(?:[.,]\d+)?$/u.test(v))
    return "category";
  return /^(?:#(?:N\/A|NV|WERT!|VALUE!|ZAHL!|NUM!)|[+-]?(?:NaN|Inf(?:inity)?|∞)|[+−-]?[.,0-9][0-9eE+−.,\s-]*)$/i.test(
    v,
  )
    ? "invalid"
    : "category";
}
export function numericX(c: Chart) {
  if (c.type === "scatter") return true;
  if (c.xScale === "auto") {
    const kinds = c.data.slice(1).map((row) => xKind(row[0]));
    return kinds.includes("number") && !kinds.includes("category");
  }
  return c.xScale ? c.xScale === "numeric" : c.numeric;
}
export function changeType(c: Chart, type: ChartType): Partial<Chart> {
  const xScale =
    c.xScale ??
    (c.type === "line" ? (c.numeric ? "numeric" : "category") : "auto");
  return { type, xScale, numeric: numericX({ ...c, type, xScale }) };
}
export function legendLayout(c: Chart, w: number) {
  const indices = displayedSeries(c).indices;
  const labels = indices.map(
      (k) => c.data[0][k + 1] || "Reihe " + (k + 1),
    ),
    count = (c.legend ?? c.data[0].length > 2) ? labels.length : 0;
  const font = Math.min(16, Math.max(11, w / 34)),
    maxFont = Math.max(font,...indices.map(k=>c.labels?.["legend"+k]?.size??0)),
    slot = Math.min(
      200,
      Math.max(
        66,
        Math.max(0, ...labels.map((n) => n.length)) * maxFont * 0.63 + maxFont * 2.7,
      ),
    );
  const cols = Math.max(1, Math.min(count, Math.floor(w / slot))),
    rows = Math.ceil(count / cols),
    lineHeight = Math.ceil(maxFont * 1.35);
  return { cols, rows, count, font, lineHeight, height: rows * lineHeight };
}
export const chartMinWidth = 220;
export function chartLayout(c: Chart, w: number, h = 0) {
  const selection = displayedSeries(c),
    legend = legendLayout(c, w),
    f = Math.max(11, Math.min(23, w / 33)),
    bar = c.type === "bar",
    numeric = c.type === "scatter" || (c.type === "line" && numericX(c)),
    head = c.data[0],
    series = selection.indices.map((k) => head[k + 1] || "Reihe " + (k + 1)),
    xLabel = c.xLabel ?? head[0],
    yLabel = selection.mixed
      ? selection.unit
      : (c.yLabel ??
        (series.length === 1
          ? series[0]
          : selection.units.length === 1
            ? selection.unit
            : ""));
  const skip = c.data.slice(1).flatMap((r, i) => {
    if (numeric) return numberValue(r[0]) === null ? [i] : [];
    if (c.type !== "line") return [];
    // An explicitly categorical axis uses literal labels, irrespective of numeric syntax.
    if (c.xScale !== "auto") return r[0].trim() ? [] : [i];
    const kind = xKind(r[0]);
    return kind === "invalid" || kind === "missing" ? [i] : [];
  });
  const excluded = skip.filter((i) =>
    selection.indices.some((k) => numberValue(c.data[i + 1][k + 1]) !== null),
  );
  const trends = c.trend && numeric ? selection.indices.map(k=>linearFit(c.data.slice(1).flatMap(row=>{
    const x=numberValue(row[0]),y=numberValue(row[k+1]);
    return x===null||y===null?[]:[{x,y}];
  }))) : selection.indices.map(()=>null);
  const status = [
    c.sourceMissing ? "Quelldaten fehlen · Datenzuordnung prüfen" : "",
    selection.summary,
    c.trend && numeric ? (trends.some(Boolean)?"Lineare Trendlinie (gestrichelt)":"Trendlinie: keine geeigneten Werte") : "",
    excluded.length
      ? excluded.length +
        " " +
        (excluded.length === 1 ? "Zeile" : "Zeilen") +
        " ohne gültiges X"
      : "",
  ].filter(Boolean);
  const statusFont = Math.min(14, f),
    statusLine = statusFont * 1.35,
    titleSize = c.labels?.title?.size??f,
    horizontal = c.labels?.[bar?"yLabel":"xLabel"]?.size??f,
    vertical = Math.min(w*.2,c.labels?.[bar?"xLabel":"yLabel"]?.size??f),
    top = (c.life?56:0)+f * (c.title ? 2.45 : 1.15) + (c.title?Math.max(0,titleSize-f)*1.5:0) + status.length * statusLine,
    foot = f * 2 + ((bar ? yLabel : xLabel)?f+Math.max(0,horizontal-f)*1.25:0) + legend.height,
    minHeight = Math.max(160, Math.ceil(top + foot + Math.max(52, 3 * f))),
    bottom = Math.max(h, minHeight) - foot,
    left = c.life?Math.min(w*.32,f*8):bar
      ? Math.min(
          w * 0.35,
          Math.max(
            60,
            Math.min(
              16,
              Math.max(0, ...c.data.slice(1).map((r) => r[0].length)),
            ) *
              f *
              0.58 +
              12,
          ) + (xLabel ? Math.max(f,vertical) : 0),
        )
      : f * 5.2 + (yLabel ? Math.max(f,vertical) : 0),
    right = w - f * 1.6;
  return {
    selection,
    titleSize,horizontal,vertical,
    legend,
    f,
    numeric,
    xLabel,
    yLabel,
    left,
    right,
    top,
    bottom,
    minHeight,
    skip,
    excluded,
    status,
    statusFont,
    statusLine,
    trends,
  };
}
export function chartMinHeight(c: Chart | undefined, w: number) {
  return c ? chartLayout(c, Math.max(chartMinWidth, w)).minHeight : 160;
}
export function contrastOnWhite(v: string) {
  if (!/^#[a-f0-9]{6}$/i.test(v)) return 0;
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
    .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.05 + 0.2126 * r + 0.7152 * g + 0.0722 * b);
}
export function chartColors(
  c: Chart,
  palette: string[] = [],
  count = c.data[0].length - 1,
) {
  if(c.life&&c.colors)return c.colors.slice(0,count);
  const base = [
    "#356951",
    "#a94d2b",
    "#32699a",
    "#80528f",
    "#906011",
    "#256e77",
  ];
  const accepted: string[] = [];
  const rgb = (v: string) =>
    [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  const usable = (v: string | undefined) =>
    !!v &&
    /^#[a-f0-9]{6}$/i.test(v) &&
    contrastOnWhite(v) >= 3.1 &&
    !accepted.some(
      (old) => Math.hypot(...rgb(old).map((n, i) => n - rgb(v)[i])) < 28,
    );
  for (let i = 0; i < count; i++) {
    let color = [
      c.colors?.[i],
      palette[i],
      ...base.slice(i % base.length),
      ...base,
    ].find(usable);
    for (let n = 0; !color; n++) {
      const hue = ((i * 137.508 + n * 71.37) % 360) / 60,
        s = 0.58 + 0.15 * (n % 3),
        l = 0.31 + 0.055 * ((i + n) % 4),
        amp = s * Math.min(l, 1 - l);
      const ch = (t: number) => {
        const k = (t + hue) % 6;
        return Math.round(
          255 * (l - amp * Math.max(-1, Math.min(k - 1, 4 - k, 1))),
        )
          .toString(16)
          .padStart(2, "0");
      };
      const v = "#" + ch(0) + ch(4) + ch(2);
      if (
        usable(v) ||
        (n > 1000 && contrastOnWhite(v) >= 3.1 && !accepted.includes(v))
      )
        color = v;
    }
    accepted.push(color);
  }
  return accepted;
}
export function chartColor(c: Chart, k: number, palette: string[] = []) {
  return chartColors(c, palette, k + 1)[k];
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
