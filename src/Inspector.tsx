import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  LockKeyhole,
  UnlockKeyhole,
  Eye,
  EyeOff,
  PanelRightClose,
  Layers,
  ChevronDown,
  Type,
  Image as ImageIcon,
  Shapes,
  Timer,
  SlidersHorizontal,
  RectangleHorizontal,
  Plus,
  Check,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  Group,
  Ungroup,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  List,
  LayoutGrid,
} from "lucide-react";
import { type Item, type Slide, fonts, type Shape } from "./model";
import { IconButton } from "./ui";
export const colors = [
  "#f7f2e7",
  "#ffffff",
  "#e6c6ab",
  "#ac5336",
  "#737e69",
  "#373e35",
];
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
};
export const kindIcons = {
  text: Type,
  image: ImageIcon,
  shape: Shapes,
  timer: Timer,
};
function Swatches({ value, set }: { value: string; set: (v: string) => void }) {
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c}
          title={c}
          aria-label={"Farbe " + c}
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
            set(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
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
  index,
  ratio,
  updateSlide,
  patch,
  close,
  action,
  select,
  layer,
  snap,
  setSnap,
  format,
}: {
  s: Slide;
  it?: Item;
  count: number;
  index: number;
  ratio: string;
  updateSlide: (p: Partial<Slide>) => void;
  patch: (p: Partial<Item>) => void;
  close: () => void;
  action: (a: string) => void;
  select: (id: string) => void;
  layer: (id: string, key: "locked" | "hidden") => void;
  snap: boolean;
  setSnap: (b: boolean) => void;
  format: (cmd: string) => void;
}) {
  return (
    <aside className="inspector">
      <div className="panel-title">
        <span>
          <SlidersHorizontal />
          Eigenschaften
        </span>
        <IconButton title="Eigenschaften ausblenden" onClick={close}>
          <PanelRightClose />
        </IconButton>
      </div>
      <div className="inspector-scroll">
        {!it ? (
          <>
            <section>
              <div className="section-title">
                <h3>Folie</h3>
                <span>{String(index + 1).padStart(2, "0")}</span>
              </div>
              <label className="field">
                Folienname
                <input
                  key={s.id + s.name}
                  defaultValue={s.name}
                  onBlur={(e) => {
                    if (e.target.value.trim())
                      updateSlide({ name: e.target.value.trim() });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                />
              </label>
              <div className="field">
                Format
                <div className="ratio">
                  <RectangleHorizontal />
                  {ratio}
                </div>
              </div>
            </section>
            <section>
              <h3>Hintergrund</h3>
              <Swatches value={s.bg} set={(bg) => updateSlide({ bg })} />
              <label className="color-code">
                <i style={{ background: s.bg }} />
                {s.bg.toUpperCase()}
                <input
                  aria-label="Hintergrundfarbe"
                  type="color"
                  value={s.bg}
                  onChange={(e) => updateSlide({ bg: e.target.value })}
                />
              </label>
            </section>
            <section>
              <h3>Arbeitsfläche</h3>
              <label className="toggle">
                <span>
                  <LayoutGrid />
                  Ausrichtungshilfen
                </span>
                <input
                  type="checkbox"
                  checked={snap}
                  onChange={(e) => setSnap(e.target.checked)}
                />
              </label>
            </section>
          </>
        ) : (
          <>
            <section>
              <div className="section-title">
                <h3>{count > 1 ? count + " Elemente" : kindNames[it.kind]}</h3>
                <IconButton
                  title={it.locked ? "Entsperren" : "Fixieren"}
                  active={it.locked}
                  onClick={() => action("lock")}
                >
                  {it.locked ? <LockKeyhole /> : <UnlockKeyhole />}
                </IconButton>
              </div>
              <fieldset disabled={it.locked}>
                <div className="grid2">
                  <NumberField
                    label="X"
                    value={it.x}
                    set={(x) => patch({ x })}
                  />
                  <NumberField
                    label="Y"
                    value={it.y}
                    set={(y) => patch({ y })}
                  />
                  <NumberField
                    label="Breite"
                    value={it.w}
                    set={(w) => patch({ w })}
                    min={it.kind === "timer" ? 104 : 16}
                  />
                  <NumberField
                    label="Höhe"
                    value={it.h}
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
            </section>
            <section>
              <fieldset disabled={it.locked}>
                {it.kind === "text" ? (
                  <>
                    <h3>Typografie</h3>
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
                            onClick={() => patch({ align: a as Item["align"] })}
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
                        value={it.fill === "transparent" ? "#ffffff" : it.fill}
                        onChange={(e) => patch({ fill: e.target.value })}
                      />
                    </label>
                    <button onClick={() => patch({ fill: "transparent" })}>
                      Transparente Textfläche
                    </button>
                  </>
                ) : it.kind === "timer" ? (
                  <>
                    <h3>Countdown</h3>
                    <NumberField
                      label="Dauer (Sekunden)"
                      value={it.seconds ?? 300}
                      min={1}
                      max={86400}
                      set={(seconds) => patch({ seconds })}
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
                    <h3>Bildausschnitt</h3>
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
                    <h3>Form</h3>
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
            <section>
              <h3>Anordnen</h3>
              <div className="actions wrap">
                {[
                  [Copy, "Duplizieren", "duplicate"],
                  [Trash2, "Löschen", "delete"],
                  [ArrowUp, "Nach vorn", "front"],
                  [ArrowDown, "Nach hinten", "back"],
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
            </section>
          </>
        )}
        <details key={s.id} className="layers">
          <summary>
            <Layers />
            Ebenen<span>{s.items.length}</span>
            <ChevronDown />
          </summary>
          {[...s.items].reverse().map((v) => {
            const Icon = kindIcons[v.kind];
            return (
              <div key={v.id}>
                <button onClick={() => select(v.id)}>
                  <Icon />
                  {v.kind === "text"
                    ? (v.html ?? "").replace(/<[^>]+>/g, " ").slice(0, 22)
                    : kindNames[v.kind]}
                </button>
                <IconButton
                  title={v.hidden ? "Einblenden" : "Ausblenden"}
                  onClick={() => layer(v.id, "hidden")}
                >
                  {v.hidden ? <EyeOff /> : <Eye />}
                </IconButton>
                <IconButton
                  title={v.locked ? "Ebene entsperren" : "Ebene fixieren"}
                  onClick={() => layer(v.id, "locked")}
                >
                  {v.locked ? <LockKeyhole /> : <UnlockKeyhole />}
                </IconButton>
              </div>
            );
          })}
        </details>
      </div>
    </aside>
  );
}
