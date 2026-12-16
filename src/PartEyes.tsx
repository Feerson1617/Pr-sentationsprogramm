import { Eye, EyeOff } from "lucide-react";
export function PartEyes({
  ids,
  reveal,
  label,
}: {
  ids: string[];
  reveal?: (id: string) => void;
  label: string;
}) {
  if (!ids.length || !reveal) return null;
  return (
    <div
      className="part-eyes"
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {ids.map((id, i) => (
        <button
          type="button"
          key={id}
          title={label + " " + (i + 1) + " aufdecken"}
          onClick={(e) => {
            e.stopPropagation();
            reveal(id);
          }}
        >
          <Eye />
          {ids.length > 1 && i + 1}
        </button>
      ))}
    </div>
  );
}
export function CoverSwitch({
  on,
  change,
  label,
}: {
  on: boolean;
  change: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      title={label + " zu Beginn verdecken"}
      aria-pressed={on}
      onClick={() => change(!on)}
    >
      <EyeOff size={19} />
      {label === "Karte" && "Zu Beginn verdeckt"}
    </button>
  );
}
