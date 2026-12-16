import { CoverSwitch, PartEyes } from "./PartEyes";
import { closedLines, partKey } from "./cover";
import { OverviewButton } from "./Overview";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Plus, Trash2, SlidersHorizontal, Eye, EyeOff } from "lucide-react";
import { Floating } from "./Floating";
import type { Item } from "./model";
import { chartLayout, type Chart } from "./chart";
import { ChartArt } from "./ChartArt";
import {
  lifeView,
  lifePage,
  lifeCount,
  lifePrint,
  addLifeLine,
  removeLifeLine,
} from "./life-lines";
import { Color, Pages } from "./MethodUI";
type Props = {
  shown?: ReadonlySet<string>;
  reveal?: (id: string) => void;
  it: Item;
  save?: (c: Chart) => void;
};
export function LifeLines({ it, save, shown, reveal }: Props) {
  const original = it.chart!;
  const [overview, showAll] = useState(false);
  const [preview, set] = useState<Chart>(),
    [chosen, choose] = useState(0),
    [section, go] = useState(0);
  const [popup, open] = useState<{ anchor: HTMLElement; row?: number }>();
  const root = useRef<HTMLDivElement>(null),
    drag = useRef<{ pointer: number; row: number; col: number } | undefined>(
      undefined,
    );
  const model = preview ?? original,
    page = lifePrint.get(original) ?? Math.min(section, lifeCount(model) - 1),
    total = !!save && overview && lifeCount(model) > 1,
    raw = total ? model : lifeView(model, page);
  const closed = closedLines(it.id, raw, shown);
  const included = raw.visibleSeries ?? raw.data[0].slice(1).map((_, i) => i);
  const c = closed.size
    ? { ...raw, visibleSeries: included.filter((i) => !closed.has(i)) }
    : raw;
  const { selection, left, right, top, bottom } = chartLayout(c, it.w, it.h),
    rows = c.data.length - 1;
  const active = selection.indices.includes(chosen)
    ? chosen
    : selection.indices[0];
  function patch(edit: (next: Chart) => void) {
    const next = structuredClone(original);
    edit(next);
    save?.(next);
  }
  function point(e: PointerEvent) {
    const matrix = root.current!.querySelector("svg")!.getScreenCTM()!;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
  }
  function start(e: PointerEvent) {
    if (
      e.button !== 0 ||
      !e.isPrimary ||
      !save ||
      (!total && active === undefined)
    )
      return;
    e.stopPropagation();
    e.preventDefault();
    const p = point(e),
      row = Math.max(
        1,
        Math.min(rows, 1 + Math.floor(((p.x - left) * rows) / (right - left))),
      );
    if (total) {
      go(Math.floor((row - 1) / lifePage));
      showAll(false);
      return;
    }
    if (active === undefined) return;
    const near = selection.indices
      .map((k) => ({ k, v: c.data[row][k + 1] }))
      .filter((t) => t.v !== "")
      .map((t) => ({
        ...t,
        d: Math.abs(bottom - ((bottom - top) * (+t.v + 1)) / 2 - p.y),
      }))
      .filter((t) => t.d < 20)
      .sort((a, b) => a.d - b.d);
    const col =
      c.data[row][active + 1] === ""
        ? active
        : (near.find((t) => t.k === active)?.k ?? near[0]?.k ?? active);
    choose(col);
    drag.current = { pointer: e.pointerId, row: row + page * lifePage, col };
    e.currentTarget.setPointerCapture(e.pointerId);
    move(e);
  }
  function move(e: PointerEvent, commit = false) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !save) return;
    e.stopPropagation();
    const value = Math.min(
      1,
      Math.max(-1, (2 * (bottom - point(e).y)) / (bottom - top) - 1),
    );
    const next = { ...original, data: original.data.slice() };
    next.data[d.row] = [...next.data[d.row]];
    next.data[d.row][d.col + 1] = String(Math.round(value * 1000) / 1000);
    if (commit) {
      cancel();
      save(next);
    } else set(next);
  }
  function cancel() {
    drag.current = undefined;
    set(undefined);
  }
  useEffect(() => {
    window.addEventListener("blur", cancel);
    const settings = (e: Event) => {
      if ((e as CustomEvent).detail === it.id && root.current)
        open({ anchor: root.current });
    };
    window.addEventListener("folio-life", settings);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("folio-life", settings);
    };
  }, [it.id]);
  const event = popup?.row;
  return (
    <div
      className="life-lines"
      ref={root}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <PartEyes
        label="Lebenslinie"
        reveal={reveal}
        ids={[...closed].map((i) =>
          partKey(it.id, "life", raw.life!.covers![i]!),
        )}
      />
      <ChartArt it={{ ...it, chart: c }} />
      {save && (
        <>
          <div
            className="life-plot"
            style={{
              left,
              top: top - 16,
              width: right - left,
              height: bottom - top + 32,
            }}
            onPointerDown={start}
            onPointerMove={(e) => move(e)}
            onPointerUp={(e) => move(e, true)}
            onLostPointerCapture={cancel}
            onPointerCancel={cancel}
          />
          {!total &&
            c.data.slice(1).map((_, i) => (
              <button
                key={i}
                title={"Ereignis " + (page * lifePage + i + 1) + " bearbeiten"}
                className="life-event"
                style={{
                  left: left + (i * (right - left)) / rows,
                  top: bottom + 15,
                  width: (right - left) / rows,
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) =>
                  open({
                    anchor: e.currentTarget,
                    row: 1 + page * lifePage + i,
                  })
                }
              />
            ))}
          <div
            className="method-strip life-tools"
            style={{
              width: 880,
              transformOrigin: "top left",
              transform: "scale(" + Math.min(1, it.w / 1100) + ")",
            }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <select
              aria-label="Aktive Lebenslinie"
              style={{ color: c.colors![active] }}
              value={active ?? ""}
              onChange={(e) => choose(+e.target.value)}
            >
              {selection.indices.map((k) => (
                <option key={k} value={k}>
                  {c.data[0][k + 1]}
                </option>
              ))}
            </select>
            <button
              title="Ereignis ergänzen"
              onClick={(e) => {
                showAll(false);
                const row = model.data.length;
                patch((t) =>
                  t.data.push(
                    t.data[0].map((_, i) => (i ? "" : "Ereignis " + row)),
                  ),
                );
                go(Math.floor((row - 1) / lifePage));
                open({ anchor: e.currentTarget, row });
              }}
            >
              <Plus /> Ereignis
            </button>
            <button
              title="Linien und Achsen"
              onClick={(e) => open({ anchor: e.currentTarget })}
            >
              <SlidersHorizontal /> Linien und Achsen
            </button>
            {lifeCount(model) > 1 && (
              <OverviewButton active={total} toggle={() => showAll(!total)} />
            )}
            {total ? (
              <span>{rows} Ereignisse · Abschnitt antippen</span>
            ) : (
              <Pages
                page={page}
                count={lifeCount(model)}
                label="Zeitverlauf"
                change={go}
              />
            )}
          </div>
          {popup && (
            <Floating
              anchor={popup.anchor}
              className="method-popup"
              label="Lebenslinien"
              close={() => open(undefined)}
            >
              {event && model.data[event] ? (
                <>
                  <input
                    aria-label="Ereignisname"
                    autoFocus
                    onFocus={(e) => e.target.select()}
                    value={model.data[event][0]}
                    maxLength={180}
                    onChange={(e) =>
                      patch((t) => (t.data[event][0] = e.target.value))
                    }
                  />
                  {active !== undefined && (
                    <button
                      onClick={() =>
                        patch((t) => (t.data[event][active + 1] = ""))
                      }
                    >
                      Punkt entfernen · {model.data[0][active + 1]}
                    </button>
                  )}
                  <button
                    disabled={model.data.length < 3}
                    onClick={() => {
                      patch((t) => t.data.splice(event, 1));
                      open(undefined);
                    }}
                  >
                    Ereignis löschen
                  </button>
                </>
              ) : (
                <>
                  {model.data[0].slice(1).map((name, k) =>
                    closed.has(k) ? null : (
                      <div key={k}>
                        <div className="method-strip">
                          <Color
                            value={model.colors![k]}
                            label={"Linienfarbe " + (k + 1)}
                            change={(v) => patch((t) => (t.colors![k] = v))}
                          />
                          <input
                            value={name}
                            aria-label={"Linienname " + (k + 1)}
                            maxLength={180}
                            onChange={(e) =>
                              patch((t) => (t.data[0][k + 1] = e.target.value))
                            }
                          />
                          <CoverSwitch
                            label={"Linie " + (k + 1)}
                            on={!!model.life?.covers?.[k]}
                            change={(cover) =>
                              patch((t) => {
                                const l = t.life!;
                                l.covers ??= l.widths.map(() => null);
                                l.covers[k] = cover
                                  ? crypto.randomUUID()
                                  : null;
                                if (
                                  cover &&
                                  t.visibleSeries &&
                                  !t.visibleSeries.includes(k)
                                )
                                  t.visibleSeries.push(k);
                              })
                            }
                          />
                          <button
                            title={"Linie " + (k + 1) + " ein- oder ausblenden"}
                            onClick={() =>
                              patch((t) => {
                                t.visibleSeries = included.includes(k)
                                  ? included.filter((i) => i !== k)
                                  : [...included, k];
                              })
                            }
                          >
                            {selection.indices.includes(k) ? (
                              <Eye />
                            ) : (
                              <EyeOff />
                            )}
                          </button>
                          <button
                            title="Linie löschen"
                            disabled={model.data[0].length < 3}
                            onClick={() => patch((t) => removeLifeLine(t, k))}
                          >
                            <Trash2 />
                          </button>
                        </div>
                        <input
                          aria-label={"Linienstärke " + (k + 1)}
                          type="range"
                          min={1}
                          max={18}
                          value={model.life!.widths[k]}
                          onChange={(e) =>
                            patch((t) => (t.life!.widths[k] = +e.target.value))
                          }
                        />
                      </div>
                    ),
                  )}
                  <button
                    disabled={model.data[0].length >= 64}
                    onClick={() => {
                      choose(model.data[0].length - 1);
                      patch(addLifeLine);
                    }}
                  >
                    <Plus /> Linie
                  </button>
                  {(["xLabel", "yLabel"] as const).map((key, i) => (
                    <input
                      key={key}
                      aria-label={i ? "Bewertungsachse" : "Zeitachse"}
                      maxLength={180}
                      value={model[key]}
                      onChange={(e) => patch((t) => (t[key] = e.target.value))}
                    />
                  ))}
                  <strong>Skala von oben nach unten</strong>
                  {model
                    .life!.ticks.map((v, i) => (
                      <input
                        key={i}
                        aria-label={"Skala " + (i + 1)}
                        maxLength={100}
                        value={v}
                        onChange={(e) =>
                          patch((t) => (t.life!.ticks[i] = e.target.value))
                        }
                      />
                    ))
                    .reverse()}
                </>
              )}
              <button className="method-ok" onClick={() => open(undefined)}>
                Fertig
              </button>
            </Floating>
          )}
        </>
      )}
    </div>
  );
}
