import { CoverSwitch } from "./PartEyes";
import { useRef } from "react";
import { Plus, Trash2, ArrowLeft, ArrowRight } from "lucide-react";
import { labelRef } from "./keyboard-format";
import { fonts } from "./fonts";
import { labelStyle } from "./label-style";
import { entry, cardColors, type Card, type KeyEntry } from "./workshop";
import { Swatches } from "./Swatches";
import { valueColors } from "./value-square";

export function Color({
  value,
  change,
  label,
}: {
  value: string;
  change: (v: string) => void;
  label: string;
}) {
  return (
    <label className="method-color" title={label} style={{ background: value }}>
      <input
        type="color"
        list="folio-palette"
        value={value}
        aria-label={label}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
export function Legend({
  entries,
  change,
  min = 0,
  add = "Legendenfarbe",
}: {
  min?: number;
  add?: string;
  entries: KeyEntry[];
  change?: (values: KeyEntry[]) => void;
}) {
  function patch(id: string, patch: Partial<KeyEntry>) {
    change?.(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }
  return (
    <div className="method-key">
      {entries.map((e, i) => (
        <div key={e.id}>
          {change ? (
            <>
              <Color
                label={"Legendenfarbe " + (i + 1)}
                value={e.color}
                change={(color) => patch(e.id, { color })}
              />
              {add === "Bewertung" && (
                <input
                  className="matrix-symbol"
                  aria-label={"Zeichen " + (i + 1)}
                  value={e.symbol}
                  maxLength={8}
                  onChange={(ev) => patch(e.id, { symbol: ev.target.value })}
                />
              )}
              <input
                aria-label={"Legendentext " + (i + 1)}
                maxLength={180}
                value={e.name}
                onChange={(ev) => patch(e.id, { name: ev.target.value })}
              />
              {add === "Kategorie" && (
                <CoverSwitch
                  label={"Kategorie " + (i + 1)}
                  on={!!e.cover}
                  change={(cover) => patch(e.id, { cover })}
                />
              )}
              <button
                title={add + " löschen"}
                disabled={entries.length <= min}
                onClick={() => change(entries.filter((v) => v.id !== e.id))}
              >
                <Trash2 size={17} />
              </button>
            </>
          ) : (
            <>
              <i style={{ background: e.color }} />
              {e.name}
            </>
          )}
        </div>
      ))}
      {change && (
        <button
          onClick={() =>
            change([
              ...entries,
              entry(
                add === "Kategorie"
                  ? "Neue Kategorie"
                  : add === "Bewertung"
                    ? "Bewertung"
                    : "Neue Farbe",
                cardColors[entries.length % cardColors.length],
              ),
            ])
          }
        >
          <Plus size={18} /> {add}
        </button>
      )}
    </div>
  );
}

export function CardTools({
  card,
  count,
  change,
  duplicate,
  remove,
  colors,
}: {
  card: Card;
  count: number;
  change: (patch: Partial<Card>) => void;
  duplicate: () => void;
  remove: () => void;
  colors: string[];
}) {
  const field = useRef<HTMLTextAreaElement | null>(null);
  const style = (s: Card["style"]) =>
    change({
      style: s.size ? { ...s, size: Math.min(58, Math.max(12, s.size)) } : s,
    });
  const setRef = labelRef({ size: 21, ...card.style }, style);
  return (
    <div className="card-tools">
      {count === 1 ? (
        <textarea
          aria-label="Kartentext"
          placeholder="Text eingeben"
          maxLength={10000}
          autoFocus
          rows={3}
          ref={(el) => {
            field.current = el;
            return setRef(el);
          }}
          value={card.text}
          style={{
            ...labelStyle(card.style),
            fontFamily: card.style.font,
            textAlign: card.style.align,
            fontSize: Math.min(26, card.style.size ?? 20),
          }}
          onChange={(e) => change({ text: e.target.value })}
        />
      ) : (
        <strong>{count} Karten ausgewählt</strong>
      )}
      <div className="method-strip">
        <select
          aria-label="Kartenschrift"
          value={card.style.font ?? fonts[0]}
          onChange={(e) => style({ font: e.target.value })}
        >
          {fonts.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button
          title="Schrift verkleinern"
          onClick={() =>
            style({ size: Math.max(12, (card.style.size ?? 21) - 2) })
          }
        >
          −
        </button>
        <button
          title="Schrift vergrößern"
          onClick={() =>
            style({ size: Math.min(58, (card.style.size ?? 21) + 2) })
          }
        >
          +
        </button>
        {(["bold", "italic", "underline"] as const).map((key, i) => (
          <button
            key={key}
            title={["Fett", "Kursiv", "Unterstrichen"][i]}
            aria-pressed={!!card.style[key]}
            onClick={() => style({ [key]: !card.style[key] })}
          >
            {["F", "K", "U"][i]}
          </button>
        ))}
        <Color
          value={card.style.color ?? "#23372f"}
          change={(color) => style({ color })}
          label="Schriftfarbe"
        />
      </div>
      <Swatches
        palette={[...colors, ...cardColors]}
        labels={valueColors}
        value={card.color}
        set={(color) => change({ color })}
      />
      <div className="method-strip">
        <CoverSwitch
          label="Karte"
          on={!!card.cover}
          change={(cover) => change({ cover })}
        />
        <button onClick={duplicate}>Duplizieren</button>
        <button onClick={remove}>Löschen</button>
        <select
          aria-label="Kartenausrichtung"
          value={card.style.align ?? "left"}
          onChange={(e) =>
            style({ align: e.target.value as Card["style"]["align"] })
          }
        >
          <option value="left">Links</option>
          <option value="center">Mittig</option>
          <option value="right">Rechts</option>
        </select>
      </div>
    </div>
  );
}

export function Pages({
  page,
  count,
  change,
  label,
}: {
  page: number;
  count: number;
  change: (page: number) => void;
  label: string;
}) {
  if (count <= 1) return null;
  return (
    <div className="method-pages">
      <button
        title={label + " zurück"}
        disabled={!page}
        onClick={() => change(page - 1)}
      >
        <ArrowLeft size={18} />
      </button>
      <span>
        {page + 1}/{count}
      </span>
      <button
        title={label + " weiter"}
        disabled={page + 1 >= count}
        onClick={() => change(page + 1)}
      >
        <ArrowRight size={18} />
      </button>
    </div>
  );
}

import { templates, template, categories, type Workshop } from "./workshop";
export function SortTools({
  b,
  save,
}: {
  b: Workshop;
  save: (b: Workshop) => void;
}) {
  return (
    <>
      <select
        aria-label="Sortiervorlage"
        value=""
        onChange={(e) =>
          save(template(b, e.target.value as keyof typeof templates))
        }
      >
        <option value="" disabled>
          Vorlage wählen · Karten in Ablage
        </option>
        {Object.keys(templates).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <select
        aria-label="Anordnung"
        value={b.arrangement}
        onChange={(e) =>
          save(
            categories(
              b,
              b.categories,
              e.target.value as Workshop["arrangement"],
            ),
          )
        }
      >
        {b.swot && <option value="swot">SWOT · 2 × 2</option>}
        {b.arrangement === "venn" && (
          <option value="venn">Venn · Überschneidung</option>
        )}
        <option value="columns">Spalten</option>
        <option value="rows">Zeilen</option>
        <option value="grid">Raster</option>
        {b.categories.length === 5 && (
          <option value="placemat">Placemat</option>
        )}
      </select>
      {b.swot && (
        <>
          <label className="method-strip">
            <input
              type="checkbox"
              checked={b.swot.english}
              onChange={(e) =>
                save({ ...b, swot: { ...b.swot!, english: e.target.checked } })
              }
            />
            Englische Begriffe
          </label>
          {b.swot.english &&
            b.swot.terms.map((term, i) => (
              <input
                key={i}
                aria-label={"Zusatz " + (i + 1)}
                value={term}
                maxLength={180}
                onChange={(e) =>
                  save({
                    ...b,
                    swot: {
                      ...b.swot!,
                      terms: b.swot!.terms.map((t, j) =>
                        i === j ? e.target.value : t,
                      ),
                    },
                  })
                }
              />
            ))}
        </>
      )}
      {b.arrangement === "venn" && (
        <label className="method-strip">
          Transparenz
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(100 * (1 - (b.alpha ?? 0.19)))}
            onChange={(e) =>
              save({ ...b, alpha: 1 - e.target.valueAsNumber / 100 })
            }
          />
        </label>
      )}
      <Legend
        entries={b.categories}
        change={(list) => save(categories(b, list))}
        add="Kategorie"
        min={1}
      />
    </>
  );
}
