import { labelRef } from "./keyboard-format";
import { useEffect, useRef, useState } from "react";
import {
  ChartColumn,
  ChartBar,
  ChartLine,
  ChartScatter,
  X,
  Unlink,
  Plus,
  Minus,
} from "lucide-react";
import {
  chartLayout,
  seriesLabels,
  chartColors,
  changeType,
  numericX,
  unitOf,
  displayedSeries,
  chartNames,
  numberValue,
  identifierHeading,
  mappedNumericX,
  type Chart,
  type ChartType,
  type Mapping,
} from "./chart";
import { clipboardCells, type TableData } from "./table";
import { Floating, type Anchor } from "./Floating";
export const types = ["column", "bar", "line", "scatter"] as const;
const icons = {
  column: ChartColumn,
  bar: ChartBar,
  line: ChartLine,
  scatter: ChartScatter,
};
export function ChartPicker({
  anchor,
  close,
  choose,
}: {
  anchor: Anchor;
  close: () => void;
  choose: (t: ChartType) => void;
}) {
  return (
    <Floating
      anchor={anchor}
      close={close}
      className="popup chart-picker"
      label="Diagrammtyp wählen"
      focus
    >
      {types.map((t) => {
        const Icon = icons[t];
        return (
          <button key={t} title={chartNames[t]} onClick={() => choose(t)}>
            <Icon />
            {chartNames[t]}
          </button>
        );
      })}
    </Floating>
  );
}
export function MapColumns({
  anchor,
  t,
  rows,
  cols,
  initial,
  editing,
  type,
  done,
  close,
}: {
  anchor: Anchor;
  t: TableData;
  rows: number[];
  cols: number[];
  initial: Mapping;
  editing?: boolean;
  type: ChartType;
  done: (m: Mapping) => void;
  close: () => void;
}) {
  const [m, set] = useState(initial),
    name = (c: number) =>
      m.header
        ? t.cells[rows[0]][c].text || "Spalte " + (c + 1)
        : "Spalte " + (c + 1);
  const unit = (i: number) => (m.header ? unitOf(name(i)) : ""),
    known = [
      ...new Set(
        cols
          .filter((i) => i !== m.x)
          .map(unit)
          .filter(Boolean),
      ),
    ],
    compatible = new Set(m.series.map(unit).filter(Boolean)).size <= 1;
  return (
    <Floating
      anchor={anchor}
      close={close}
      className="chart-panel"
      label="Daten zuordnen"
      focus
    >
      <strong>Daten zuordnen</strong>
      <label>
        <input
          type="checkbox"
          checked={m.header}
          onChange={(e) => set({ ...m, header: e.target.checked })}
        />{" "}
        Erste Zeile als Überschrift
      </label>
      <label>
        {type === "scatter" ? "X-Werte" : "Kategorien / X-Werte"}
        <select
          value={m.x}
          onChange={(e) => {
            const x = +e.target.value;
            set({
              ...m,
              x,
              numeric: mappedNumericX(t, rows, m.header, x, type),
              series: cols.filter(
                (c) =>
                  c !== x &&
                  ((c === m.x && !identifierHeading(name(c))) ||
                    m.series.includes(c)),
              ),
            });
          }}
        >
          {cols.map((c) => (
            <option key={c} value={c}>
              {name(c)}
            </option>
          ))}
        </select>
      </label>
      {type === "scatter" &&
        !rows
          .slice(m.header ? 1 : 0)
          .some((r) => numberValue(t.cells[r][m.x].text) !== null) && (
          <small>
            Für ein Punktdiagramm werden Zahlen auf der X-Achse benötigt.
            Textkategorien ergeben keine Punkte.
          </small>
        )}
      {type === "line" && (
        <label>
          <input
            type="checkbox"
            checked={m.numeric}
            onChange={(e) => set({ ...m, numeric: e.target.checked })}
          />{" "}
          Numerische X-Abstände
        </label>
      )}
      <strong>Datenreihen</strong>
      {known.length > 1 && (
        <small>
          Die Wertachse zeigt jeweils eine Einheit ({known.join(", ")}). Ein
          Klick auf eine andere Einheit wechselt die Auswahl.
        </small>
      )}
      {cols
        .filter((c) => c !== m.x)
        .map((c) => (
          <label key={c}>
            <input
              type="checkbox"
              checked={m.series.includes(c)}
              onChange={(e) =>
                set({
                  ...m,
                  series: cols.filter((i) =>
                    i === c
                      ? e.target.checked
                      : m.series.includes(i) &&
                        (!e.target.checked ||
                          !unit(c) ||
                          !unit(i) ||
                          unit(i) === unit(c)),
                  ),
                })
              }
            />
            {name(c)}
          </label>
        ))}
      <button
        className="primary"
        disabled={!m.series.length || !compatible}
        onClick={() => done(m)}
      >
        {editing ? "Zuordnung übernehmen" : "Diagramm erstellen"}
      </button>
    </Floating>
  );
}
export function ChartPanel({
  c, width, textColor,
  anchor,
  field,
  update,
  close,
  report,
  palette,
  sourceLocked,
  remap,
  detach,
}: {
  c: Chart;
  width: number;
  textColor:string;
  anchor: Anchor;
  field?: string;
  update: (p: Partial<Chart>) => void;
  close: () => void;
  report: (s: unknown) => void;
  palette?: string[];
  sourceLocked?: boolean;
  remap?: () => void;
  detach?:()=>void;
}) {
  const grid = useRef<HTMLDivElement>(null),
    count = c.data[0].length,
    linked = !!c.source,
    shown = displayedSeries(c),
    colors = chartColors(c, palette);
  useEffect(() => {
    const input = grid.current
      ?.closest(".chart-panel")
      ?.querySelector<HTMLInputElement>(
        field ? 'input[name="' + field + '"]' : '[data-rc="1-0"]',
      );
    input?.focus({ preventScroll: true });
    input?.select();
  }, [field]);
  function write(r: number, k: number, block: string[][]) {
    const n = Math.max(count, k + Math.max(...block.map((row) => row.length))),
      h = Math.max(c.data.length, r + block.length);
    if (
      n > 64 ||
      h > 65 ||
      block.some((row) => row.some((s) => s.length > 16384))
    )
      throw Error(
        "Maximal 64 Spalten, 64 Messzeilen und 16.384 Zeichen je Zelle.",
      );
    if (linked && (n > count || h > c.data.length))
      throw Error(
        "Weitere Zeilen oder Spalten direkt in der Quelltabelle ergänzen.",
      );
    const data = Array.from({ length: h }, (_, i) =>
      Array.from({ length: n }, (_, j) => c.data[i]?.[j] ?? ""),
    );
    block.forEach((row, i) => row.forEach((s, j) => (data[r + i][k + j] = s)));
    update({ data });
  }
  const layout=chartLayout(c,width);
  function label(key:string){
    return labelRef({color:textColor,bold:key==="title",size:key.startsWith("legend")?layout.legend.font:layout.f,...c.labels?.[key]},
      patch=>update({labels:{...c.labels,[key]:{...c.labels?.[key],...patch}}}));
  }
  const [active, select] = useState<[number, number]>([1, 1]);
  return (
    <Floating
      anchor={anchor}
      close={close}
      className="chart-panel"
      label="Diagrammdaten"
    >
      <header>
        <strong>{linked ? "Verknüpfte Messwerte" : "Diagrammdaten"}</strong>
        <button title="Datenbearbeitung schließen" onClick={close}>
          <X />
        </button>
      </header>
      <label>
        Diagrammtyp
        <select
          value={c.type}
          onChange={(e) => update(changeType(c, e.target.value as ChartType))}
        >
          {types.map((t) => (
            <option key={t} value={t}>
              {chartNames[t]}
            </option>
          ))}
        </select>
      </label>
      {c.sourceMissing&&<p role="status">Quelldaten fehlen. Keine veralteten Werte verfügbar.</p>}
      {linked && remap && (
        <button onClick={remap}>Datenzuordnung ändern</button>
      )}
      {shown.mixed && (
        <label>
          Einheit der Wertachse
          <select
            value={shown.unit}
            onChange={(e) =>
              update({ unitGroup: e.target.value, visibleSeries: undefined })
            }
          >
            {shown.units.map((u) => (
              <option key={u} value={u}>
                {u || "Ohne Einheitenangabe"}
              </option>
            ))}
          </select>
          <small>
            {shown.indices.length} von {count - 1} Reihen sichtbar. Alle
            Messwerte bleiben erhalten.
          </small>
        </label>
      )}
      {shown.available.length > 1 && (
        <details className="chart-series-choice">
          <summary>Reihen auswählen</summary>
          <div>
            {shown.available.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={shown.indices.includes(k)}
                  disabled={
                    shown.indices.length === 1 && shown.indices[0] === k
                  }
                  onChange={(e) =>
                    update({
                      visibleSeries: shown.available.filter((i) =>
                        i === k ? e.target.checked : shown.indices.includes(i),
                      ),
                    })
                  }
                />
                {c.data[0][k + 1] || "Reihe " + (k + 1)}
              </label>
            ))}
          </div>
          {shown.available.length > 12 && !c.visibleSeries && (
            <small>
              Die erste Ansicht zeigt zwölf Reihen. Weitere Reihen lassen sich
              einzeln auswählen.
            </small>
          )}
          {c.visibleSeries && (
            <button onClick={() => update({ visibleSeries: undefined })}>
              Automatische Auswahl
            </button>
          )}
        </details>
      )}
      {(() => {
        const r = chartLayout(c, 400).excluded;
        return r.length ? (
          <small>
            Ohne gültigen X-Wert werden diese Messzeilen nicht gezeichnet:{" "}
            {r.map((i) => i + 1).join(", ")}.
          </small>
        ) : null;
      })()}
      <div className="chart-grid" ref={grid}>
        <table>
          <tbody>
            {c.data.map((row, r) => (
              <tr key={r}>
                {row.map((v, k) => {
                  const invalid =
                    r > 0 &&
                    v.trim() !== "" &&
                    (k > 0 ||
                      c.type === "scatter" ||
                      (c.type === "line" && numericX(c))) &&
                    numberValue(v) === null;
                  return (
                    <td key={k}>
                      <input
                        ref={r===0?label(k?"legend"+(k-1):"xLabel"):undefined}
                        name={r===0&&k?"legend"+(k-1):undefined}
                        data-rc={r + "-" + k}
                        maxLength={16384}
                        readOnly={sourceLocked||c.sourceMissing}
                        aria-invalid={invalid}
                        title={
                          invalid
                            ? "Ungültige Zahl · wird als Lücke dargestellt"
                            : r === 0
                              ? "Spaltenüberschrift"
                              : "Messwert"
                        }
                        placeholder={
                          r === 0
                            ? k === 0
                              ? "X / Kategorie"
                              : "Reihe " + k
                            : undefined
                        }
                        aria-label={
                          (r === 0 ? "Überschrift" : "Messzeile " + r) +
                          ", Spalte " +
                          (k + 1)
                        }
                        value={v}
                        onFocus={() => select([r, k])}
                        onChange={(e) => write(r, k, [[e.target.value]])}
                        onPaste={(e) => {
                          e.preventDefault();
                          if (sourceLocked||c.sourceMissing) return;
                          try {
                            write(
                              r,
                              k,
                              clipboardCells(
                                e.clipboardData.getData("text/plain"),
                                e.clipboardData.getData("text/html"),
                              ),
                            );
                          } catch (err) {
                            report(err);
                          }
                        }}
                        onKeyDown={(e) => {
                          let y = r,
                            x = k;
                          if (e.key === "ArrowUp") y--;
                          else if (e.key === "ArrowDown" || e.key === "Enter")
                            y++;
                          else if (e.key === "ArrowLeft") x--;
                          else if (e.key === "ArrowRight") x++;
                          else return;
                          const to =
                            grid.current?.querySelector<HTMLInputElement>(
                              `[data-rc="${y}-${x}"]`,
                            );
                          if (to) {
                            e.preventDefault();
                            to.focus();
                            to.select();
                          }
                        }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!linked ? (
        <div className="chart-grid-actions">
          <button
            title="Messzeile hinzufügen"
            disabled={c.data.length >= 65}
            onClick={() => write(c.data.length, 0, [[""]])}
          >
            <Plus />
            Zeile
          </button>
          <button
            title="Messzeile entfernen"
            disabled={active[0] === 0 || active[0] >= c.data.length}
            onClick={() =>
              update({ data: c.data.filter((_, i) => i !== active[0]) })
            }
          >
            <Minus />
            Zeile
          </button>
          <button
            title="Datenreihe hinzufügen"
            disabled={count >= 64}
            onClick={() => write(0, count, [[""]])}
          >
            <Plus />
            Reihe
          </button>
          <button
            title="Datenreihe entfernen"
            disabled={!active[1] || active[1] >= count || count <= 2}
            onClick={() => {
              const surviving = c.visibleSeries
                ?.filter((k) => k !== active[1] - 1)
                .map((k) => (k >= active[1] ? k - 1 : k));
              update({
                visibleSeries: surviving?.length ? surviving : undefined,
                labels: seriesLabels(c,c.data[0].slice(1).map((_,k)=>k).filter(k=>k!==active[1]-1)),
                colors: c.colors?.filter((_, k) => k !== active[1] - 1),
                data: c.data.map((row) =>
                  row.filter((_, i) => i !== active[1]),
                ),
              });
            }}
          >
            <Minus />
            Reihe
          </button>
        </div>
      ) : (
        <small>
          {sourceLocked
            ? "Die Quelltabelle ist schreibgeschützt. Rohdaten bearbeiten oder Verknüpfung prüfen."
            : "Mit der Folientabelle verbunden. Zusätzliche Messzeilen dort einfügen."}
        </small>
      )}
      <label>
        Titel
        <input
          ref={label("title")} name="title"
          value={c.title ?? ""}
          maxLength={200}
          onChange={(e) => update({ title: e.target.value })}
        />
      </label>
      <div className="chart-axes">
        {(["xLabel", "yLabel"] as const).map((field, i) => (
          <label key={field}>
            {i ? "Y-Achse" : "X-Achse"} und Einheit
            <input
              ref={label(field)} name={field}
              placeholder={c.data[0][i] || "Automatisch"}
              value={c[field] ?? ""}
              maxLength={200}
              onChange={(e) => update({ [field]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {c.type === "line" && (
        <label>
          <input
            type="checkbox"
            checked={numericX(c)}
            onChange={(e) =>
              update({
                numeric: e.target.checked,
                xScale: e.target.checked ? "numeric" : "category",
              })
            }
          />{" "}
          Numerische X-Abstände
        </label>
      )}
      {(c.type==="scatter"||(c.type==="line"&&numericX(c)))&&
        <label><input type="checkbox" checked={!!c.trend} onChange={e=>update({trend:e.target.checked})}/> Lineare Trendlinie</label>}
      <div className="chart-colors">
        <label>
          <input
            type="checkbox"
            checked={c.legend ?? count > 2}
            onChange={(e) => update({ legend: e.target.checked })}
          />{" "}
          Legende
        </label>
        {c.data[0].slice(1).map((name, k) => (
          <input
            key={k}
            type="color" list="folio-palette"
            aria-label={"Farbe " + (name || "Reihe " + (k + 1))}
            title={"Farbe " + (name || "Reihe " + (k + 1))}
            value={colors[k]}
            onChange={(e) =>
              update({
                colors: c.data[0]
                  .slice(1)
                  .map((_, i) => (i === k ? e.target.value : colors[i])),
              })
            }
          />
        ))}
      </div>
      {linked && !c.sourceMissing && detach && (
        <button onClick={detach}>
          <Unlink /> Verbindung lösen
        </button>
      )}
    </Floating>
  );
}
