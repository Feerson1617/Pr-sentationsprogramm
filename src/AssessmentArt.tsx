import React, { useEffect, useId, useRef, useState } from "react";
import { MethodPrint } from "./MethodLabels";
import { tagBoxes, triangleLayout } from "./method-layout";
import { valueLimit, type ValuePoint } from "./value-square";
import type { TriangleProps } from "./Triangle";

const axes = ["x", "y", "z"] as const;
type Scores = Record<(typeof axes)[number], number>;
const points = (a: ValuePoint[]) => a.map((p) => p.x + "," + p.y).join(" ");
const mid = (a: ValuePoint, b: ValuePoint) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

export function AssessmentArt({
  it,
  plan,
  commit,
  active,
  select,
  size,
  boxes,
}: TriangleProps) {
  const { w, h } = it,
    t = plan.triangle!,
    a = t.assessment!,
    geo = triangleLayout(w, h),
    { center, corners, axis } = geo;
  const tags =
    boxes ?? tagBoxes(w, h, plan, Math.max(16, Math.min(w, h) * 0.062));
  const r = Math.max(5, Math.min(w, h) * 0.016),
    hit = Math.max(r * 1.6, (size ?? 0) / 2);
  const uid = "hatch" + useId().replace(/[^a-zA-Z0-9]/g, "") + "-";
  const [draft, setDraft] = useState<Partial<Scores>>({});
  const [preview, setPreview] = useState<{
    id: number;
    i: number;
    value: number;
  }>();
  const drag = useRef<{
    tapped: number;
    pointer: number;
    id: number;
    i: number;
    start: ValuePoint;
    offset: number;
  } | null>(null);
  const pending = Object.keys(draft).length;
  useEffect(() => {
    setDraft({});
    setPreview(undefined);
    drag.current = null;
  }, [it.id, !!commit, plan.next, plan.positions.length]);
  useEffect(() => {
    if (!pending) return;
    function cancel(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !(
          e.target instanceof Element &&
          e.target.closest("input,textarea,select,.floating,dialog")
        )
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setDraft({});
      }
    }
    window.addEventListener("keydown", cancel, true);
    return () => window.removeEventListener("keydown", cancel, true);
  }, [pending]);
  const groups = plan.positions
    .map((p) => {
      const values = [p.x, p.y, p.z!];
      if (preview?.id === p.id) values[preview.i] = preview.value;
      return { ...p, vertices: values.map((v, i) => axis(i, v)) };
    })
    .sort((u, v) => Number(u.id === active) - Number(v.id === active));
  function local(e: React.PointerEvent<SVGSVGElement>) {
    const ctm = e.currentTarget.getScreenCTM();
    return ctm
      ? new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
      : null;
  }
  function start(e: React.PointerEvent<SVGSVGElement>) {
    if (!commit || !e.isPrimary || e.button !== 0 || e.ctrlKey) return;
    const p = local(e);
    if (!p) return;
    // Resolve the nearest axis geometrically, even when large touch targets overlap.
    const distances = axes.map((_, i) => {
      const q = axis(i, geo.project(p, i));
      return Math.hypot(p.x - q.x, p.y - q.y);
    });
    const closest = Math.min(...distances);
    if (closest > hit) return;
    let i = distances.indexOf(closest);
    if (Math.hypot(p.x - center.x, p.y - center.y) < r)
      i = axes.findIndex((key) => draft[key] === undefined);
    const target = (e.target as Element).closest<SVGGElement>(
      "[data-triangle-point]",
    );
    const g = groups.find(
      (g) => g.id === Number(target?.dataset.trianglePoint),
    );
    // Taps always address the closest axis. A drag retains the grabbed
    // vertex even when other axes meet it at the centre.
    const tapped = i;
    if (g && target && !pending) i = Number(target.dataset.axis);
    const offset = g ? g[axes[i]]! - geo.project(p, i) : 0;
    stop(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      tapped,
      pointer: e.pointerId,
      id: pending ? 0 : (g?.id ?? 0),
      i,
      start: { x: e.clientX, y: e.clientY },
      offset,
    };
  }
  function update(e: React.PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    stop(e);
    const end = e.type !== "pointermove",
      p = local(e);
    if (end) {
      drag.current = null;
      setPreview(undefined);
    }
    if (
      !commit ||
      !p ||
      e.type === "pointercancel" ||
      e.type === "lostpointercapture"
    )
      return;
    const moved = Math.hypot(e.clientX - d.start.x, e.clientY - d.start.y) > 3;
    const id = moved ? d.id : 0,
      i = id ? d.i : d.tapped;
    const value = Math.max(
      0,
      Math.min(
        1,
        Math.round((geo.project(p, i) + (id ? d.offset : 0)) * 100) / 100,
      ),
    );
    if (!end) {
      if (moved) setPreview({ id, i, value });
      return;
    }
    if (id) {
      const g = plan.positions.find((g) => g.id === id);
      if (!g) return;
      if (g[axes[i]] !== value)
        commit({ type: "move", id, x: g.x, y: g.y, z: g.z, [axes[i]]: value });
      if (active !== id) select?.(id);
    } else if (groups.length < valueLimit) {
      const next = { ...draft, [axes[i]]: value };
      const { x, y, z } = next;
      if (x === undefined || y === undefined || z === undefined) setDraft(next);
      else {
        commit({ type: "add", x, y, z });
        setDraft({});
        select?.(plan.next);
      }
    } else if (d.id) select?.(d.id);
  }
  return (
    <>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={w}
        height={h}
        viewBox={"0 0 " + w + " " + h}
        role="img"
        aria-label="Nachhaltigkeitsdreieck"
        data-triangle={it.id}
        data-assessment=""
        style={{ touchAction: commit ? "none" : undefined }}
        onPointerDown={start}
        onPointerMove={update}
        onPointerUp={update}
        onPointerCancel={update}
        onLostPointerCapture={update}
      >
        <rect width={w} height={h} rx={8} fill={t.background} />
        {a.fields &&
          corners.map((c, i) => (
            <polygon
              key={i}
              data-field={i}
              fill={a.inks[i]}
              fillOpacity={a.opacity / 100}
              points={points([
                c,
                mid(c, corners[(i + 1) % 3]),
                center,
                mid(c, corners[(i + 2) % 3]),
              ])}
            />
          ))}
        <polygon
          data-triangle-area=""
          points={points(corners)}
          fill="none"
          stroke={t.line}
          strokeWidth={t.stroke}
          strokeLinejoin="round"
        />
        {t.guides &&
          a.rings.map(
            (visible, j) =>
              visible && (
                <polygon
                  key={j}
                  data-level={j + 1}
                  points={points(corners.map((_, i) => axis(i, (j + 1) / 5)))}
                  fill="none"
                  stroke={t.line}
                  strokeWidth={Math.max(1, t.stroke * 0.45)}
                  strokeOpacity={0.58}
                  strokeDasharray={a.dashed ? "6 5" : undefined}
                />
              ),
          )}
        {corners.map((c, i) => (
          <g key={i} style={{ cursor: commit ? "crosshair" : undefined }}>
            <line
              data-assessment-axis={i}
              x1={center.x}
              y1={center.y}
              x2={c.x}
              y2={c.y}
              stroke={t.colors[i]}
              strokeWidth={t.stroke}
            />
            <line
              x1={center.x}
              y1={center.y}
              x2={c.x}
              y2={c.y}
              stroke="transparent"
              strokeWidth={hit * 2}
            />
            <circle cx={c.x} cy={c.y} r={r * 0.75} fill={t.colors[i]} />
          </g>
        ))}
        {groups.map((g) => (
          <g key={g.id} opacity={active && active !== g.id ? 0.35 : 1}>
            {g.fill && (
              <polygon
                data-result-fill={g.id}
                points={points(g.vertices)}
                fill={g.color}
                opacity=".14"
              />
            )}
            {g.hatch && (
              <>
                <defs>
                  <pattern
                    id={uid + g.id}
                    width={14}
                    height={14}
                    patternUnits="userSpaceOnUse"
                    patternTransform={"rotate(" + (g.id % 2 ? 40 : -40) + ")"}
                  >
                    <path d="M 2 0 V 14" stroke={g.color} strokeWidth={2} />
                  </pattern>
                </defs>
                <polygon
                  data-result-hatch={g.id}
                  points={points(g.vertices)}
                  fill={"url(#" + uid + g.id + ")"}
                  opacity=".46"
                />
              </>
            )}
          </g>
        ))}
        {groups.map((g) => {
          const c = geo.point(g),
            b = tags.get(g.id)!;
          return (
            (commit || g.mode !== "none") && (
              <line
                key={g.id}
                x1={c.x}
                y1={c.y}
                x2={b.x}
                y2={b.y}
                stroke={g.color}
                strokeWidth={1.6}
                strokeDasharray="4 4"
              />
            )
          );
        })}
        {groups.map((g) => (
          <polygon
            key={g.id}
            data-result={g.id}
            points={points(g.vertices)}
            stroke={g.color}
            strokeWidth={a.width}
            strokeLinejoin="round"
            fill="none"
            opacity={active && active !== g.id ? 0.52 : 1}
          />
        ))}
        {groups.map((g) =>
          g.vertices.map((c, i) => (
            <g
              key={g.id + "-" + i}
              data-triangle-point={g.id}
              data-axis={i}
              style={{ cursor: commit ? "grab" : undefined }}
            >
              <circle
                cx={c.x}
                cy={c.y}
                r={r + (active === g.id ? 2 : 0)}
                fill={g.color}
                stroke="white"
                strokeWidth={2}
              />
              {commit && (
                <circle cx={c.x} cy={c.y} r={hit} fill="transparent" />
              )}
            </g>
          )),
        )}
        {commit &&
          axes.map((key, i) => {
            const v =
              preview?.id === 0 && preview.i === i ? preview.value : draft[key];
            if (v === undefined) return null;
            const c = axis(i, v);
            return (
              <circle
                key={i}
                data-pending={i}
                cx={c.x}
                cy={c.y}
                r={r * 1.2}
                stroke="#152e48"
                fill="white"
                strokeWidth={3}
                pointerEvents="none"
              />
            );
          })}
        {!commit && <MethodPrint it={it} plan={plan} boxes={tags} />}
      </svg>
      {commit && (
        <div
          className="value-instruction"
          style={{ fontSize: Math.max(8, Math.min(w, h) * 0.025) }}
          role="status"
        >
          {pending
            ? axes
                .map((k, i) =>
                  draft[k] === undefined
                    ? t.dimensions[i] || "Achse " + (i + 1)
                    : null,
                )
                .filter(Boolean)
                .join(" · ") + " antippen"
            : groups.length === valueLimit
              ? "Zwölf Gruppen erfasst"
              : "Drei Achsen antippen · Punkte zum Ändern ziehen"}
          {!!pending && (
            <button
              type="button"
              onPointerDown={stop}
              onClick={() => setDraft({})}
            >
              Abbrechen
            </button>
          )}
        </div>
      )}
    </>
  );
}
