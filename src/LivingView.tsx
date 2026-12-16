import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Plus, Layers, ListFilter } from "lucide-react";
import { Floating } from "./Floating";
import type { Item } from "./model";
import type { Workshop } from "./workshop";
import { Legend } from "./MethodUI";
import type { LivingAction, Binding } from "./living";
import { local, isLine } from "./connectors";
import { markBox } from "./references";

export function Dock({
  it,
  save,
  act,
  whole,
}: {
  it: Item;
  save?: (b: Workshop) => void;
  act?: (id: string, action: LivingAction) => void;
  whole: boolean;
}) {
  const b = it.workshop!,
    living = b.mode === "living";
  const [popup, open] = useState<HTMLElement>();
  const k = Math.min(it.w / (living ? 330 : 274), it.h / (living ? 176 : 157));
  return (
    <div
      data-dock={b.mode}
      className="card-board living-dock"
      style={{
        width: it.w / k,
        height: it.h / k,
        transform: "scale(" + k + ")",
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {save ? (
        <input
          aria-label="Methodentitel"
          maxLength={180}
          value={b.title}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => save({ ...b, title: e.target.value })}
        />
      ) : (
        <strong>{b.title}</strong>
      )}
      <div className="method-key">
        {b.legend.map((e) => (
          <span key={e.id}>
            <i style={{ background: e.color }} />
            {e.name}
          </span>
        ))}
      </div>
      {save && (
        <div
          className="method-strip"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {living && (
            <>
              <button
                className="add-work-card"
                onClick={() => act?.(it.id, "statement")}
              >
                <Plus />
                Aussage
              </button>
              <button
                title={
                  whole ? "Einzeln bearbeiten" : "Gesamte Methode auswählen"
                }
                aria-pressed={whole}
                onClick={() => act?.(it.id, whole ? "single" : "whole")}
              >
                <Layers />
                {whole ? "Einzeln" : "Gesamt"}
              </button>
            </>
          )}
          <button
            title="Farblegende bearbeiten"
            onClick={(e) => open(e.currentTarget)}
          >
            <ListFilter />
            {!living && "Bearbeiten"}
          </button>
        </div>
      )}
      {popup && save && (
        <Floating
          anchor={popup}
          label="Farblegende"
          close={() => open(undefined)}
          className="method-popup"
        >
          <Legend
            entries={b.legend}
            change={(legend) => save({ ...b, legend })}
          />
          <button className="method-ok" onClick={() => open(undefined)}>
            Fertig
          </button>
        </Floating>
      )}
    </div>
  );
}
export function Aim({
  source,
  items,
  point,
  finish,
}: {
  source: Item;
  items: Item[];
  point: (e: PointerEvent) => { x: number; y: number };
  finish: (b?: Binding) => void;
}) {
  const [draft, set] = useState<Binding>();
  const drag = useRef<{ pointer: number; b: Binding } | undefined>(undefined);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish();
      }
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  });
  function start(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const start = point(e);
    const target = items
      .slice()
      .reverse()
      .find((i) => {
        if (
          i === source ||
          i.id === source.id ||
          isLine(i) ||
          i.global ||
          i.workshop?.mode === "living" ||
          (i.living && i.living !== source.living)
        )
          return false;
        const a = local(i, start);
        return a.x >= 0 && a.y >= 0 && a.x <= 1 && a.y <= 1;
      });
    if (!target) return;
    const img =
      target.kind === "image"
        ? e.currentTarget.parentElement?.querySelector<HTMLImageElement>(
            '[data-item="' + CSS.escape(target.id) + '"] img',
          )
        : undefined;
    const image = img?.naturalWidth
      ? { w: img.naturalWidth, h: img.naturalHeight }
      : undefined;
    const b = {
      source: source.id,
      target: target.id,
      start,
      end: start,
      image,
    };
    drag.current = { pointer: e.pointerId, b };
    set(b);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent, commit = false) {
    const current = drag.current;
    if (!current || current.pointer !== e.pointerId) return;
    e.stopPropagation();
    const end = point(e),
      { b } = current;
    const next = {
      ...b,
      end: Math.hypot(end.x - b.start.x, end.y - b.start.y) > 6 ? end : b.start,
    };
    if (commit) {
      drag.current = undefined;
      finish(next);
    } else set(next);
  }
  function cancel() {
    drag.current = undefined;
    set(undefined);
  }
  return (
    <div
      className="reference-aim"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={(e) => move(e, true)}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      <button
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => finish()}
      >
        Bezugspunkt antippen oder Bereich aufziehen · Abbrechen
      </button>
      {draft && (
        <div
          style={{
            position: "absolute",
            pointerEvents: "none",
            left: Math.min(draft.start.x, draft.end.x),
            top: Math.min(draft.start.y, draft.end.y),
            width: Math.abs(draft.end.x - draft.start.x),
            height: Math.abs(draft.end.y - draft.start.y),
            border: "3px dashed #286246",
          }}
        />
      )}
    </div>
  );
}
export function Marker({ edge, target }: { edge: Item; target: Item }) {
  const mark = edge.connection!.ends[1].mark!;
  const box = markBox(target, mark);
  if (!box) return null;
  const w = Math.max(14, box.w * target.w),
    h = Math.max(14, box.h * target.h);
  return (
    <div
      className="reference-mark"
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <div
        style={{
          position: "absolute",
          left: target.x,
          top: target.y,
          width: target.w,
          height: target.h,
          transform: "rotate(" + target.rotation + "deg)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: (box.x + box.w / 2) * target.w - w / 2,
            top: (box.y + box.h / 2) * target.h - h / 2,
            width: w,
            height: h,
            border: "3px solid " + edge.stroke,
            borderRadius: box.w || box.h ? 4 : "50%",
            boxShadow: "0 0 0 2px #fff",
            background: edge.stroke + "20",
          }}
        />
      </div>
    </div>
  );
}
