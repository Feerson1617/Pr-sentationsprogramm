import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Pencil, Trash2, FilePlus2 } from "lucide-react";
import { SlideSurface } from "./SlideView";
import { Modal, type Ask } from "./ui";
import type { Doc, ResultSlide } from "./model";
import { methodPages } from "./method-print";
import { Pages } from "./MethodUI";
import { resultDocument } from "./results";

function View({ doc, state }: { doc: Doc; state: ResultSlide }) {
  const ref = useRef<HTMLDivElement>(null);
  const [page, go] = useState(0);
  const parts = useMemo(
    () => methodPages({ ...doc, slides: [state] }, [0]),
    [doc, state],
  );
  const i = Math.min(page, parts.pages.length - 1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const resize = () =>
      el.style.setProperty("--fit", String(el.clientWidth / doc.width));
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    return () => observer.disconnect();
  }, [doc.width]);
  return (
    <>
      <div
        className="result-surface"
        ref={ref}
        style={{ aspectRatio: doc.width + "/" + doc.height }}
        inert
      >
        <SlideSurface
          doc={parts.doc}
          slide={parts.doc.slides[parts.pages[i]]}
        />
      </div>
      <Pages
        page={i}
        count={parts.pages.length}
        change={go}
        label="Ausschnitt"
      />
    </>
  );
}
export function Results({
  doc,
  current,
  states,
  change,
  close,
  ask,
  insert,
  pdf,
}: {
  doc: Doc;
  current: ResultSlide;
  states: ResultSlide[];
  change: (states: ResultSlide[]) => void;
  close: () => void;
  ask: Ask;
  insert: (one: Doc) => void;
  pdf: (d: Doc) => void;
}) {
  const [left, a] = useState(states.at(-1)?.id ?? ""),
    [right, b] = useState("");
  const first = states.find((s) => s.id === left) ?? states.at(-1)!,
    second = states.find((s) => s.id === right) ?? current;
  async function rename(item: ResultSlide) {
    const r = await ask("Zwischenstand benennen", "Übernehmen", [
      { name: "name", label: "Name", initial: item.name },
    ]);
    if (!r) return;
    const name = r.name.trim().slice(0, 120);
    if (name && name !== item.name)
      change(states.map((s) => (s === item ? { ...s, name } : s)));
  }
  return (
    <Modal
      title="Zwischenstände vergleichen"
      className="result-modal"
      close={close}
      wide
    >
      <div className="result-pair">
        {[first, second].map((state, i) => (
          <section key={i}>
            <div className="result-actions">
              <select
                aria-label={i ? "Rechter Stand" : "Linker Stand"}
                value={state === current ? "" : state.id}
                onChange={(e) => (i ? b : a)(e.target.value)}
              >
                {states.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                {!!i && <option value="">Aktuell</option>}
              </select>
              {state !== current && (
                <>
                  <button title="Umbenennen" onClick={() => void rename(state)}>
                    <Pencil />
                  </button>
                  <button
                    title="Als eigene Folie übernehmen"
                    onClick={() => insert(resultDocument(doc, [state]))}
                  >
                    <FilePlus2 /> Als Folie
                  </button>
                  <button
                    title="Zwischenstand löschen"
                    onClick={() => {
                      if (states.length === 1) close();
                      change(states.filter((s) => s !== state));
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </div>
            <View key={state.id} doc={doc} state={state} />
          </section>
        ))}
      </div>
      <div className="result-actions">
        <span>
          Nur sichtbare Inhalte · Änderungen an der Folie bleiben getrennt.
        </span>
        <button onClick={() => pdf(resultDocument(doc, [first]))}>
          Linker Stand als PDF
        </button>
        <button
          className="primary"
          onClick={() => pdf(resultDocument(doc, [first, second]))}
        >
          Beide als PDF
        </button>
      </div>
    </Modal>
  );
}
