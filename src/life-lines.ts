import type { Chart } from "./chart";
import { cardColors } from "./workshop";

export function lifeLines(): Chart {
  return {
    type: "line",
    numeric: false,
    xScale: "category",
    xLabel: "Ereignisse",
    yLabel: "Bewertung",
    legend: true,
    colors: [cardColors[0]],
    life: {
      ticks: ["sehr niedrig", "niedrig", "mittel", "hoch", "sehr hoch"],
      widths: [5],
    },
    data: [
      ["Ereignisse", "Gruppe 1"],
      ...Array.from({ length: 5 }, (_, i) => ["Ereignis " + (i + 1), ""]),
    ],
  };
}
export function validLife(c: Chart) {
  const l = c.life;
  return (
    !!l &&
    c.type === "line" &&
    !c.source &&
    !c.numeric &&
    c.xScale === "category" &&
    !!c.colors &&
    c.colors.length === c.data[0].length - 1 &&
    Array.isArray(l.ticks) &&
    l.ticks.length === 5 &&
    l.ticks.every((t) => typeof t === "string" && t.length <= 100) &&
    (l.covers === undefined ||
      (Array.isArray(l.covers) &&
        l.covers.length === c.data[0].length - 1 &&
        l.covers.every(
          (v) =>
            v === null ||
            (typeof v === "string" && v.length > 0 && v.length <= 100),
        ) &&
        new Set(l.covers.filter(Boolean)).size ===
          l.covers.filter(Boolean).length)) &&
    Array.isArray(l.widths) &&
    l.widths.length === c.data[0].length - 1 &&
    l.widths.every((n) => Number.isFinite(n) && n >= 1 && n <= 18) &&
    c.data.length > 1 &&
    c.data
      .slice(1)
      .every((row) =>
        row
          .slice(1)
          .every(
            (s) =>
              s === "" ||
              (s.trim() !== "" && Number.isFinite(+s) && Math.abs(+s) <= 1),
          ),
      )
  );
}
export function addLifeLine(c: Chart) {
  const i = c.data[0].length - 1;
  if (i >= 63) return;
  c.data.forEach((row, r) => row.push(r ? "" : "Gruppe " + (i + 1)));
  c.life!.covers?.push(null);
  c.life!.widths.push(5);
  c.colors!.push(cardColors[i % cardColors.length]);
  c.visibleSeries?.push(i);
}
export function removeLifeLine(c: Chart, i: number) {
  if (c.data[0].length <= 2) return;
  c.data.forEach((row) => row.splice(i + 1, 1));
  c.life!.covers?.splice(i, 1);
  c.life!.widths.splice(i, 1);
  c.colors!.splice(i, 1);
  c.visibleSeries = c.visibleSeries
    ?.filter((k) => k !== i)
    .map((k) => (k > i ? k - 1 : k));
}
export const lifePage = 10;
export const lifeCount = (c: Chart) =>
  Math.ceil((c.data.length - 1) / lifePage);
export const lifePrint = new WeakMap<Chart, number>();
export function lifeView(c: Chart, page: number) {
  if (c.data.length <= lifePage + 1) return c;
  return {
    ...c,
    data: [
      c.data[0],
      ...c.data.slice(1 + page * lifePage, 1 + (page + 1) * lifePage),
    ],
  };
}
