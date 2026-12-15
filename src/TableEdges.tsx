import { PersonalColors } from "./personal-colors";
import { useContext } from "react";
import { cellMinimum } from "./table-layout";
import {
  useRef,
  useState,
  useEffect,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { ContextMenu } from "./ContextMenu";
import type { Item } from "./model";
import type { TableData } from "./table";
import { tableLimit } from "./table";
import {
  alterTracks,
  formatCells,
  gridTracks,
  resizeGrid,
  type Axis,
  type CellRange,
} from "./table-edit";
interface Props {
  palette?: string[];
  it: Item;
  t: TableData;
  selection: CellRange;
  select: (s: CellRange) => void;
  preview: (v: { axis: Axis; weights: number[] } | null) => void;
  save: (t: TableData) => void;
}
export function TableEdges({
  palette,
  it,
  t,
  selection: s,
  select,
  preview,
  save,
}: Props) {
  const personal = useContext(PersonalColors);
  const [menu, setMenu] = useState<{
    axis: Axis;
    indices: number[];
    x: number;
    y: number;
  } | null>(null);
  const [extend, setExtend] = useState<Axis | null>(null);
  const drag = useRef<{
    pointer: number;
    axis: Axis;
    i: number;
    cx: number;
    cy: number;
    scale: number;
    base: TableData;
    weights: number[];
  } | null>(null);
  const [draft, setDraft] = useState<{ axis: Axis; weights: number[] } | null>(
    null,
  );
  const root = useRef<HTMLDivElement>(null);
  const [canvas, setCanvas] = useState({ scale: 1, width: 1280, height: 720 });
  useEffect(() => {
    const board = root.current?.closest<HTMLElement>(".slide-surface"),
      paper = board?.closest<HTMLElement>(".paper");
    if (!board || !paper) return;
    const measure = () =>
      setCanvas({
        scale: paper.getBoundingClientRect().width / board.offsetWidth,
        width: board.offsetWidth,
        height: board.offsetHeight,
      });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(paper);
    ro.observe(board);
    return () => ro.disconnect();
  }, []);
  const gap = it.strokeWidth ?? 0;
  useEffect(() => {
    const cancel = () => {
      if (drag.current) {
        drag.current = null;
        setDraft(null);
        preview(null);
      }
    };
    window.addEventListener("blur", cancel);
    return () => window.removeEventListener("blur", cancel);
  }, [preview]);
  function begin(e: PointerEvent<HTMLButtonElement>, axis: Axis, i: number) {
    if (e.button !== 0 || drag.current) return;
    e.preventDefault();
    e.stopPropagation();
    const board = e.currentTarget.closest<HTMLElement>(".slide-surface")!;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      pointer: e.pointerId,
      axis,
      i,
      cx: e.clientX,
      cy: e.clientY,
      scale: board.getBoundingClientRect().width / board.offsetWidth,
      base: it.table!,
      weights: t[axis],
    };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    e.stopPropagation();
    const dx = (e.clientX - d.cx) / d.scale,
      dy = (e.clientY - d.cy) / d.scale,
      rad = (it.rotation * Math.PI) / 180,
      col = d.axis === "cols";
    const delta = col
      ? dx * Math.cos(rad) + dy * Math.sin(rad)
      : -dx * Math.sin(rad) + dy * Math.cos(rad);
    d.weights = resizeGrid(
      d.base[d.axis],
      d.i,
      delta,
      col ? it.w : it.h,
      gap,
      d.axis,
      cellMinimum[d.axis] / d.scale,
    );
    const value = { axis: d.axis, weights: d.weights };
    setDraft(value);
    preview(value);
  }
  function end(e: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    e.stopPropagation();
    if (commit) move(e);
    drag.current = null;
    setDraft(null);
    preview(null);
    if (
      commit &&
      d.weights.some((v, i) => Math.abs(v - d.base[d.axis][i]) > 1e-8)
    )
      save({ ...d.base, [d.axis]: d.weights });
  }
  function change(
    axis: Axis,
    op: Parameters<typeof alterTracks>[2],
    indices: number[],
    at = 0,
  ) {
    const next = alterTracks(it.table!, axis, op, indices, at);
    if (next !== it.table) {
      save(next);
      const pos = Math.min(
        next[axis].length - 1,
        op === "insert"
          ? at
          : op === "duplicate"
            ? Math.max(...indices) + 1
            : indices[0],
      );
      select({
        id: it.id,
        r: axis === "rows" ? pos : Math.min(s.r, next.rows.length - 1),
        c: axis === "cols" ? pos : Math.min(s.c, next.cols.length - 1),
        axis,
        indices: op === "equal" ? indices : [pos],
      });
    }
    setMenu(null);
  }
  function choose(
    axis: Axis,
    i: number,
    x: number,
    y: number,
    shift: boolean,
    toggle: boolean,
  ) {
    const previous = s.axis === axis ? (s.indices ?? []) : [],
      anchor = axis === "rows" ? s.r : s.c;
    const mult = shift || extend === axis;
    const indices = mult
      ? Array.from(
          { length: Math.abs(i - anchor) + 1 },
          (_, n) => Math.min(i, anchor) + n,
        )
      : toggle && previous.length
        ? previous.includes(i) && previous.length > 1
          ? previous.filter((n) => n !== i)
          : [...new Set([...previous, i])]
        : [i];
    const leading = mult ? anchor : i;
    select({
      id: it.id,
      r: axis === "rows" ? leading : s.r,
      c: axis === "cols" ? leading : s.c,
      axis,
      indices,
    });
    setExtend(null);
    setMenu({ axis, indices, x, y });
  }
  return (
    <div
      ref={root}
      className="table-edges"
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {(["rows", "cols"] as const).map((axis) => {
        const col = axis === "cols",
          length = col ? it.w : it.h,
          tracks = gridTracks(
            draft?.axis === axis ? draft.weights : t[axis],
            length,
            gap,
            cellMinimum[axis],
          ),
          label = col ? "Spalte" : "Zeile";
        const axisClass = col ? "col" : "row",
          position = (pos: number): CSSProperties =>
            col ? { left: pos } : { top: pos };
        const compact = tracks.some((k) => k.width * canvas.scale < 40);
        const angle = (it.rotation * Math.PI) / 180,
          cos = Math.cos(angle),
          sin = Math.sin(angle);
        const outside = (x: number, y: number) => {
          const dx = x - it.w / 2,
            dy = y - it.h / 2,
            wx = it.x + it.w / 2 + dx * cos - dy * sin,
            wy = it.y + it.h / 2 + dx * sin + dy * cos;
          return wx < 0 || wy < 0 || wx > canvas.width || wy > canvas.height;
        };
        // Enlarged resize targets occupy the first 16–22 screen pixels
        // on either side. Prefer the opposite edge to covering the cells.
        const distance = (compact ? 62 : 44) / canvas.scale;
        const near = col
          ? [0, it.w].some((x) => outside(x, -distance))
          : [0, it.h].some((y) => outside(-distance, y));
        const far = near && (col
          ? [0, it.w].every((x) => !outside(x, it.h + distance))
          : [0, it.h].every((y) => !outside(it.w + distance, y)));
        return (
          <div
            key={axis}
            className={
              "edge-axis " +
              axisClass +
              (far ? " far" : near ? " inset" : "") +
              (compact ? " compact" : "")
            }
          >
            {tracks.map(({ start, end: pos, width }, i) => (
              <span key={i}>
                {i < tracks.length - 1 && (
                  <button
                    type="button"
                    className={"table-divider " + axisClass}
                    style={position(pos)}
                    aria-label={
                      label +
                      " " +
                      (i + 1) +
                      " " +
                      (col ? "breiter oder schmaler" : "höher oder niedriger")
                    }
                    onPointerDown={(e) => begin(e, axis, i)}
                    onPointerMove={move}
                    onPointerUp={(e) => end(e, true)}
                    onLostPointerCapture={(e) => end(e, false)}
                    onPointerCancel={(e) => end(e, false)}
                    onKeyDown={(e) => {
                      const d = col
                        ? { ArrowRight: 1, ArrowLeft: -1 }
                        : { ArrowDown: 1, ArrowUp: -1 };
                      const amount = d[e.key as keyof typeof d];
                      if (amount) {
                        e.preventDefault();
                        e.stopPropagation();
                        const weights = resizeGrid(
                          t[axis],
                          i,
                          amount * 4,
                          length,
                          gap,
                          axis,
                        );
                        if (weights !== t[axis])
                          save({ ...it.table!, [axis]: weights });
                      }
                    }}
                  />
                )}
                <button
                  className={
                    "track-select " +
                    axisClass +
                    (s.axis === axis && s.indices?.includes(i) ? " active" : "")
                  }
                  style={{
                    ...position(start + width / 2),
                    [col ? "maxWidth" : "maxHeight"]: width,
                  }}
                  aria-label={label + " " + (i + 1) + " auswählen"}
                  title={label + " " + (i + 1) + " · auswählen und bearbeiten"}
                  onClick={(e) =>
                    choose(
                      axis,
                      i,
                      e.clientX,
                      e.clientY,
                      e.shiftKey,
                      e.metaKey || e.ctrlKey,
                    )
                  }
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    choose(
                      axis,
                      i,
                      e.clientX,
                      e.clientY,
                      e.shiftKey,
                      e.metaKey || e.ctrlKey,
                    );
                  }}
                >
                  <i />
                </button>
              </span>
            ))}
            {tracks.length < tableLimit &&
              [0, ...tracks.map((k) => k.end)].map((pos, i) => (
                <button
                  key={i}
                  className={
                    "track-add " +
                    axisClass +
                    (i === (col ? s.c : s.r) + 1 ? " suggested" : "")
                  }
                  style={position(pos)}
                  aria-label={label + " an Position " + (i + 1) + " einfügen"}
                  title={label + " hier einfügen"}
                  onClick={() => change(axis, "insert", [], i)}
                >
                  +
                </button>
              ))}
          </div>
        );
      })}
      {menu &&
        createPortal(
          <ContextMenu x={menu.x} y={menu.y} close={() => setMenu(null)}>
            <small>
              {menu.indices.length}{" "}
              {menu.axis === "rows" ? "Zeile(n)" : "Spalte(n)"}
            </small>
            <div className="track-swatches" aria-label="Zellhintergrund">
              {Array.from(
                new Set([
                  ...personal.slice(0, 3),
                  ...(palette ?? ["#ffffff", "#d7e6d9", "#f6e2b9", "#dce7f2"]),
                ]),
              ).map((color, n) => (
                <button
                  key={n}
                  style={{ background: color }}
                  data-chosen-color={color}
                  title={"Zellhintergrund " + color}
                  onClick={() => {
                    save(formatCells(t, s, { fill: color }));
                    setMenu(null);
                  }}
                />
              ))}
            </div>
            <button
              onClick={() => {
                save(
                  formatCells(t, s, {
                    bold: !(
                      t.cells[s.r]?.[s.c]?.bold ?? (it.weight ?? 400) >= 700
                    ),
                  }),
                );
                setMenu(null);
              }}
            >
              Zelltext fett umschalten
            </button>
            <button
              onClick={() => {
                setExtend(menu.axis);
                setMenu(null);
              }}
            >
              Auswahl bis zum nächsten Randklick erweitern
            </button>
            <button
              disabled={t[menu.axis].length + menu.indices.length > tableLimit}
              onClick={() => change(menu.axis, "duplicate", menu.indices)}
            >
              Duplizieren
            </button>
            <button
              disabled={menu.indices.length < 2}
              onClick={() => change(menu.axis, "equal", menu.indices)}
            >
              Gleichmäßig verteilen
            </button>
            <button
              disabled={menu.indices.length >= t[menu.axis].length}
              onClick={() => change(menu.axis, "delete", menu.indices)}
            >
              Löschen
            </button>
          </ContextMenu>,
          document.body,
        )}
    </div>
  );
}
