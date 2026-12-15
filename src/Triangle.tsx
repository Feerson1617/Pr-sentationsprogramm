import React, { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Floating } from "./Floating";
import type { Item } from "./model";
import type {
  ValueSquare,
  ValueAction,
  ValuePoint,
  Triangle,
} from "./value-square";
import { AssessmentArt } from "./AssessmentArt";
import { defaultAssessment, valueLimit } from "./value-square";
import { MethodPrint } from "./MethodLabels";
import { shares, percentages, triangleLayout, tagBoxes } from "./method-layout";

type Commit = (a: ValueAction) => void;
export type TriangleProps = {
  it: Item;
  plan: ValueSquare;
  active?: number;
  commit?: Commit;
  select?: (id: number) => void;
  size?: number;
  boxes?: ReturnType<typeof tagBoxes>;
};
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
export function TriangleArt(props: TriangleProps) {
  return props.plan.triangle?.assessment ? (
    <AssessmentArt {...props} />
  ) : (
    <RelativeArt {...props} />
  );
}
function RelativeArt({
  it,
  plan,
  active,
  commit,
  select,
  size,
  boxes,
}: TriangleProps) {
  const { w, h } = it,
    t = plan.triangle!,
    geo = triangleLayout(w, h),
    corners = geo.corners;
  const [preview, setPreview] = useState<{
    id: number;
    point: ValuePoint;
  } | null>(null);
  const drag = useRef<{
    id: number;
    pointer: number;
    x: number;
    y: number;
  } | null>(null);
  const r = Math.max(5, Math.min(w, h) * 0.016);
  const tags =
    boxes ?? tagBoxes(w, h, plan, Math.max(16, Math.min(w, h) * 0.062));
  const positions = plan.positions.map((p) =>
    preview?.id === p.id ? { ...p, ...preview.point } : p,
  );
  const selected = positions.find((p) => p.id === active);
  function point(e: React.PointerEvent<SVGSVGElement>, clip = false) {
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return null;
    const xy = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    return geo.weights(xy, clip);
  }
  function start(e: React.PointerEvent<SVGSVGElement>) {
    if (!commit || !e.isPrimary || e.button !== 0 || e.ctrlKey) return;
    const id = Number(
      (e.target as Element)
        .closest("[data-triangle-point]")
        ?.getAttribute("data-triangle-point"),
    );
    if (!id && !point(e)) return;
    stop(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function end(e: React.PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!commit || !d || d.pointer !== e.pointerId) return;
    stop(e);
    drag.current = null;
    setPreview(null);
    const p = point(e, !!d.id);
    if (!p || e.type === "pointercancel") return;
    if (d.id) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 3) {
        commit({ type: "move", id: d.id, ...p });
        if (active !== d.id) select?.(d.id);
      } else select?.(d.id);
    } else if (positions.length < valueLimit) {
      commit({ type: "add", ...p });
      select?.(plan.next);
    }
  }
  const grid = (
    i: number,
    f: number,
    color: string,
    width: number,
    dash?: string,
  ) => {
    const [u, v] = geo.parallel(i, f);
    return (
      <line
        key={i + "-" + f}
        x1={u.x}
        y1={u.y}
        x2={v.x}
        y2={v.y}
        stroke={color}
        strokeDasharray={dash}
        strokeWidth={width}
      />
    );
  };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={w}
      height={h}
      viewBox={"0 0 " + w + " " + h}
      role="img"
      aria-label="Nachhaltigkeitsdreieck"
      data-triangle={it.id}
      style={{ touchAction: commit ? "none" : undefined }}
      onPointerDown={start}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d?.id && d.pointer === e.pointerId) {
          const p = point(e, true);
          if (p) setPreview({ id: d.id, point: p });
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <rect width={w} height={h} rx={8} fill={t.background} />
      <polygon
        data-triangle-area=""
        points={corners.map((p) => p.x + "," + p.y).join(" ")}
        stroke={t.line}
        strokeWidth={t.stroke}
        fill={t.background}
        strokeLinejoin="round"
        style={{ cursor: commit ? "crosshair" : undefined }}
      />
      {t.grid && (
        <g data-triangle-grid="" opacity=".29">
          {corners.map((_, i) =>
            Array.from({ length: 9 }, (_, j) =>
              grid(i, (j + 1) / 10, t.line, Math.max(0.7, t.stroke * 0.3)),
            ),
          )}
        </g>
      )}
      {t.guides && (
        <g data-triangle-guides="">
          {corners.map((_, i) =>
            grid(
              i,
              selected ? shares(selected)[i] : 1 / 3,
              t.colors[i],
              Math.max(1, t.stroke * 0.65),
              "7 5",
            ),
          )}
        </g>
      )}
      {corners.map((c, i) => (
        <circle
          key={i}
          cx={c.x}
          cy={c.y}
          r={Math.max(r * 0.78, t.stroke)}
          stroke="white"
          strokeWidth={2}
          fill={t.colors[i]}
        />
      ))}
      {positions.map((p) => {
        const a = geo.point(p),
          b = tags.get(p.id)!;
        return (
          (commit || p.mode !== "none") && (
            <line
              key={p.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={t.line}
              strokeWidth={active === p.id ? 2 : 1.2}
              opacity={active && active !== p.id ? 0.35 : 0.85}
              strokeDasharray="4 4"
            />
          )
        );
      })}
      {[...positions]
        .sort((a, b) => Number(a.id === active) - Number(b.id === active))
        .map((p) => {
          const { x, y } = geo.point(p);
          return (
            <g
              key={p.id}
              data-triangle-point={p.id}
              data-shares={shares(p).join(" ")}
              style={{ cursor: commit ? "grab" : undefined }}
            >
              {active === p.id && (
                <circle
                  cx={x}
                  cy={y}
                  r={r * 1.6}
                  stroke="#24332b"
                  fill="white"
                  strokeWidth={2}
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={p.color}
                stroke="#263b32"
                strokeWidth={1.6}
                opacity={active && active !== p.id ? 0.52 : 1}
              />
              {commit && (
                <circle
                  cx={x}
                  cy={y}
                  r={Math.max((size ?? 0) / 2, r)}
                  fill="transparent"
                />
              )}
            </g>
          );
        })}
      {!commit && <MethodPrint it={it} plan={plan} boxes={tags} />}
    </svg>
  );
}

export function TriangleSettings({
  it,
  plan,
  active,
  size,
  commit,
}: {
  it: Item;
  plan: ValueSquare;
  active?: number;
  size: number;
  commit: Commit;
}) {
  const ref = useRef<HTMLButtonElement>(null),
    [open, show] = useState(false);
  const t = plan.triangle!,
    group = plan.positions.find((p) => p.id === active);
  useEffect(() => {
    const edit = (e: Event) => {
      if ((e as CustomEvent).detail === it.id) show(true);
    };
    window.addEventListener("folio-triangle", edit);
    return () => window.removeEventListener("folio-triangle", edit);
  }, [it.id]);
  const patch = (patch: Partial<Triangle>) =>
    commit({ type: "triangle", patch });
  const a = t.assessment;
  const settings = (changes: Partial<NonNullable<Triangle["assessment"]>>) =>
    patch({ assessment: { ...a!, ...changes } });
  function slider(
    label: string,
    value: number,
    min: number,
    max: number,
    set: (n: number) => void,
  ) {
    return (
      <label className="toggle">
        {label}
        <input
          type="range"
          min={min}
          max={max}
          aria-label={label}
          key={value}
          defaultValue={value}
          onPointerUp={(e) => set(e.currentTarget.valueAsNumber)}
          onKeyUp={(e) => set(e.currentTarget.valueAsNumber)}
        />
      </label>
    );
  }
  function color(label: string, value: string, set: (color: string) => void) {
    return (
      <label key={label} className="toggle">
        {label}
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(e) => {
            if (e.target.value !== value) set(e.target.value);
          }}
        />
      </label>
    );
  }
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="triangle-settings"
        style={{ width: size, height: size }}
        onPointerDown={stop}
        aria-label="Dreieck gestalten"
        title="Dreieck gestalten"
        onClick={() => show(!open)}
      >
        <SlidersHorizontal />
      </button>
      {open && ref.current && (
        <Floating
          anchor={ref.current}
          close={() => show(false)}
          className="popup value-options triangle-options"
          label="Nachhaltigkeitsdreieck gestalten"
        >
          {!plan.positions.length && (
            <label className="toggle">
              Relative Anteile (100 %)
              <input
                type="checkbox"
                checked={!a}
                onChange={(e) =>
                  patch({
                    assessment: e.target.checked
                      ? undefined
                      : defaultAssessment(),
                    guides: false,
                    grid: false,
                  })
                }
              />
            </label>
          )}
          {a ? (
            <>
              <strong>Drei unabhängige Achsen</strong>
              <label className="toggle">
                Farbfelder
                <input
                  type="checkbox"
                  checked={a.fields}
                  onChange={(e) => settings({ fields: e.target.checked })}
                />
              </label>
              {a.fields && (
                <>
                  <div className="assessment-inks">
                    {a.inks.map((ink, i) =>
                      color(
                        "Feld " + ["oben", "links", "rechts"][i],
                        ink,
                        (c) =>
                          settings({
                            inks: a.inks.map((v, j) => (i === j ? c : v)),
                          }),
                      ),
                    )}
                  </div>
                  {slider("Farbintensität", a.opacity, 0, 100, (opacity) =>
                    settings({ opacity }),
                  )}
                </>
              )}
              {slider("Gruppenlinien", a.width, 1, 16, (width) =>
                settings({ width }),
              )}
            </>
          ) : (
            <>
              <strong>Relative Schwerpunkte</strong>
              {group &&
                percentages(group).map((n, i) => (
                  <div key={i}>
                    {t.dimensions[i] || "Dimension " + (i + 1)} · {n} %
                  </div>
                ))}
              <label className="toggle">
                Skalierungsraster
                <input
                  type="checkbox"
                  checked={t.grid}
                  onChange={(e) => patch({ grid: e.target.checked })}
                />
              </label>
            </>
          )}
          <label className="toggle">
            Hilfslinien
            <input
              type="checkbox"
              checked={t.guides}
              onChange={(e) => patch({ guides: e.target.checked })}
            />
          </label>
          {a && t.guides && (
            <>
              <div className="method-modes">
                {a.rings.map((visible, i) => (
                  <button
                    type="button"
                    key={i}
                    aria-label={"Hilfslinie " + (i + 1)}
                    aria-pressed={visible}
                    onClick={() =>
                      settings({
                        rings: a.rings.map((v, j) => (i === j ? !v : v)),
                      })
                    }
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <label className="toggle">
                Gestrichelt
                <input
                  type="checkbox"
                  checked={a.dashed}
                  onChange={(e) => settings({ dashed: e.target.checked })}
                />
              </label>
            </>
          )}
          <label>
            Linienstärke{" "}
            <input
              type="range"
              min={1}
              max={16}
              aria-label="Linienstärke"
              key={t.stroke}
              defaultValue={t.stroke}
              onPointerUp={(e) =>
                patch({ stroke: e.currentTarget.valueAsNumber })
              }
              onKeyUp={(e) => patch({ stroke: e.currentTarget.valueAsNumber })}
            />
          </label>
          {t.colors.map((c, i) =>
            color("Farbe " + ["oben", "links", "rechts"][i], c, (value) =>
              patch({
                colors: t.colors.map((old, j) => (j === i ? value : old)),
              }),
            ),
          )}
          {color("Linienfarbe", t.line, (line) => patch({ line }))}
          {color("Hintergrund", t.background, (background) =>
            patch({ background }),
          )}
        </Floating>
      )}
    </>
  );
}
