import { bounded, liveMark } from "./live-phase";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { TableElement } from "./TableElement";
import { ShapeLabel, TextBody } from "./SlideView";
import { clippedCells, captionClipped } from "./text-fit";
import { stackItems } from "./layers";
import { outsideSlide } from "./geometry";
import { resolveLine } from "./connectors";
import type { Doc, Item } from "./model";
import type {QualityFinding} from "./quality-findings";

import { displayedSeries, legendLayout } from "./chart";
const checkItem = (it: Item) =>
  !it.hidden &&
  (it.kind === "table" ||
    it.kind === "chart" ||
    ((it.kind === "shape" || it.kind === "text") && !!it.html));

// Lay out only text-bearing tables and shapes at slide scale, including slides not currently open.
export async function readabilityIssues(doc: Doc, signal?: AbortSignal, onFinding?:(finding:QualityFinding)=>void) {
  const issues: string[] = [];
  if (!doc.slides.some((sl) => sl.items.some(checkItem))) return issues;
  const host = document.createElement("div");
  host.className = "readability-probe";
  host.inert = true;
  host.setAttribute("aria-hidden", "true");
  document.body.append(host);
  const root = createRoot(host);
  try {
    for (const [index, sl] of doc.slides.entries()) {
      if (signal && index % 8 === 7) await new Promise((r) => setTimeout(r, 0));
      signal?.throwIfAborted();
      const items = stackItems(doc, sl),
        targets = new Map(items.map((it) => [it.id, it]));
      const relevant = items
        .filter(checkItem)
        .map((it) => resolveLine(it, targets));
      if (!relevant.length) continue;
      flushSync(() =>
        root.render(
          relevant.map((it) => (
            <div
              key={it.id}
              style={{ width: it.w, height: it.h, position: "relative" }}
            >
              {it.kind === "table" ? (
                <TableElement it={it} />
              ) : it.kind === "text" ? (
                <TextBody it={it} editing={false} />
              ) : it.kind === "chart" ? null : (
                <ShapeLabel it={it} editing={false} />
              )}
            </div>
          )),
        ),
      );
      // Force layout before awaiting web fonts, so fonts used only on later slides also load.
      void host.offsetHeight;
      if (signal) liveMark("Schriftinitialisierung beginnt");
      await (signal
        ? bounded(document.fonts.ready, 8000, "Das Laden der Schriften", signal)
        : document.fonts.ready);
      if (signal) liveMark("Schriftinitialisierung beendet");
      const slideName =
        "Folie " + (index + 1) + (sl.name ? " · " + sl.name : "");
      let tableNumber = 0;
      for (const [n, it] of relevant.entries()) {
        const element = host.children[n] as HTMLElement;
        const add=(message:string)=>{
          issues.push(message);
          onFinding?.({severity:"problem",message,slideId:sl.id,itemId:it.id});
        };
        if (
          (it.kind === "shape" || it.kind === "text") &&
          outsideSlide(it, doc.width, doc.height)
        )
          add(slideName + " · Text ragt über den Folienrand.");
        if (it.kind === "chart" && it.chart) {
          const c = it.chart,
            info = displayedSeries(c),
            layout = legendLayout(c, it.w),
            title = slideName + " · " + (c.title || "Diagramm"),
            capacity = Math.max(
              4,
              Math.floor(
                (it.w / layout.cols - layout.font - 9) / (layout.font * 0.64),
              ),
            );
          if (outsideSlide(it, doc.width, doc.height))
            add(title + " ragt über den Folienrand.");
          if (
            layout.count &&
            info.indices.some((i) => c.data[0][i + 1].length > capacity)
          )
            add(
              title +
                " · Lange Legendennamen sind gekürzt und nummeriert. Für die Projektion gegebenenfalls das Diagramm verbreitern oder weniger Reihen auswählen.",
            );
        } else if (it.kind === "table") {
          const tableName = slideName + " · Tabelle " + ++tableNumber;
          if (outsideSlide(it, doc.width, doc.height))
            add(tableName + " ragt über den Folienrand.");
          const clipped = clippedCells(element);
          if (clipped.length) {
            const cells = clipped
              .slice(0, 4)
              .map((cell) => cell.getAttribute("aria-label"));
            add(
              tableName +
                " · Zelltext abgeschnitten (" +
                cells.join(" / ") +
                (clipped.length > 4
                  ? " und " + (clipped.length - 4) + " weitere"
                  : "") +
                ").",
            );
          }
        } else {
          const body = element.querySelector<HTMLElement>(".text-body");
          if (body && captionClipped(body))
            add(
              slideName +
                (it.kind === "text" ? " · Textfeld" : " · Formbeschriftung") +
                " abgeschnitten („" +
                (body.textContent ?? "").trim().slice(0, 38) +
                "“).",
            );
        }
      }
    }
  } finally {
    root.unmount();
    host.remove();
  }
  return issues;
}
