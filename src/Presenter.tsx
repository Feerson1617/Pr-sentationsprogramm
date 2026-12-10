import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Doc, Clock } from "./model";
import { steps } from "./board";
import { FittedSlide } from "./SlideView";
export function Presenter({
  win,
  doc,
  index,
  clocks,
  step,
  blanked,
  advance,
  uncovered,
  closed,
}: {
  win: Window;
  doc: Doc;
  index: number;
  clocks: Record<string, Clock>;
  step: number;
  blanked: boolean;
  advance: (d: number) => void;
  uncovered: string[];
  closed: () => void;
}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const d = win.document;
    d.title = "Folio · Referentenansicht";
    const base = d.createElement("base");
    base.href = location.href;
    d.head.append(base);
    for (const n of document.querySelectorAll('style,link[rel="stylesheet"]'))
      d.head.append(n.cloneNode(true));
    const main = d.createElement("main");
    d.body.replaceChildren(main);
    setTarget(main);
    win.addEventListener("beforeunload", closed);
    return () => {
      win.removeEventListener("beforeunload", closed);
      if (!win.closed) win.close();
    };
  }, [win]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (["ArrowRight", "PageDown"].includes(e.key)) {
        e.preventDefault();
        advance(1);
      }
      if (["ArrowLeft", "PageUp"].includes(e.key)) {
        e.preventDefault();
        advance(-1);
      }
    };
    win.addEventListener("keydown", handler);
    return () => win.removeEventListener("keydown", handler);
  }, [advance, win]);
  if (!target) return null;
  const slide = doc.slides[index];
  return createPortal(
    <div className="presenter">
      <header>
        <h2>Referentenansicht</h2>
        <span>
          {index + 1} / {doc.slides.length}
        </span>
      </header>
      <div className="presenter-slides">
        <section>
          <h3>
            {blanked ? "Präsentationsfläche ausgeblendet" : "Aktuelle Folie"}
          </h3>
          <div style={{ aspectRatio: doc.width / doc.height }}>
            <FittedSlide
              uncovered={uncovered}
              doc={doc}
              slide={slide}
              step={step}
              clocks={clocks}
            />
          </div>
        </section>
        {doc.slides[index + 1] && (
          <section>
            <h3>Als Nächstes</h3>
            <div style={{ aspectRatio: doc.width / doc.height }}>
              <FittedSlide
                uncovered={uncovered}
                doc={doc}
                slide={doc.slides[index + 1]}
                step={0}
              />
            </div>
          </section>
        )}
      </div>
      <h3>Notizen</h3>
      <p>{slide.notes || "Keine Notizen"}</p>
      <footer>
        <button disabled={!index && !step} onClick={() => advance(-1)}>
          <ArrowLeft />
          Zurück
        </button>
        <button
          disabled={
            index === doc.slides.length - 1 &&
            !steps(doc, slide).some((n) => n > step)
          }
          onClick={() => advance(1)}
        >
          Weiter
          <ArrowRight />
        </button>
      </footer>
    </div>,
    target,
  );
}
