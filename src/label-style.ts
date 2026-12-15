/** Optional, per-label styling. Absent properties inherit the object's defaults. */
export type LabelStyle = {
  size?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};
export function validLabelFields(s: LabelStyle) {
  return (
    (s.size === undefined ||
      (typeof s.size === "number" && s.size >= 6 && s.size <= 160)) &&
    (s.color === undefined ||
      (typeof s.color === "string" && /^#[a-f0-9]{6}$/i.test(s.color))) &&
    (s.bold === undefined || typeof s.bold === "boolean") &&
    (s.italic === undefined || typeof s.italic === "boolean") &&
    (s.underline === undefined || typeof s.underline === "boolean")
  );
}
export function validLabelStyle(s: unknown): s is LabelStyle {
  return (
    !!s &&
    typeof s === "object" &&
    !Array.isArray(s) &&
    Object.keys(s).every((key) =>
      ["size", "color", "bold", "italic", "underline"].includes(key),
    ) &&
    validLabelFields(s as LabelStyle)
  );
}
export function labelStyle(s?: LabelStyle) {
  return {
    fontSize: s?.size,
    color: s?.color,
    fontWeight: s?.bold === undefined ? undefined : s.bold ? 700 : 400,
    fontStyle: s?.italic ? "italic" : undefined,
    textDecoration: s?.underline ? "underline" : undefined,
  };
}
