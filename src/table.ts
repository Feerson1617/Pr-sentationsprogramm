import {entry,validLegend,type KeyEntry} from "./workshop";
import { validLabelFields, type LabelStyle } from "./label-style";
export type TableCell = LabelStyle & {
  text: string;
  rating?:string;
  /** Optional display format. text remains the exact stored/edited value. */
  numberFormat?: "statistics";
  fill?: string;
  align?: "left" | "center" | "right";
};
export type TableData = {
  ratings?:(KeyEntry & {symbol:string})[];
  rows: number[];
  cols: number[];
  cells: TableCell[][];
  rowIds?: string[];
  colIds?: string[];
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
function validIds(keys: string[] | undefined, n: number) {
  return (
    keys === undefined ||
    (Array.isArray(keys) &&
      keys.length === n &&
      new Set(keys).size === n &&
      keys.every(
        (k) => typeof k === "string" && k.length > 0 && k.length <= 512,
      ))
  );
}
export function validTable(t: TableData | undefined) {
  const weights = (w: number[]) =>
    Array.isArray(w) &&
    count(w.length) &&
    w.every((n) => Number.isFinite(n) && n >= 0.1 && n <= 100);
  return (
    !!t &&
    (t.ratings===undefined||validLegend(t.ratings)&&t.ratings.length>0&&t.ratings.every(e=>typeof e.symbol==="string"&&e.symbol.length<=8)) &&
    weights(t.rows) &&
    weights(t.cols) &&
    validIds(t.rowIds, t.rows.length) &&
    validIds(t.colIds, t.cols.length) &&
    Array.isArray(t.cells) &&
    t.cells.length === t.rows.length &&
    t.cells.every(
      (row) =>
        Array.isArray(row) &&
        row.length === t.cols.length &&
        row.every(
          (c) =>
            !!c &&
            (c.rating===undefined||!!t.ratings?.some(e=>e.id===c.rating))&&
            typeof c.text === "string" &&
            c.text.length <= cellTextLimit &&
            (c.numberFormat===undefined||c.numberFormat==="statistics") &&
            validLabelFields(c) &&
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
  const keys = axis === "rows" ? out.rowIds : out.colIds;
  if (keys) {
    if (delta === 1) keys.splice(at, 0, crypto.randomUUID());
    else keys.splice(at, 1);
  }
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
const blockLimit = () =>
  new Error("Der Zellbereich ist zu groß (maximal 64 × 64 Zellen).");
export function parseTSV(value: string): string[][] {
  const data = value.replace(/\r\n?/g, "\n"),
    rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false,
    closed = false;
  const push = () => {
    if (row.length >= tableLimit || field.length > cellTextLimit)
      throw blockLimit();
    row.push(field);
    field = "";
    closed = false;
  };
  for (let i = 0; i < data.length; i++) {
    const c = data[i];
    if (quoted) {
      if (c === '"' && data[i + 1] === '"') {
        field += '"';
        i++;
      } else if (
        c === '"' &&
        (data[i + 1] === undefined ||
          data[i + 1] === "\t" ||
          data[i + 1] === "\n")
      ) {
        quoted = false;
        closed = true;
      } else field += c;
    } else if (c === '"' && !field && !closed) {
      quoted = true;
    } else if (c === "\t") {
      push();
    } else if (c === "\n") {
      push();
      rows.push(row);
      row = [];
      if (rows.length > tableLimit) throw blockLimit();
    } else field += c;
    if (field.length > cellTextLimit) throw blockLimit();
  }
  if (quoted) {
    if (data.includes("\n") || data.includes("\t"))
      throw Error("Nicht geschlossene Anführungszeichen im Zellbereich.");
    field = '"' + field;
  }
  if (!data.endsWith("\n") || row.length || field || closed || !rows.length) {
    push();
    rows.push(row);
  }
  if (rows.length > tableLimit) throw blockLimit();
  return rows;
}
// Parse only an inert clipboard fragment. No source markup, styles or formulas enter the document.
export function clipboardCells(plain: string, html: string) {
  if (!html || html.length > 8 * 1024 * 1024) return parseTSV(plain);
  const fragment = document.createElement("template");
  fragment.innerHTML = html;
  const table = fragment.content.querySelector("table");
  if (!table || !table.rows.length) return parseTSV(plain);
  function content(el: Element): string {
    let text = "";
    for (const n of el.childNodes) {
      if (n.nodeType === 3) text += n.textContent ?? "";
      else if (n.nodeType === 1) {
        const child = n as Element,
          tag = child.localName;
        if (tag === "br") text += "\n";
        else if (
          !["script", "style", "table", "template", "noscript"].includes(tag)
        ) {
          if (["div", "p"].includes(tag) && text && !text.endsWith("\n"))
            text += "\n";
          text += content(child);
        }
      }
    }
    return text.replace(/\r\n?/g, "\n");
  }
  const result: string[][] = [];
  for (const [r, row] of Array.from(table.rows).entries()) {
    if (r >= tableLimit) throw blockLimit();
    const dest = result[r] ?? (result[r] = []);
    let c = 0;
    for (const cell of row.cells) {
      while (dest[c] !== undefined) c++;
      const h = cell.rowSpan || table.rows.length - r,
        w = cell.colSpan;
      if (r + h > tableLimit || c + w > tableLimit) throw blockLimit();
      for (let y = r; y < r + h; y++) {
        const target = result[y] ?? (result[y] = []);
        for (let x = c; x < c + w; x++) target[x] = "";
      }
      dest[c] = content(cell);
      c += w;
    }
  }
  return result.map((row) => Array.from(row, (value) => value ?? ""));
}
export function pasteCells(
  t: TableData,
  r: number,
  c: number,
  plain: string | string[][],
): TableData {
  const block = typeof plain === "string" ? parseTSV(plain) : plain;
  if (
    !Number.isInteger(r) ||
    r < 0 ||
    !Number.isInteger(c) ||
    c < 0 ||
    !block.length
  )
    throw blockLimit();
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
    out.colIds?.push(crypto.randomUUID());
    for (const row of out.cells) row.push({ text: "" });
  }
  while (out.rows.length < r + block.length) {
    out.rows.push(1);
    out.rowIds?.push(crypto.randomUUID());
    out.cells.push(out.cols.map(() => ({ text: "" })));
  }
  block.forEach((row, i) =>
    row.forEach((text, j) => {
      out.cells[r + i][c + j].text = text;delete out.cells[r+i][c+j].rating;
    }),
  );
  return out;
}

export function decisionMatrix():TableData{
 const t=makeTable(5,4);
 t.cols[0]=1.25;t.rows[0]=1.5;
 t.ratings=[{...entry("dafür","#27603c"),symbol:"+"},{...entry("offen","#83641e"),symbol:"○"},{...entry("dagegen","#a33143"),symbol:"−"}];
 for(const [r,row] of t.cells.entries())for(const [c,cell] of row.entries()){
   if(!r||!c)Object.assign(cell,{text:r?"Kriterium "+r:c?"Alternative "+c:"",bold:true,fill:"#eef3ee",align:"center"});
 }
 return t;
}
export function setRatings(t:TableData,values:KeyEntry[]){
 const next=structuredClone(t);
 next.ratings=values.map(v=>({...v,symbol:v.symbol??"?"}));
 for(const row of next.cells)for(const cell of row)if(cell.rating&&!values.some(v=>v.id===cell.rating))delete cell.rating;
 return next;
}
export function cycleRating(t:TableData,r:number,c:number){
 const cell=t.cells[r]?.[c],values=t.ratings;
 if(!cell||!r||!c||!values)return t;
 const next=structuredClone(t),index=values.findIndex(v=>v.id===cell.rating)+1;
 const pick=values[index];
 if(pick)next.cells[r][c].rating=pick.id;
 else delete next.cells[r][c].rating;
 return next;
}
