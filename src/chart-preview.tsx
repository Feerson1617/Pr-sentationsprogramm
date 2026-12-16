import { renderToStaticMarkup } from "react-dom/server";
import {lifeView} from "./life-lines";
import { ChartArt } from "./ChartArt";
import type { Item } from "./model";
export async function drawChart(
  c: CanvasRenderingContext2D,
  it: Item,
  palette?: string[],
) {
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      renderToStaticMarkup(<ChartArt it={it.chart?.life?{...it,chart:lifeView(it.chart,0)}:it} palette={palette} />),
    );
  await img.decode();
  c.drawImage(img, 0, 0, it.w, it.h);
}
