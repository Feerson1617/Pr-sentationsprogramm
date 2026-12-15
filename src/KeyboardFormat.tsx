import { useEffect, useLayoutEffect, useState, useRef } from "react";
import {
  Bold,
  Italic,
  Underline,
  Minus,
  Plus,
  Check,
  Delete,
} from "lucide-react";
import { fieldFormat, clearPendingSize } from "./keyboard-format";
import { valueColors } from "./value-square";
import type { LabelStyle } from "./label-style";

export function KeyboardFormat({ field }: { field: HTMLElement }) {
  const [style, set] = useState<LabelStyle>();
  const [menu, open] = useState<"size" | "color">();
  const [number, enter] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  function refresh() {
    const next = fieldFormat(field)?.style;
    set((last) =>
      JSON.stringify(next) === JSON.stringify(last) ? last : next,
    );
  }
  useLayoutEffect(() => {
    open(undefined);
    refresh();
    const update = () => queueMicrotask(refresh);
    const clear = () => {
      clearPendingSize(field);
      open(undefined);
    };
    const navigate = (e: KeyboardEvent) => {
      if (/^(Arrow|Home|End|Page|Escape)/.test(e.key)) clear();
    };
    field.addEventListener("keydown", navigate);
    field.addEventListener("folio-format", update);
    field.addEventListener("input", update);
    field.addEventListener("pointerdown", clear);
    field.addEventListener("blur", clear);
    document.addEventListener("selectionchange", update);
    return () => {
      field.removeEventListener("folio-format", update);
      field.removeEventListener("input", update);
      field.removeEventListener("keydown", navigate);
      field.removeEventListener("pointerdown", clear);
      field.removeEventListener("blur", clear);
      document.removeEventListener("selectionchange", update);
    };
  }, [field]);
  function apply(patch: LabelStyle, close = true) {
    if (document.activeElement !== field || !field.isConnected) return;
    fieldFormat(field)?.apply(patch);
    if (close) open(undefined);
    refresh();
  }
  const size = Math.round(style?.size ?? 24);
  const valid = Number(number) >= 6 && Number(number) <= 160;
  function key(k: string) {
    if (k === "Escape") open(undefined);
    else if (k === "Backspace") enter(number.slice(0, -1));
    else if (k === "Enter") {
      if (valid) apply({ size: Number(number) });
    } else if (/^\d$/.test(k)) enter((number + k).slice(-3));
    else return false;
    return true;
  }
  useEffect(() => {
    if (!menu) return;
    function handle(e: KeyboardEvent) {
      if (document.activeElement !== field) return;
      if ((menu === "size" || e.key === "Escape") && key(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else open(undefined);
    }
    window.addEventListener("keydown", handle, true);
    return () => window.removeEventListener("keydown", handle, true);
  });
  if (!style) return null;
  const colors = Array.from(
    new Set([
      ...Array.from(
        document.querySelectorAll<HTMLOptionElement>("#folio-palette option"),
        (o) => o.value,
      ).slice(0, 6),
      ...Object.keys(valueColors),
      "#ffffff",
      "#000000",
    ]),
  );
  return (
    <>
      <button
        type="button"
        aria-label="Schriftgröße"
        aria-expanded={menu === "size"}
        onClick={() => {
          enter("");
          open(menu === "size" ? undefined : "size");
        }}
      >
        {size}
      </button>
      <button
        type="button"
        aria-label="Schriftfarbe"
        aria-expanded={menu === "color"}
        onClick={() => open(menu === "color" ? undefined : "color")}
      >
        <b style={{ borderBottom: "5px solid " + style.color }}>A</b>
      </button>
      {(
        [
          ["bold", "Fett", Bold],
          ["italic", "Kursiv", Italic],
          ["underline", "Unterstrichen", Underline],
        ] as const
      ).map(([prop, name, Icon]) => (
        <button
          type="button"
          key={prop}
          aria-label={name}
          aria-pressed={!!style[prop]}
          onClick={() => apply({ [prop]: !style[prop] })}
        >
          <Icon />
        </button>
      ))}
      {menu === "size" && (
        <section aria-label="Schriftgröße wählen" className="key-choices">
          <div>
            <button
              type="button"
              aria-label="Kleiner"
              disabled={size <= 6}
              onClick={() => {
                enter("");
                apply({ size: Math.max(6, size - 2) }, false);
              }}
            >
              <Minus />
            </button>
            <output aria-label="Eigene Schriftgröße">{number || size}</output>
            <button
              type="button"
              aria-label="Größer"
              disabled={size >= 160}
              onClick={() => {
                enter("");
                apply({ size: Math.min(160, size + 2) }, false);
              }}
            >
              <Plus />
            </button>
            {[12, 16, 20, 24, 28, 32, 40, 48, 60, 72].map((n) => (
              <button
                type="button"
                key={n}
                aria-label={n + " px"}
                aria-pressed={n === size}
                onClick={() => apply({ size: n })}
              >
                {n}
              </button>
            ))}
          </div>
          <div>
            {Array.from("1234567890", (n) => (
              <button
                key={n}
                type="button"
                aria-label={"Größe " + n}
                onClick={() => key(n)}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              aria-label="Ziffer löschen"
              onClick={() => key("Backspace")}
            >
              <Delete />
            </button>
            <button
              type="button"
              aria-label="Größe übernehmen"
              disabled={!valid}
              onClick={() => key("Enter")}
            >
              <Check />
            </button>
          </div>
          <small>Eigene Größe · 6 bis 160 px</small>
        </section>
      )}
      {menu === "color" && (
        <section
          aria-label="Schriftfarbe wählen"
          className="key-choices key-colors"
        >
          {colors.map((c) => (
            <button
              type="button"
              key={c}
              title={valueColors[c] ?? c}
              data-chosen-color={c}
              aria-label={"Textfarbe " + c}
              aria-pressed={style.color === c}
              style={{ background: c }}
              onClick={() => apply({ color: c })}
            />
          ))}
          <button
            type="button"
            aria-label="Eigene Schriftfarbe"
            onClick={() => picker.current?.click()}
          >
            …
          </button>
        </section>
      )}
      <input
        hidden
        ref={picker}
        type="color"
        list="folio-palette"
        value={style.color ?? "#252821"}
        onChange={(e) => apply({ color: e.target.value })}
      />
    </>
  );
}
