import { labelRef } from "./keyboard-format";
import { labelStyle } from "./label-style";
import {MatrixKey} from "./MatrixKey";
import {cycleRating} from "./table";
import { Pencil, ChartColumnIncreasing, Plus } from "lucide-react";
import { presentationKey } from "./board";
import {displayedTableCell,statisticsColumn} from "./statistics";
import { clippedCells } from "./text-fit";
import { gridStyle } from "./table-layout";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { Item } from "./model";
import {
  cellTextLimit,
  clipboardCells,
  pasteCells,
  type TableData,
} from "./table";
import { inRange, type Axis, type CellRange } from "./table-edit";
import { TableEdges } from "./TableEdges";
export type CellSelection = CellRange;
export interface TableControls {
  diagram?: (it: Item, anchor: HTMLElement) => void;
  live: boolean;
  cell: CellSelection | null;
  select: (
    id: string,
    r: number,
    c: number,
    range?: Partial<CellRange>,
  ) => void;
  save: (id: string, table: TableData) => void;
  clear: () => void;
  report: (message: unknown) => void;
}
export function TableElement({
  it,
  controls,
  selected = false,
  editorMarks = false,
  beyondSlide = false,
  palette,
}: {
  it: Item;
  controls?: TableControls;
  selected?: boolean;
  editorMarks?: boolean;
  beyondSlide?: boolean;
  palette?: string[];
}) {
  const original = it.table!,
    grid = useRef<HTMLDivElement>(null),
    [editing, setEditing] = useState(""),
    // Keep an in-progress edit in the field. A render during input must not
    // restore the previous cell before Enter, Tab or blur can commit it.
    [initialText, setInitialText] = useState(""),
    editingKey = useRef(""),
    selectText = useRef(true),
    cellDrag = useRef<{ r: number; c: number; id: number } | null>(null);
  const t = original;
  const updateMarks = useCallback(() => {
    if (!grid.current || !editorMarks) return;
    const clipped = new Set(clippedCells(grid.current));
    for (const cell of grid.current.querySelectorAll<HTMLElement>(
      "[data-cell]",
    )) {
      const clippedNow = clipped.has(cell);
      if (cell.hasAttribute("data-clipped") === clippedNow) continue;
      cell.toggleAttribute("data-clipped", clippedNow);
      if (clippedNow) cell.title = "Zelltext abgeschnitten";
      else cell.removeAttribute("title");
    }
  }, [editorMarks]);
  useLayoutEffect(() => {
    const el = grid.current;
    if (!el) return;
    if (!editorMarks) {
      for (const cell of el.querySelectorAll("[data-clipped]")) {
        cell.removeAttribute("data-clipped");
        cell.removeAttribute("title");
      }
      return;
    }
    updateMarks();
    const observer = new ResizeObserver(updateMarks);
    observer.observe(el);
    document.fonts.addEventListener("loadingdone", updateMarks);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", updateMarks);
    };
  }, [
    original,
    it.w,
    it.h,
    it.size,
    it.leading,
    it.font,
    it.weight,
    it.strokeWidth,
    editing,
    editorMarks,
    updateMarks,
  ]);
  const preview = useCallback(
    (draft: { axis: Axis; weights: number[] } | null) => {
      const el = grid.current;
      if (!el) return;
      for (const axis of ["rows", "cols"] as const) {
        const weights = draft?.axis === axis ? draft.weights : original[axis];
        el.style[axis === "rows" ? "gridTemplateRows" : "gridTemplateColumns"] =
          gridStyle(
            weights,
            axis === "rows" ? it.h : it.w,
            it.strokeWidth ?? 0,
            axis,
          );
      }
      updateMarks();
    },
    [original, it.w, it.h, it.strokeWidth, updateMarks],
  );
  const writable = controls && !it.locked && !it.statisticsSource,
    current = controls?.cell?.id === it.id ? controls.cell : null;
  const sel = {
    ...current,
    id: it.id,
    r: Math.min(current?.r ?? 0, t.rows.length - 1),
    c: Math.min(current?.c ?? 0, t.cols.length - 1),
  };
  useEffect(() => {
    if (!selected) preview(null);
  }, [selected, preview]);
  const keyFor = (r: number, c: number) => r + "-" + c;
  function focus(r: number, c: number) {
    const el = grid.current?.querySelector<HTMLElement>(
      '[data-cell="' + keyFor(r, c) + '"]',
    );
    el?.focus({ preventScroll: true });
    const board = el?.closest<HTMLElement>(".scroll-table");
    if (el && board) {
      const b = board.getBoundingClientRect(),
        v = el.getBoundingClientRect(),
        scale = b.width / board.offsetWidth;
      const shift = (min: number, max: number, low: number, high: number) =>
        min < low ? min - low : max > high ? max - high : 0;
      board.scrollBy(
        shift(v.left, v.right, b.left, b.right) / scale,
        shift(v.top, v.bottom, b.top, b.bottom) / scale,
      );
    }
  }
  const dimensions = t.rows.length + "x" + t.cols.length;
  const previous = useRef(dimensions);
  useLayoutEffect(() => {
    if (previous.current !== dimensions && selected && !editingKey.current)
      focus(sel.r, sel.c);
    previous.current = dimensions;
  }, [dimensions, selected, sel.r, sel.c]);
  function choose(r: number, c: number, extend = false) {
    const anchor = extend
      ? (sel.anchor ?? ([sel.r, sel.c] as [number, number]))
      : undefined;
    controls?.select(it.id, r, c, { anchor });
  }
  function start(r: number, c: number, value: string, replace = false) {
    choose(r, c);
    selectText.current = !replace;
    editingKey.current = keyFor(r, c);
    setInitialText(value);
    setEditing(editingKey.current);
  }
  function finish(r: number, c: number, value: string, commit = true) {
    if (editingKey.current !== keyFor(r, c)) return;
    editingKey.current = "";
    setEditing("");
    if (
      writable &&
      commit &&
      original.cells[r]?.[c] &&
      value !== original.cells[r][c].text
    ) {
      const next = structuredClone(original);
      next.cells[r][c].text = value;
      controls!.save(it.id, next);
    }
  }
  function travel(e: KeyboardEvent, r: number, c: number, field?: HTMLTextAreaElement) {
    let y = r,
      x = c;
    if (e.key === "Tab") {
      const n = r * t.cols.length + c + (e.shiftKey ? -1 : 1);
      if (n < 0 || n >= t.rows.length * t.cols.length) return false;
      y = Math.floor(n / t.cols.length);
      x = n % t.cols.length;
    } else if (!field && e.key.startsWith("Arrow")) {
      if (e.key === "ArrowLeft") x--;
      else if (e.key === "ArrowRight") x++;
      else if (e.key === "ArrowUp") y--;
      else if (e.key === "ArrowDown") y++;
      x = Math.max(0, Math.min(x, t.cols.length - 1));
      y = Math.max(0, Math.min(y, t.rows.length - 1));
    } else return false;
    e.preventDefault();
    e.stopPropagation();
    if (field) finish(r, c, field.value);
    choose(y, x, e.shiftKey && e.key !== "Tab");
    focus(y, x);
    return true;
  }
  return (
    <div className="table-object">
      <div
        className="folio-table"
        role="table"
        ref={grid}
        style={{
          gridTemplateRows: gridStyle(
            t.rows,
            it.h,
            it.strokeWidth ?? 0,
            "rows",
          ),
          gridTemplateColumns: gridStyle(
            t.cols,
            it.w,
            it.strokeWidth ?? 0,
            "cols",
          ),
          fontFamily: it.font,
          fontWeight: it.weight,
          fontSize: it.size,
          lineHeight: it.leading ?? 1.15,
          color: it.color,
          background: it.stroke,
          gap: it.strokeWidth,
          padding: it.strokeWidth,
        }}
      >
        {t.cells.map((row, r) =>
          row.map((cell, c) => {
            const rating=t.ratings?.find(v=>v.id===cell.rating);
            const key = keyFor(r, c),
              display = displayedTableCell(cell,!!it.statisticsSource&&statisticsColumn(r,c)),
              active = writable && current && inRange(current, r, c);
            return (
              <div
                key={key}
                role="cell"
                aria-label={"Zeile " + (r + 1) + ", Spalte " + (c + 1)}
                data-cell={key}
                title={editorMarks&&display!==cell.text?"Gespeicherter Wert: "+cell.text:undefined}
                tabIndex={
                  writable ? (r === sel.r && c === sel.c ? 0 : -1) : undefined
                }
                className={active ? "table-cell current" : "table-cell"}
                style={{
                  background: rating?"linear-gradient("+rating.color+"18,"+rating.color+"18), "+(cell.fill??it.fill):cell.fill ?? it.fill,
                  textAlign: cell.align ?? it.align,
                  ...labelStyle(cell),
                }}
                onPointerDown={(e) => {
                  if (writable && e.button === 0) {
                    e.stopPropagation();
                    if (editing === key) return;
                    if ((e.ctrlKey || e.metaKey) && current) {
                      const keys = t.cells.flatMap((row, ri) =>
                        row.flatMap((_, ci) =>
                          inRange(current, ri, ci) ? [keyFor(ri, ci)] : [],
                        ),
                      );
                      controls.select(it.id, r, c, {
                        cells:
                          keys.includes(key) && keys.length > 1
                            ? keys.filter((k) => k !== key)
                            : [...new Set([...keys, key])],
                      });
                    } else {
                      choose(r, c, e.shiftKey);
                      cellDrag.current = {
                        r: e.shiftKey ? (sel.anchor?.[0] ?? sel.r) : r,
                        c: e.shiftKey ? (sel.anchor?.[1] ?? sel.c) : c,
                        id: e.pointerId,
                      };
                    }
                  }
                }}
                onPointerMove={(e) => {
                  const drag = cellDrag.current;
                  if (
                    !writable ||
                    !drag ||
                    drag.id !== e.pointerId ||
                    e.buttons !== 1
                  )
                    return;
                  const hit = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest<HTMLElement>("[data-cell]");
                  if (!hit || !grid.current?.contains(hit)) return;
                  const [y, x] = hit.dataset.cell!.split("-").map(Number);
                  if (y === sel.r && x === sel.c) return;
                  controls.select(it.id, y, x, { anchor: [drag.r, drag.c] });
                }}
                onPointerUp={() => {
                  cellDrag.current = null;
                }}
                onPointerCancel={() => {
                  cellDrag.current = null;
                }}
                onDoubleClick={(e) => {
                  if (writable && editing !== key) {
                    e.stopPropagation();
                    start(r, c, cell.text);
                  }
                }}
                onKeyDown={(e) => {
                  if (
                    !writable ||
                    editing === key ||
                    (controls.live &&
                      !e.key.startsWith("Arrow") &&
                      presentationKey(e.key)) ||
                    e.metaKey ||
                    e.ctrlKey ||
                    e.altKey ||
                    e.nativeEvent.isComposing
                  )
                    return;
                  if (travel(e, r, c)) return;
                  if (e.key === "Enter" || e.key === "F2") {
                    e.preventDefault();
                    e.stopPropagation();
                    start(r, c, cell.text);
                  } else if (e.key === "Delete" || e.key === "Backspace") {
                    e.preventDefault();
                    e.stopPropagation();
                    const next = structuredClone(original);
                    next.cells.forEach((row, ri) =>
                      row.forEach((v, ci) => {
                        if (inRange(sel, ri, ci)) {v.text = "";delete v.rating;}
                      }),
                    );
                    controls.save(it.id, next);
                  } else if ([...e.key].length === 1) {
                    e.preventDefault();
                    e.stopPropagation();
                    start(r, c, e.key, true);
                  }
                }}
                onPaste={(e) => {
                  if (!writable) return;
                  const value = e.clipboardData.getData("text/plain"),
                    html = e.clipboardData.getData("text/html"),
                    structured = /<table[\s>]/i.test(html);
                  if (
                    !structured &&
                    !e.clipboardData.types.includes("text/plain")
                  )
                    return;
                  if (
                    editing === key &&
                    !structured &&
                    !value.includes("\t") &&
                    !(/^".*"[\r\n]*$/s.test(value) && /[\r\n]/.test(value))
                  )
                    return;
                  e.preventDefault();
                  e.stopPropagation();
                  try {
                    const next = pasteCells(
                      original,
                      r,
                      c,
                      clipboardCells(value, html),
                    );
                    editingKey.current = "";
                    setEditing("");
                    controls.save(it.id, next);
                    focus(r, c);
                  } catch (err) {
                    controls.report(err);
                  }
                }}
              >
                {editing === key && writable ? (
                  <textarea
                    autoFocus
                    ref={labelRef({size:cell.size??it.size??26,color:cell.color??it.color,bold:cell.bold??(it.weight??400)>=600,italic:cell.italic,underline:cell.underline},patch=>{
                      const next=structuredClone(original);
                      Object.assign(next.cells[r][c],patch);
                      controls.save(it.id,next);
                    })}
                    aria-label="Zelltext"
                    maxLength={cellTextLimit}
                    defaultValue={initialText}
                    onFocus={(e) => {
                      if (selectText.current) e.target.select();
                      else
                        e.target.setSelectionRange(
                          e.target.value.length,
                          e.target.value.length,
                        );
                    }}
                    onBlur={(e) => finish(r, c, e.currentTarget.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.nativeEvent.isComposing) return;
                      if (travel(e, r, c, e.currentTarget)) return;
                      if (
                        e.key === "Escape" ||
                        (e.key === "Enter" && !e.shiftKey)
                      ) {
                        e.preventDefault();
                        finish(r, c, e.currentTarget.value, e.key !== "Escape");
                        focus(r, c);
                      }
                    }}
                  />
                ) : (
                  t.ratings&&r===0&&c===0?<MatrixKey t={t} save={writable?next=>controls!.save(it.id,next):undefined}/>:
                  t.ratings&&r&&c?<>{writable?<><button tabIndex={-1} className="matrix-vote" aria-label={"Bewertung "+r+" "+c} style={{color:rating?.color}} onDoubleClick={e=>e.stopPropagation()} onClick={e=>{
                    if(e.ctrlKey||e.shiftKey||e.metaKey)return;
                    e.stopPropagation();controls!.save(it.id,cycleRating(t,r,c));
                  }}>{rating?.symbol}<span>{display}</span></button>
                  {active&&<button tabIndex={-1} className="matrix-note" title={"Begründung "+r+" "+c} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();start(r,c,cell.text)}}><Pencil/></button>}</>:
                  <div className="matrix-vote" style={{color:rating?.color}}>{rating?.symbol}<span>{display}</span></div>}</>:display
                )}
              </div>
            );
          }),
        )}
      </div>
      {editorMarks && beyondSlide && (
        <span
          className="table-boundary-mark"
          title="Tabelle ragt über den Folienrand"
          aria-label="Tabelle ragt über den Folienrand"
        >
          ↗
        </span>
      )}
      {writable && !t.ratings && selected && controls.diagram && (
        <button
          className="table-chart"
          style={
            it.y > 60 && Math.abs(it.rotation % 360) < 5
              ? {
                  top: "auto",
                  bottom: "calc(100% + 30 * var(--u))",
                  right: "calc(35 * var(--u))",
                }
              : undefined
          }
          title="Diagramm aus Tabelle"
          aria-label="Diagramm aus Tabelle"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => controls.diagram!(it, e.currentTarget)}
        >
          <ChartColumnIncreasing />
          <Plus />
        </button>
      )}
      {writable && selected && (
        <TableEdges
          palette={palette}
          it={it}
          t={t}
          selection={sel}
          select={(s) => controls.select(it.id, s.r, s.c, s)}
          preview={preview}
          save={(t) => controls.save(it.id, t)}
        />
      )}
    </div>
  );
}
