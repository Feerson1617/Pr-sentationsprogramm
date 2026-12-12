import { fonts, type Doc, type Item } from "./model";

export interface Design {
  font?: string;
  size?: number;
  color?: string;
  bg?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  palette?: string[];
}
export const designDefaults = {
  font: fonts[0],
  size: 30,
  color: "#252821",
  bg: "#faf7ef",
  fill: "#cf7955",
  stroke: "#93462c",
  strokeWidth: 0,
  palette: ["#faf7ef", "#252821", "#476453", "#cf7955"],
};
const hex = (s: unknown) => typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
export function validDesign(d: Design) {
  return (
    !!d &&
    typeof d === "object" &&
    !Array.isArray(d) &&
    Object.entries(d).every(([k, v]) => {
      if (k === "palette")
        return Array.isArray(v) && v.length <= 8 && v.every(hex);
      if (k === "font") return fonts.includes(v);
      if (k === "size" || k === "strokeWidth")
        return (
          Number.isFinite(v) &&
          v >= (k === "size" ? 1 : 0) &&
          v <= (k === "size" ? 4096 : 128)
        );
      return ["bg", "color", "fill", "stroke"].includes(k) && hex(v);
    })
  );
}
export function styleItem(it: Item, d?: Design) {
  if (!d || it.locked) return it;
  const keys =
    it.kind === "chart"
      ? (["font", "color"] as const)
      : it.kind === "text" || it.kind === "table"
        ? (["font", "size", "color"] as const)
        : it.kind === "shape"
          ? ([
              "fill",
              "stroke",
              "strokeWidth",
              "font",
              "size",
              "color",
            ] as const)
          : [];
  for (const key of keys as (keyof Design)[])
    if (d[key] !== undefined) Object.assign(it, { [key]: d[key] });
  return it;
}
export function applyDesign(doc: Doc) {
  for (const sl of doc.slides) {
    if (doc.design?.bg && !sl.bgAsset) sl.bg = doc.design.bg;
    for (const obj of sl.items) styleItem(obj, doc.design);
  }
}
