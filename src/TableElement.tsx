import { useState } from "react";
import type { Item } from "./model";
import { cellTextLimit, pasteCells, type TableData } from "./table";
export type CellSelection = { id: string; r: number; c: number };
export interface TableControls {
  cell: CellSelection | null;
  select: (id: string, r: number, c: number) => void;
  save: (id: string, table: TableData) => void;
  report: (message: unknown) => void;
}
export function TableElement({
  it,
  controls,
}: {
  it: Item;
  controls?: TableControls;
}) {
  const t = it.table!,
    [editing, setEditing] = useState(""),
    [draft, setDraft] = useState("");
  const writable = controls && !it.locked;
  return (
    <div
      className="folio-table"
      role="table"
      style={{
        gridTemplateRows: t.rows.map((n) => "minmax(0," + n + "fr)").join(" "),
        gridTemplateColumns: t.cols
          .map((n) => "minmax(0," + n + "fr)")
          .join(" "),
        fontFamily: it.font,
        fontWeight: it.weight,
        fontSize: it.size,
        color: it.color,
        background: it.stroke,
        gap: it.strokeWidth,
        padding: it.strokeWidth,
      }}
    >
      {t.cells.map((row, r) =>
        row.map((cell, c) => {
          const key = r + "-" + c,
            selected =
              writable &&
              controls.cell?.id === it.id &&
              controls.cell.r === r &&
              controls.cell.c === c;
          function finish(value: string) {
            if (writable && value !== cell.text) {
              const next = structuredClone(t);
              next.cells[r][c].text = value;
              controls.save(it.id, next);
            }
            setEditing("");
          }
          return (
            <div
              key={key}
              role="cell"
              aria-label={"Zeile " + (r + 1) + ", Spalte " + (c + 1)}
              tabIndex={writable ? 0 : undefined}
              className={selected ? "table-cell current" : "table-cell"}
              style={{
                background: cell.fill ?? it.fill,
                textAlign: cell.align ?? it.align,
              }}
              onPointerDown={(e) => {
                if (writable) {
                  e.stopPropagation();
                  controls.select(it.id, r, c);
                }
              }}
              onDoubleClick={(e) => {
                if (writable) {
                  e.stopPropagation();
                  setDraft(cell.text);
                  setEditing(key);
                }
              }}
              onKeyDown={(e) => {
                if (!writable || editing === key) return;
                if (e.key === "Enter" || e.key === "F2") {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraft(cell.text);
                  setEditing(key);
                }
              }}
              onPaste={(e) => {
                if (!writable) return;
                const value = e.clipboardData.getData("text/plain");
                if (editing === key && !/[\t\n\r]/.test(value)) return;
                e.preventDefault();
                e.stopPropagation();
                try {
                  controls.save(it.id, pasteCells(t, r, c, value));
                  setEditing("");
                } catch (err) {
                  controls.report(err);
                }
              }}
            >
              {editing === key && writable ? (
                <textarea
                  aria-label="Zelltext"
                  autoFocus
                  maxLength={cellTextLimit}
                  value={draft}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={(e) => finish(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setEditing("");
                    } else if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      finish(draft);
                    }
                  }}
                />
              ) : (
                cell.text
              )}
            </div>
          );
        }),
      )}
    </div>
  );
}
