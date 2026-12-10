import { connector, isLine, type Connector } from "./connectors";
import { structure, tableLimit } from "./table";
import type { CellSelection } from "./TableElement";
import type { ReactNode } from "react";
import { LayerButtons } from "./LayerButtons";
import {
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
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Group,
  Ungroup,
  Copy,
  Trash2,
  List,
} from "lucide-react";
import { type Item, type Slide, fonts, type Shape } from "./model";
import { IconButton } from "./ui";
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
  table: "Tabelle",
  audio: "Audio",
  video: "Video",
  ink: "Zeichnung",
};
export const kindIcons = {
  text: Type,
  image: ImageIcon,
  shape: Shapes,
  timer: Timer,
  app: Shapes,
  camera: ImageIcon,
  table: Table2,
  audio: Music,
  video: Film,
  ink: Shapes,
};
function Swatches({ value, set }: { value: string; set: (v: string) => void }) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c}
          title={colorNames[colors.indexOf(c)]}
          aria-label={"Farbe " + colorNames[colors.indexOf(c)]}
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
          if (Number.isFinite(n))
            set(Math.min(max ?? 1e6, Math.max(min ?? -1e6, n)));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
export function Inspector({
  s,
  it,
  count,
  selectionBox,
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
  s: Slide;
  it?: Item;
  count: number;
  selectionBox?: import("./geometry").Box;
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
  return (
    <aside className="inspector">
      <div className="inspector-scroll">
        <div className="panel-title">
          <span>Einfügen</span>
          <IconButton title="Eigenschaften ausblenden" onClick={close}>
            <PanelRightClose />
          </IconButton>
        </div>
        {tools}
        {!it ? (
          <section className="background-panel">
            <h3>Hintergrund</h3>
            <Swatches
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
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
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
                  : it.cover
                    ? "Abdeckung"
                    : it.ink?.tool === "marker"
                      ? "Markierung"
                      : kindNames[it.kind]}
              </h3>
              <IconButton
                title={it.locked ? "Entsperren" : "Fixieren"}
                active={it.locked}
                onClick={() => action("lock")}
              >
                {it.locked ? <LockKeyhole /> : <UnlockKeyhole />}
              </IconButton>
            </div>
            {count === 1 && (
              <section className="kind-properties">
                <fieldset disabled={it.locked}>
                  {it.kind === "table" && t ? (
                    <>
                      <p>
                        Zelle {r + 1} · {c + 1}
                      </p>
                      {(["rows", "cols"] as const).map((axis) => {
                        const i = axis === "rows" ? r : c,
                          n = axis === "rows" ? "Zeile" : "Spalte";
                        return (
                          <div key={axis}>
                            <div className="actions">
                              <button
                                disabled={t[axis].length >= tableLimit}
                                onClick={() =>
                                  patch({ table: structure(t, axis, i, 1) })
                                }
                              >
                                {n} +
                              </button>
                              <button
                                disabled={t[axis].length <= 1}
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
                      <label className="field">
                        Zellhintergrund
                        <input
                          type="color"
                          value={t.cells[r][c].fill ?? it.fill}
                          onChange={(e) => {
                            const v = structuredClone(t);
                            v.cells[r][c].fill = e.target.value;
                            patch({ table: v });
                          }}
                        />
                      </label>
                      <label className="field">
                        Zellausrichtung
                        <select
                          value={t.cells[r][c].align ?? it.align}
                          onChange={(e) => {
                            const v = structuredClone(t);
                            v.cells[r][c].align = e.target
                              .value as Item["align"];
                            patch({ table: v });
                          }}
                        >
                          <option value="left">Links</option>
                          <option value="center">Zentriert</option>
                          <option value="right">Rechts</option>
                        </select>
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
                          value={it.color}
                          onChange={(e) => patch({ color: e.target.value })}
                        />
                      </label>
                      <label className="field">
                        Rahmenfarbe
                        <input
                          type="color"
                          value={it.stroke}
                          onChange={(e) => patch({ stroke: e.target.value })}
                        />
                      </label>
                      <NumberField
                        label="Rahmenstärke"
                        value={it.strokeWidth ?? 1}
                        min={0}
                        max={50}
                        step={0.5}
                        set={(strokeWidth) => patch({ strokeWidth })}
                      />
                    </>
                  ) : it.kind === "text" ? (
                    <>
                      <label className="field">
                        Schrift
                        <select
                          value={it.font}
                          onChange={(e) => patch({ font: e.target.value })}
                        >
                          {it.font && !fonts.includes(it.font) && (
                            <option value={it.font}>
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
                        <NumberField
                          label="Zeilenhöhe"
                          value={it.leading ?? 1.15}
                          step={0.05}
                          min={0.6}
                          max={4}
                          set={(leading) => patch({ leading })}
                        />
                      </div>
                      <label className="field">
                        Schriftstärke
                        <select
                          value={it.weight}
                          onChange={(e) => patch({ weight: +e.target.value })}
                        >
                          {[300, 400, 500, 600, 650, 700, 800].map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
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
                              title={"Textausrichtung " + a}
                              onClick={() =>
                                patch({ align: a as Item["align"] })
                              }
                            >
                              <Icon />
                            </IconButton>
                          );
                        })}
                      </div>
                      <label className="field">
                        Textfarbe
                        <input
                          type="color"
                          value={it.color}
                          onChange={(e) => patch({ color: e.target.value })}
                        />
                      </label>
                      <label className="field">
                        Textfläche
                        <input
                          type="color"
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
                  ) : it.kind === "app" ? (
                    appControls
                  ) : it.kind === "timer" ? (
                    <>
                      <NumberField
                        label="Dauer (Sekunden)"
                        value={it.seconds ?? 300}
                        min={1}
                        max={86400}
                        set={(seconds) =>
                          patch({ seconds: Math.round(seconds) })
                        }
                      />
                      <Swatches
                        value={it.color}
                        set={(color) => patch({ color })}
                      />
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
                  ) : it.kind === "image" ? (
                    <>
                      <select
                        aria-label="Bildanpassung"
                        value={it.fit}
                        onChange={(e) =>
                          patch({ fit: e.target.value as Item["fit"] })
                        }
                      >
                        <option value="contain">Einpassen</option>
                        <option value="cover">Rahmen ausfüllen</option>
                        <option value="fill">Frei skalieren</option>
                      </select>
                      {it.fit === "cover" &&
                        ["cropX", "cropY"].map((k, i) => (
                          <label className="field" key={k}>
                            {i ? "Vertikaler" : "Horizontaler"} Ausschnitt
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={it[k as "cropX"] ?? 50}
                              onChange={(e) => patch({ [k]: +e.target.value })}
                            />
                          </label>
                        ))}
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
                      <select
                        aria-label="Form"
                        value={it.shape}
                        onChange={(e) =>
                          patch({ shape: e.target.value as Shape })
                        }
                      >
                        {Object.entries(shapeNames).map(([v, n]) => (
                          <option key={v} value={v}>
                            {n}
                          </option>
                        ))}
                      </select>
                      <label className="field">
                        Füllfarbe
                        <input
                          type="color"
                          value={it.fill}
                          onChange={(e) => patch({ fill: e.target.value })}
                        />
                      </label>
                      <label className="field">
                        Rahmenfarbe
                        <input
                          type="color"
                          value={it.stroke ?? "#000000"}
                          onChange={(e) => patch({ stroke: e.target.value })}
                        />
                      </label>
                      <NumberField
                        label="Linienstärke"
                        value={it.strokeWidth ?? 0}
                        min={0}
                        max={64}
                        set={(strokeWidth) => patch({ strokeWidth })}
                      />
                    </>
                  )}
                </fieldset>
              </section>
            )}
            <details className="options">
              <summary>Einblenden</summary>
              <fieldset disabled={it.locked}>
                <NumberField
                  label="Schritt (0 = sofort)"
                  value={it.reveal ?? 0}
                  min={0}
                  max={999}
                  set={(n) => patch({ reveal: Math.round(n) })}
                />
              </fieldset>
            </details>
            <details className="options geometry">
              <summary>Größe und Position</summary>
              <fieldset disabled={it.locked}>
                <div className="grid2">
                  <NumberField
                    label="X"
                    value={selectionBox?.x ?? it.x}
                    set={(x) => patch({ x })}
                  />
                  <NumberField
                    label="Y"
                    value={selectionBox?.y ?? it.y}
                    set={(y) => patch({ y })}
                  />
                  <NumberField
                    label="Breite"
                    value={selectionBox?.w ?? it.w}
                    set={(w) => patch({ w })}
                    min={it.kind === "timer" ? 104 : 16}
                  />
                  <NumberField
                    label="Höhe"
                    value={selectionBox?.h ?? it.h}
                    set={(h) => patch({ h })}
                    min={it.kind === "timer" ? 104 : 16}
                  />
                  <NumberField
                    label="Drehung (°)"
                    value={it.rotation}
                    set={(rotation) => patch({ rotation })}
                  />
                  <NumberField
                    label="Deckkraft (%)"
                    value={it.opacity * 100}
                    set={(n) => patch({ opacity: n / 100 })}
                    min={0}
                    max={100}
                  />
                </div>
              </fieldset>
            </details>
            <details className="options">
              <summary>Anordnen</summary>
              <LayerButtons locked={it.locked} act={action} />
            </details>
            <details className="options">
              <summary>Weitere Optionen</summary>
              <div className="actions wrap">
                {[
                  [Copy, "Duplizieren", "duplicate"],
                  [Trash2, "Löschen", "delete"],
                  [Group, "Gruppieren", "group"],
                  [Ungroup, "Gruppe auflösen", "ungroup"],
                  [AlignStartVertical, "Links ausrichten", "left"],
                  [AlignCenterVertical, "Horizontal zentrieren", "center"],
                  [AlignEndVertical, "Rechts ausrichten", "right"],
                ].map(([I, t, a]) => {
                  const Icon = I as typeof Bold;
                  return (
                    <IconButton
                      title={String(t)}
                      key={String(a)}
                      disabled={
                        it.locked ||
                        (a === "group" && count < 2) ||
                        (a === "ungroup" && !it.group)
                      }
                      onClick={() => action(String(a))}
                    >
                      <Icon />
                    </IconButton>
                  );
                })}
              </div>
              {count >= 3 && (
                <>
                  <button onClick={() => action("distribute")}>
                    Horizontal verteilen
                  </button>
                  <button onClick={() => action("distributeY")}>
                    Vertikal verteilen
                  </button>
                </>
              )}
              <button
                disabled={it.locked}
                onClick={() => {
                  patch({ hidden: true });
                }}
              >
                Ausblenden
              </button>
            </details>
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
