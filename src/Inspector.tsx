import { labelRef } from "./keyboard-format";
import { labelStyle } from "./label-style";
import { timerCaption } from "./timer-caption";
import { PersonalColors } from "./personal-colors";
import { imageAccept } from "./file-import";
import { useContext } from "react";
import { formatCells } from "./table-edit";
import { designDefaults, type Design } from "./design";
import { connector, isLine, type Connector } from "./connectors";
import { structure, tableLimit } from "./table";
import type { CellSelection } from "./TableElement";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  ChartColumn,
  Table2,
  Music,
  Film,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  LockKeyhole,
  UnlockKeyhole,
  PanelRightClose,
  Type,
  Image as ImageIcon,
  Shapes,
  Timer,
  Plus,
  Check,
  List,
} from "lucide-react";
import { type Item, type Slide, fonts, type Shape } from "./model";
import { IconButton } from "./ui";
import { normalizeTimerName, timerNameLimit, timerColors } from "./timer-caption";
const colors = ["#ffffff", "#f7f2e7", "#d6dcd3", "#597d64", "#30382f"];
const colorNames = ["Weiß", "Elfenbein", "Graugrün", "Salbei", "Anthrazit"];
export const shapeNames: Record<Shape, string> = {
  rect: "Rechteck",
  round: "Rundrechteck",
  ellipse: "Ellipse",
  triangle: "Dreieck",
  line: "Linie",
  arrow: "Pfeil",
};
export const kindNames = {
  text: "Text",
  image: "Bild",
  shape: "Form",
  timer: "Countdown",
  app: "Anwendung",
  camera: "Dokumentenkamera",
  chart: "Diagramm",
  table: "Tabelle",
  audio: "Audio",
  video: "Video",
  ink: "Zeichnung",
  valueSquare:"Wertequadrat",valueLegend:"Wertequadrat-Legende",
};
export const kindIcons = {
  text: Type,
  image: ImageIcon,
  shape: Shapes,
  timer: Timer,
  app: Shapes,
  camera: ImageIcon,
  chart: ChartColumn,
  table: Table2,
  audio: Music,
  video: Film,
  ink: Shapes,
  valueSquare:ChartColumn,valueLegend:Table2,
};
function Swatches({
  value,
  set,
  palette = colors,
  labels,
}: {
  palette?: string[];
  labels?: Readonly<Record<string,string>>;
  value: string;
  set: (v: string) => void;
}) {
  const personal = useContext(PersonalColors);
  return (
    <div className="swatches">
      {[...new Set([...personal.slice(0, 3), ...palette])].map((c) => (
        <button
          key={c}
          data-chosen-color={c}
          title={labels?.[c] ?? colorNames[colors.indexOf(c)] ?? c}
          aria-label={"Farbe " + (labels?.[c] ?? colorNames[colors.indexOf(c)] ?? c)}
          className={value === c ? "picked" : ""}
          style={{
            background: c,
            color: colors.indexOf(c) > 2 ? "white" : "#343833",
          }}
          onClick={() => set(c)}
        >
          {value === c && <Check size={14} />}
        </button>
      ))}
      <label title="Eigene Farbe">
        <Plus />
        <input
          type="color"
          list="folio-palette"
          aria-label="Eigene Farbe"
          value={value.startsWith("#") ? value : "#ffffff"}
          onChange={(e) => set(e.target.value)}
        />
      </label>
    </div>
  );
}
function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  set,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  set: (n: number) => void;
}) {
  return (
    <label className="field">
      {label}
      <input
        type="number"
        key={value}
        defaultValue={Number(value.toFixed(2))}
        min={min}
        max={max}
        step={step}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          const next = Math.min(max ?? 1e6, Math.max(min ?? -1e6, n));
          if (Number.isFinite(n) && next !== n)
            e.target.value = String(Number(next.toFixed(2)));
          if (
            Number.isFinite(n) &&
            e.target.value !== String(Number(value.toFixed(2))) &&
            Math.abs(next - value) > 1e-12
          )
            set(next);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
export function Inspector({
  editChart,
  s,
  it,
  count,
  coverSelection,
  slides,
  design,
  setDesign,
  transferDesign,
  previewOpacity,
  tools,
  backgroundImage,
  hidden,
  reveal,
  updateSlide,
  patch,
  close,
  action,

  cell,
  appControls,
  format,
}: {
  editChart: () => void;
  s: Slide;
  it?: Item;
  count: number;
  coverSelection: Item[];
  design?: Design;
  setDesign?: (patch: Design) => void;
  transferDesign: () => void;
  slides: Slide[];
  previewOpacity: (n: number | null) => void;
  hidden: Item[];
  reveal: (id: string) => void;
  tools: ReactNode;
  backgroundImage: (f: File) => void;
  updateSlide: (p: Partial<Slide>) => void;
  patch: (p: Partial<Item>) => void;
  close: () => void;
  action: (a: string) => void;
  cell?: CellSelection | null;
  appControls?: ReactNode;
  format: (cmd: string) => void;
}) {
  const t = it?.table,
    r = Math.min(
      t ? t.rows.length - 1 : 0,
      cell?.id === it?.id ? (cell?.r ?? 0) : 0,
    ),
    c = Math.min(
      t ? t.cols.length - 1 : 0,
      cell?.id === it?.id ? (cell?.c ?? 0) : 0,
    );
  const chosen = it && cell?.id === it.id ? cell : { id: it?.id ?? "", r, c };
  const textStyle = it ? (
    <div className="text-style">
      <label className="field">
        Schrift
        <select
          value={it.font ?? fonts[0]}
          onChange={(e) => patch({ font: e.target.value })}
        >
          {it.font && !fonts.includes(it.font) && (
            <option value={it.font ?? fonts[0]}>
              {it.font} (Systemschrift)
            </option>
          )}
          {fonts.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </label>
      <div className="grid2">
        <NumberField
          label="Größe"
          value={it.size ?? 32}
          min={4}
          max={450}
          set={(size) => patch({ size })}
        />
      </div>
      <div className="actions">
        {[
          [Bold, "Fett", "bold"],
          [Italic, "Kursiv", "italic"],
          [Underline, "Unterstrichen", "underline"],
          [List, "Aufzählung", "insertUnorderedList"],
        ].map(([I, t, c]) => {
          const Icon = I as typeof Bold;
          return (
            <IconButton
              title={String(t)}
              key={String(c)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => format(String(c))}
            >
              <Icon />
            </IconButton>
          );
        })}
      </div>
      <div className="actions">
        {[
          [AlignLeft, "left"],
          [AlignCenter, "center"],
          [AlignRight, "right"],
        ].map(([I, a]) => {
          const Icon = I as typeof Bold;
          return (
            <IconButton
              key={String(a)}
              title={
                "Textausrichtung " +
                { left: "links", center: "mittig", right: "rechts" }[
                  a as "left" | "right" | "center"
                ]
              }
              onClick={() => patch({ align: a as Item["align"] })}
            >
              <Icon />
            </IconButton>
          );
        })}
      </div>
      {it.kind === "shape" && (
        <div className="actions">
          {(
            [
              [AlignVerticalJustifyStart, "top", "Oben"],
              [AlignVerticalJustifyCenter, "middle", "Mittig"],
              [AlignVerticalJustifyEnd, "bottom", "Unten"],
            ] as const
          ).map(([Icon, value, label]) => (
            <IconButton
              key={value}
              title={"Vertikal " + label.toLowerCase()}
              active={(it.verticalAlign ?? "middle") === value}
              onClick={() => patch({ verticalAlign: value })}
            >
              <Icon />
            </IconButton>
          ))}
        </div>
      )}
      <label className="field">
        Textfarbe
        <input
          type="color"
          list="folio-palette"
          value={it.color}
          onChange={(e) => patch({ color: e.target.value })}
        />
      </label>
    </div>
  ) : null;
  const [alpha, setAlpha] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    panel.current?.scrollTo(0, 0);
    setAlpha(null);
    previewOpacity(null);
  }, [it?.id]);
  const finishAlpha = (el: HTMLInputElement) => {
    const n = el.valueAsNumber / 100;
    if (it && n !== it.opacity) patch({ opacity: n });
    setAlpha(null);
    previewOpacity(null);
  };
  return (
    <aside className={"inspector" + (it ? " has-selection" : "")}>
      <div ref={panel} className="inspector-scroll">
        <div className="panel-title">
          <span>{it ? "Eigenschaften" : "Einfügen"}</span>
          <IconButton title="Eigenschaften ausblenden" onClick={close}>
            <PanelRightClose />
          </IconButton>
        </div>
        {tools}

        {!it ? (
          <section className="background-panel">
            {setDesign && (
              <details className="options design-options">
                <summary>Präsentationsvorgaben</summary>
                <p>
                  Geänderte Vorgaben gelten für neu angelegte Folien und
                  Elemente.
                </p>
                <label className="field">
                  Standardschrift
                  <select
                    aria-label="Standardschrift"
                    value={design?.font ?? designDefaults.font}
                    onChange={(e) => setDesign({ font: e.target.value })}
                  >
                    {fonts.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <NumberField
                  label="Standardschriftgröße"
                  min={1}
                  max={4096}
                  value={design?.size ?? designDefaults.size}
                  set={(size) => setDesign({ size })}
                />
                {(
                  [
                    ["color", "Standardtextfarbe"],
                    ["bg", "Neuer Folienhintergrund"],
                    ["fill", "Formfüllung"],
                    ["stroke", "Formkontur"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="field">
                    {label}
                    <input
                      type="color"
                      list="folio-palette"
                      value={design?.[k] ?? designDefaults[k]}
                      onChange={(e) => setDesign({ [k]: e.target.value })}
                    />
                  </label>
                ))}
                <NumberField
                  label="Konturstärke"
                  min={0}
                  max={128}
                  value={design?.strokeWidth ?? designDefaults.strokeWidth}
                  set={(strokeWidth) => setDesign({ strokeWidth })}
                />
                <div className="field">
                  Eigene Farbpalette
                  <div className="design-palette">
                    {(design?.palette ?? designDefaults.palette).map((v, n) => (
                      <input
                        key={n}
                        aria-label={"Palettenfarbe " + (n + 1)}
                        type="color"
                        list="folio-palette"
                        value={v}
                        onChange={(e) =>
                          setDesign({
                            palette: (
                              design?.palette ?? designDefaults.palette
                            ).map((c, i) => (i === n ? e.target.value : c)),
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
                <button
                  disabled={
                    !design || !Object.keys(design).some((k) => k !== "palette")
                  }
                  onClick={transferDesign}
                >
                  Auf bestehende Folien übertragen
                </button>
              </details>
            )}
            <h3>Hintergrund</h3>
            <Swatches
              palette={design?.palette}
              value={s.bgAsset ? "" : s.bg}
              set={(bg) => updateSlide({ bg, bgAsset: undefined })}
            />
            <label className="button background-picker">
              <ImageIcon />
              {s.bgAsset
                ? "Hintergrundbild ersetzen"
                : "Hintergrundbild wählen"}
              <input
                type="file"
                aria-label="Hintergrundbild wählen"
                accept={imageAccept}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) backgroundImage(f);
                  e.target.value = "";
                }}
              />
            </label>
            {s.bgAsset && (
              <button onClick={() => updateSlide({ bgAsset: undefined })}>
                Bild entfernen
              </button>
            )}
          </section>
        ) : (
          <div className="object-properties" key={it.id}>
            <div className="selection-title">
              <h3>
                {count > 1
                  ? count + " Elemente"
                  : it.ink?.tool === "marker"
                    ? "Markierung"
                    : it.wallClock ? "Uhrzeit · Berlin" : kindNames[it.kind]}
              </h3>
              <IconButton
                title={it.locked ? "Entsperren" : "Fixieren"}
                active={it.locked}
                onClick={() => action("lock")}
              >
                {it.locked ? <LockKeyhole /> : <UnlockKeyhole />}
              </IconButton>
            </div>
            <fieldset className="teaching-fields" disabled={coverSelection.some(obj => obj.locked)}>
              <label className="toggle" title="Alle ausgewählten Elemente gemeinsam zu Beginn verdecken">
                Zu Beginn verdeckt
                <input
                  type="checkbox"
                  checked={coverSelection.length > 0 && coverSelection.every(obj => !!obj.cover)}
                  ref={(el) => {
                    if (el) el.indeterminate = coverSelection.some(obj => !!obj.cover) &&
                      !coverSelection.every(obj => !!obj.cover);
                  }}
                  onChange={(e) => patch({ cover: e.target.checked })}
                />
              </label>
              {count === 1 && <div className="teaching-links">
                <label>Einblendschritt
                  <input aria-label="Einblendschritt im Editor" type="number" min={0} max={999} value={it.reveal ?? 0}
                    onChange={e => patch({reveal: Math.max(0, Math.min(999, Math.round(e.target.valueAsNumber || 0)))})}/>
                </label>
                {slides.length > 1 && <label>Folienlink
                  <select aria-label="Folienlink im Editor" value={it.link ?? ""} onChange={e => patch({link:e.target.value || undefined})}>
                    <option value="">Kein Link</option>
                    {slides.filter(sl => sl.id !== s.id).map(sl => <option key={sl.id} value={sl.id}>{sl.name || "Ohne Titel"}</option>)}
                  </select>
                </label>}
              </div>}
            </fieldset>
            {(it.kind !== "shape" || isLine(it)) && (
              <fieldset className="appearance-row" disabled={it.locked}>
                {(it.kind === "table" || it.kind === "shape") && (
                  <NumberField
                    label={
                      it.kind === "shape" ? "Linienstärke" : "Rahmenstärke"
                    }
                    value={it.strokeWidth ?? 0}
                    min={0}
                    max={it.kind === "shape" ? 64 : 50}
                    step={0.5}
                    set={(strokeWidth) => patch({ strokeWidth })}
                  />
                )}
                <label className="field">
                  Deckkraft · {alpha ?? Math.round(it.opacity * 100)} %
                  <input
                    type="range"
                    aria-label="Deckkraft"
                    min="0"
                    max="100"
                    step="1"
                    value={alpha ?? Math.round(it.opacity * 100)}
                    onChange={(e) => {
                      setAlpha(e.target.valueAsNumber);
                      previewOpacity(e.target.valueAsNumber / 100);
                    }}
                    onPointerUp={(e) => finishAlpha(e.currentTarget)}
                    onKeyUp={(e) => finishAlpha(e.currentTarget)}
                    onBlur={(e) => {
                      if (alpha !== null) finishAlpha(e.currentTarget);
                    }}
                    onPointerCancel={() => {
                      setAlpha(null);
                      previewOpacity(null);
                    }}
                  />
                </label>
              </fieldset>
            )}
            {count === 1 && it.kind !== "image" && (
              <section className="kind-properties">
                <fieldset disabled={it.locked}>
                  {it.kind === "table" && t ? (
                    <>
                      {it.statisticsSource&&<p>Verknüpfte Auswertung · Werte werden aus der Rohdatentabelle berechnet. Zum Bearbeiten zuerst im Objektmenü entkoppeln.</p>}
                      <p>
                        {chosen.axis
                          ? (chosen.indices?.length ?? 1) +
                            (chosen.axis === "rows"
                              ? " Zeile(n)"
                              : " Spalte(n)")
                          : chosen.anchor || chosen.cells
                            ? "Zellbereich"
                            : "Zelle " + (r + 1) + " · " + (c + 1)}
                      </p>
                      <details className="options">
                        <summary>Tabellenmaße</summary>
                        {(["rows", "cols"] as const).map((axis) => {
                          const i = axis === "rows" ? r : c,
                            n = axis === "rows" ? "Zeile" : "Spalte";
                          return (
                            <div key={axis}>
                              <div className="actions">
                                <button
                                  disabled={!!it.statisticsSource||t[axis].length >= tableLimit}
                                  onClick={() =>
                                    patch({ table: structure(t, axis, i, 1) })
                                  }
                                >
                                  {n} +
                                </button>
                                <button
                                  disabled={!!it.statisticsSource||t[axis].length <= 1}
                                  onClick={() =>
                                    patch({ table: structure(t, axis, i, -1) })
                                  }
                                >
                                  {n} −
                                </button>
                              </div>
                              <NumberField
                                label={
                                  axis === "rows"
                                    ? "Relative Zeilenhöhe"
                                    : "Relative Spaltenbreite"
                                }
                                value={t[axis][i]}
                                min={0.1}
                                max={100}
                                step={0.1}
                                set={(n) => {
                                  const v = structuredClone(t);
                                  v[axis][i] = n;
                                  patch({ table: v });
                                }}
                              />
                            </div>
                          );
                        })}
                      </details>
                      <div className="grid2">
                        {" "}
                        <label className="field">
                          Zellhintergrund
                          <input
                            type="color"
                            list="folio-palette"
                            value={t.cells[r][c].fill ?? it.fill}
                            onChange={(e) => {
                              patch({
                                table: formatCells(t, chosen, {
                                  fill: e.target.value,
                                }),
                              });
                            }}
                          />
                        </label>{" "}
                        <label className="field">
                          Rahmenfarbe
                          <input
                            type="color"
                            list="folio-palette"
                            value={it.stroke}
                            onChange={(e) => patch({ stroke: e.target.value })}
                          />
                        </label>
                      </div>
                      <label className="field">
                        Zellausrichtung
                        <select
                          value={t.cells[r][c].align ?? it.align}
                          onChange={(e) => {
                            patch({
                              table: formatCells(t, chosen, {
                                align: e.target.value as Item["align"],
                              }),
                            });
                          }}
                        >
                          <option value="left">Links</option>
                          <option value="center">Zentriert</option>
                          <option value="right">Rechts</option>
                        </select>
                      </label>
                      <label className="field">
                        Zelltextfarbe
                        <input
                          type="color"
                          list="folio-palette"
                          value={t.cells[r][c].color ?? it.color}
                          onChange={(e) =>
                            patch({
                              table: formatCells(t, chosen, {
                                color: e.target.value,
                              }),
                            })
                          }
                        />
                      </label>
                      <label className="toggle">
                        Zelltext fett
                        <input
                          type="checkbox"
                          checked={
                            t.cells[r][c].bold ?? (it.weight ?? 400) >= 700
                          }
                          onChange={(e) =>
                            patch({
                              table: formatCells(t, chosen, {
                                bold: e.target.checked,
                              }),
                            })
                          }
                        />
                      </label>
                      <label className="field">
                        Schrift
                        <select
                          value={it.font}
                          onChange={(e) => patch({ font: e.target.value })}
                        >
                          {fonts.map((f) => (
                            <option key={f}>{f}</option>
                          ))}
                        </select>
                      </label>
                      <NumberField
                        label="Schriftgröße"
                        value={it.size!}
                        min={1}
                        max={450}
                        set={(size) => patch({ size })}
                      />
                      <NumberField
                        label="Schriftstärke"
                        value={it.weight!}
                        min={100}
                        max={900}
                        step={100}
                        set={(weight) => patch({ weight })}
                      />
                      <label className="field">
                        Textfarbe
                        <input
                          type="color"
                          list="folio-palette"
                          value={it.color}
                          onChange={(e) => patch({ color: e.target.value })}
                        />
                      </label>
                    </>
                  ) : it.kind === "text" ? (
                    <>
                      {textStyle}
                      <label className="field">
                        Textfläche
                        <input
                          type="color"
                          list="folio-palette"
                          value={
                            it.fill === "transparent" ? "#ffffff" : it.fill
                          }
                          onChange={(e) => patch({ fill: e.target.value })}
                        />
                      </label>
                      <button onClick={() => patch({ fill: "transparent" })}>
                        Transparente Textfläche
                      </button>
                    </>
                  ) : it.kind === "camera" ? null : it.kind === "ink" ? (
                    <label className="field">
                      Strichfarbe
                      <input
                        type="color"
                        list="folio-palette"
                        value={it.color}
                        onChange={(e) => patch({ color: e.target.value })}
                      />
                    </label>
                  ) : it.kind === "video" || it.kind === "audio" ? (
                    <>
                      <label className="toggle">
                        Wiederholen
                        <input
                          type="checkbox"
                          checked={!!it.loop}
                          onChange={(e) => patch({ loop: e.target.checked })}
                        />
                      </label>
                      <label className="toggle">
                        Auf allen Folien
                        <input
                          type="checkbox"
                          checked={!!it.global}
                          onChange={(e) => patch({ global: e.target.checked })}
                        />
                      </label>
                      {appControls}
                    </>
                  ) : it.kind === "chart" ? (
                    <button onClick={editChart} disabled={it.locked}>
                      Diagrammdaten bearbeiten
                    </button>
                  ) : it.kind==="valueSquare"||it.kind==="valueLegend"?(
                    <p>{it.valueSquare?.triangle?.assessment?"Pro Gruppe je einen Wert auf den drei Achsen antippen. Punkte zum Ändern ziehen.":it.valueSquare?.triangle?"Im Dreieck einen Schwerpunkt antippen oder verschieben. Die drei Anteile ergeben zusammen 100 %.":it.kind==="valueSquare"?"Achsenbeschriftungen und Gruppenpositionen direkt auf der Folie bearbeiten.":"Legendennamen direkt bearbeiten. Positionen und Farben bleiben mit der Methode verbunden."}</p>
                  ) : it.kind === "app" ? (
                    appControls
                  ) : it.wallClock ? (
                    <div className="field">
                      <span>Ziffernfarbe</span>
                      <Swatches palette={Object.keys(timerColors)} labels={timerColors}
                        value={it.color} set={(color) => patch({color})} />
                    </div>
                  ) : it.kind === "timer" ? (
                    <>
                      <label className="field">
                        Timername
                        <input
                          key={it.id+":"+(it.timerName??"")}
                          ref={labelRef({size:timerCaption(it.timerName||"A",it.w,it.h)?.font,bold:true,color:"#243229",...it.timerStyle},p=>patch({timerStyle:{...it.timerStyle,...p}}))}
                          style={labelStyle(it.timerStyle)}
                          aria-label="Timername"
                          placeholder="z. B. Gruppe 1"
                          maxLength={timerNameLimit}
                          defaultValue={it.timerName??""}
                          onBlur={(e)=>{
                            const name=normalizeTimerName(e.currentTarget.value);
                            e.currentTarget.value=name;
                            if(name!==(it.timerName??""))patch({timerName:name||undefined});
                          }}
                          onKeyDown={(e)=>{
                            if(e.key==="Escape"){
                              e.stopPropagation();
                              e.currentTarget.value=it.timerName??"";
                              e.currentTarget.blur();
                            }else if(e.key==="Enter")e.currentTarget.blur();
                          }}
                        />
                      </label>
                      <NumberField
                        label="Dauer (Sekunden)"
                        value={it.seconds ?? 300}
                        min={1}
                        max={86400}
                        set={(seconds) =>
                          patch({ seconds: Math.round(seconds) })
                        }
                      />
                      <div className="field">
                        <span>Timerfarbe</span>
                        <Swatches
                          palette={Object.keys(timerColors)}
                          labels={timerColors}
                          value={it.color}
                          set={(color) => patch({ color })}
                        />
                      </div>
                      <label className="toggle">
                        Auf allen Folien
                        <input
                          type="checkbox"
                          checked={!!it.global}
                          onChange={(e) => patch({ global: e.target.checked })}
                        />
                      </label>
                      <label className="toggle">
                        Signalton
                        <input
                          type="checkbox"
                          checked={!!it.sound}
                          onChange={(e) => patch({ sound: e.target.checked })}
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      {isLine(it) && (
                        <>
                          <label className="field">
                            Verlauf
                            <select
                              value={connector(it).route}
                              onChange={(e) =>
                                patch({
                                  connection: {
                                    ...connector(it),
                                    route: e.target.value as Connector["route"],
                                  },
                                })
                              }
                            >
                              <option value="straight">Gerade</option>
                              <option value="elbow">Rechtwinklig</option>
                              <option value="curve">Gebogen</option>
                            </select>
                          </label>
                          <label className="field">Wirkung
                            <select value={connector(it).effect??""} onChange={e=>patch({connection:{...connector(it),effect:(e.target.value||undefined) as Connector["effect"]}})}>
                              <option value="">Ohne Zeichen</option><option>+</option><option>−</option>
                            </select>
                          </label>
                          <label className="field">
                            Pfeilspitze
                            <select
                              value={connector(it).head}
                              onChange={(e) =>
                                patch({
                                  connection: {
                                    ...connector(it),
                                    head: e.target.value as Connector["head"],
                                  },
                                })
                              }
                            >
                              <option value="none">Ohne</option>
                              <option value="end">Am Ende</option>
                              <option value="start">Am Anfang</option>
                              <option value="both">Beidseitig</option>
                            </select>
                          </label>
                        </>
                      )}
                      <label className="field">
                        {isLine(it) ? "Linienfarbe" : "Füllfarbe"}
                        <input
                          type="color"
                          list="folio-palette"
                          value={
                            (isLine(it) ? it.stroke : it.fill) || "#000000"
                          }
                          onChange={(e) =>
                            patch(
                              isLine(it)
                                ? { stroke: e.target.value }
                                : { fill: e.target.value },
                            )
                          }
                        />
                      </label>
                      {it.html && textStyle}
                    </>
                  )}
                </fieldset>
              </section>
            )}
          </div>
        )}
        {hidden.length > 0 && (
          <details className="options">
            <summary>Ausgeblendete Elemente</summary>
            {hidden.map((obj) => (
              <button key={obj.id} onClick={() => reveal(obj.id)}>
                Einblenden · {kindNames[obj.kind]}{" "}
                {obj.kind === "text"
                  ? (obj.html ?? "").replace(/<[^>]+>/g, " ").slice(0, 20)
                  : ""}
              </button>
            ))}
          </details>
        )}
      </div>
    </aside>
  );
}
