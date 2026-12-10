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
  xScale?: "auto" | "category" | "numeric";
  unitGroup?: string;
  visibleSeries?: number[];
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
  const previous = chart.data[0] ?? [];
  if (b.header && header < 0) delete b.header;
  if (b.rows) {
    const keep = b.rows.filter((id) => t.rowIds!.includes(id));
    if (chart.data.length > 1 && !keep.some((id) => id !== b.header)) {
      delete chart.source;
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
  const first = rows[0],
    rest = rows.slice(1);
  const allText =
    rest.length > 0 && cols.every((c) => numberValue(val(first, c)) === null);
  const missing = (v: string) =>
    /^(?:|fehlt|fehlend|nicht gemessen|#NV|#N\/A|k\.?\s?a\.?|n\/?a|n\.?\s?v\.?|[-–—?]+)$/i.test(
      v,
    );
  // The heading itself needs evidence. Later numbers alone also follow control samples.
  const categoryHeading =
    /^(?:x|t|art|kategorie|altersgruppe|jahresbereich|probe|versuch|gruppe|name|ort|klasse|jahr|zeit|datum|bedingung|versuchsbedingung|messgröße|messung|material|typ|tierart)(?:$|\s*[([/])/i;
  const note = (v: string) =>
    /^(?:notiz|bemerkung|kommentar|anmerkung|beobachtung|beschreibung|hinweis|text)(?:en|e)?(?:$|\s)/i.test(
      v,
    );
  const measured = (v: string) =>
    !!unitOf(v) ||
    /^(?:probe|reihe|messreihe|messwert|messung|wert|gruppe|versuch|temperatur|masse|länge|höhe|gewicht|anzahl|strecke|volumen|druck)(?:$|[\s_0-9-])/iu.test(
      v,
    ) ||
    /^[A-Z][0-9]*$/u.test(v);
  const axisHeading =
    /^(?:zeit|time|dauer|abstand|strecke|weg|x|jahr|tag|monat|frequenz|altersgruppe|kategorie|datum)\b/iu;
  const header =
    allText &&
    (categoryHeading.test(val(first, cols[0])) ||
      !!unitOf(val(first, cols[0]))) &&
    cols.slice(1).some((c) => {
      const label = val(first, c);
      if (!label || missing(label)) return false;
      if (note(label)) return axisHeading.test(val(first, cols[0]));
      return (
        measured(label) || rest.some((r) => numberValue(val(r, c)) !== null)
      );
    });
  const body = rows.slice(header ? 1 : 0);
  const score = (c: number) =>
    body.filter((r) => numberValue(val(r, c)) !== null).length;
  const word = (c: number) =>
    body.some((r) => val(r, c) !== "" && numberValue(val(r, c)) === null);
  const notes = (c: number) => header && note(val(first, c));
  const axisCols = header
    ? cols.filter((c) => axisHeading.test(val(first, c)))
    : [];
  // A measurement header provides role evidence even before the first number arrives.
  // Unknown cell text keeps the mapping reviewable without reassigning the column as X.
  const measurementColumn = (c: number) =>
    header && !notes(c) && measured(val(first, c));
  const categories = cols.filter(
    (c) =>
      !notes(c) &&
      !measurementColumn(c) &&
      body.some(
        (r) => !missing(val(r, c)) && xKind(val(r, c)) === "category",
      ) &&
      score(c) === 0,
  );
  const x =
    axisCols[0] ??
    (type !== "scatter" && categories.length === 1 ? categories[0] : cols[0]);
  const series = cols.filter(
    (c) => c !== x && !notes(c) && (score(c) > 0 || measurementColumn(c)),
  );
  const numeric =
    type === "scatter" ||
    (score(x) > 0 && !body.some((r) => xKind(val(r, x)) === "category"));
  const units = header ? series.map((c) => unitOf(val(first, c))) : [];
  const mixed = new Set(units.filter(Boolean)).size > 1;
  const xHead = header ? val(first, x) : "";
  const unclearX =
    numeric &&
    cols.length > 2 &&
    !/^(zeit|time|dauer|abstand|strecke|weg|x|jahr|tag|monat|frequenz)\b/i.test(
      xHead,
    );
  const ambiguous =
    mixed ||
    unclearX ||
    (allText && !header) ||
    cols.length < 2 ||
    !series.length ||
    categories.length > 1 ||
    (!header && numeric && cols.length > 2) ||
    cols.some(
      (c) =>
        c !== x &&
        !notes(c) &&
        (body.some(
          (r) => !missing(val(r, c)) && numberValue(val(r, c)) === null,
        ) ||
          (header && !!val(first, c) && !score(c) && !measurementColumn(c))),
    ) ||
    (type === "scatter" && (!score(x) || word(x))) ||
    (numeric && word(x));
  return {
    ambiguous,
    mapping: {
      x,
      series: mixed
        ? series.filter((_, k) => units[k] === units.find(Boolean))
        : series,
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
    units = names.map(unitOf),
    known = [...new Set(units.filter(Boolean))],
    mixed = known.length > 1,
    unit = units.includes(c.unitGroup ?? "__") ? c.unitGroup! : known[0];
  const available = names.flatMap((_, k) =>
    !mixed || units[k] === unit ? [k] : [],
  );
  const selected =
    c.visibleSeries && available.filter((k) => c.visibleSeries!.includes(k));
  // Older documents and changed units can leave a selection with no compatible member.
  const indices = selected?.length ? selected : available.slice(0, 12);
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
  const labels = displayedSeries(c).indices.map(
      (k) => c.data[0][k + 1] || "Reihe " + (k + 1),
    ),
    count = (c.legend ?? c.data[0].length > 2) ? labels.length : 0;
  const font = Math.min(16, Math.max(11, w / 34)),
    slot = Math.min(
      200,
      Math.max(
        66,
        Math.max(0, ...labels.map((n) => n.length)) * font * 0.63 + font * 2.7,
      ),
    );
  const cols = Math.max(1, Math.min(count, Math.floor(w / slot))),
    rows = Math.ceil(count / cols),
    lineHeight = Math.ceil(font * 1.35);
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
  const status = [
    selection.summary,
    excluded.length
      ? excluded.length +
        " " +
        (excluded.length === 1 ? "Zeile" : "Zeilen") +
        " ohne gültiges X"
      : "",
  ].filter(Boolean);
  const statusFont = Math.min(14, f),
    statusLine = statusFont * 1.35,
    top = f * (c.title ? 2.45 : 1.15) + status.length * statusLine,
    foot = f * (2 + Number(!!(bar ? yLabel : xLabel))) + legend.height,
    minHeight = Math.max(160, Math.ceil(top + foot + Math.max(52, 3 * f))),
    bottom = Math.max(h, minHeight) - foot,
    left = bar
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
          ) + (xLabel ? f : 0),
        )
      : f * 5.2 + (yLabel ? f : 0),
    right = w - f * 1.6;
  return {
    selection,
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
