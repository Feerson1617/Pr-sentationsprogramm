import { PersonalColors } from "./personal-colors";
import { useContext } from "react";
import { Plus, Check } from "lucide-react";
const colors = ["#ffffff", "#f7f2e7", "#d6dcd3", "#597d64", "#30382f"];
const colorNames = ["Weiß", "Elfenbein", "Graugrün", "Salbei", "Anthrazit"];
export function Swatches({
  value,
  set,
  palette = colors,
  labels,
}: {
  palette?: string[];
  labels?: Readonly<Record<string, string>>;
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
          aria-label={
            "Farbe " + (labels?.[c] ?? colorNames[colors.indexOf(c)] ?? c)
          }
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
