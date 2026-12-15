import {
  valueLayout,
  valueGeometry,
  valueControlPositions,
  triangleKeys,
  type ValueSquare,
  type ValuePoint,
  type ValuePosition,
  type MethodKey,
  type MethodStyle,
} from "./value-square";

export function triangleLayout(w: number, h: number) {
  const height = Math.min(h * 0.653, (w * 0.72 * Math.sqrt(3)) / 2),
    side = (2 * height) / Math.sqrt(3),
    x = w / 2,
    y = h * 0.5 - height / 2;
  const corners = [
    { x, y },
    { x: x - side / 2, y: y + height },
    { x: x + side / 2, y: y + height },
  ];
  const center = { x, y: y + (height * 2) / 3 };
  function axis(i: number, value: number) {
    const c = corners[i];
    return { x: x + (c.x - x) * value, y: center.y + (c.y - center.y) * value };
  }
  function project(p: ValuePoint, i: number) {
    const dx = corners[i].x - x,
      dy = corners[i].y - center.y;
    return Math.max(
      0,
      Math.min(
        1,
        ((p.x - x) * dx + (p.y - center.y) * dy) / (dx * dx + dy * dy),
      ),
    );
  }
  function point(p: ValuePoint & { z?: number }) {
    if (p.z !== undefined) {
      const values = [p.x, p.y, p.z],
        i = values.indexOf(Math.max(...values));
      return axis(i, values[i]);
    }
    return { x: x + side * (p.x + p.y / 2 - 0.5), y: y + height * (1 - p.y) };
  }
  function weights(pt: ValuePoint, drag = false): ValuePoint | null {
    const a = 1 - (pt.y - y) / height,
      c = (pt.x - x) / side + 0.5 - a / 2;
    if (a >= -1e-10 && c >= -1e-10 && a + c <= 1 + 1e-10)
      return {
        x: Math.min(1, Math.max(0, c)),
        y: Math.max(0, Math.min(a, 1 - c)),
      };
    if (!drag) return null;
    // Nearest projection onto one of the finite edges.
    const projected = corners
      .map((u, i) => {
        const v = corners[(i + 1) % 3],
          dx = v.x - u.x,
          dy = v.y - u.y;
        const t = Math.max(
          0,
          Math.min(
            1,
            ((pt.x - u.x) * dx + (pt.y - u.y) * dy) / (dx * dx + dy * dy),
          ),
        );
        const q = { x: u.x + t * dx, y: u.y + t * dy };
        return { q, d: Math.hypot(pt.x - q.x, pt.y - q.y) };
      })
      .sort((u, v) => u.d - v.d)[0];
    return weights(projected.q);
  }
  function parallel(i: number, t: number) {
    const apex = corners[i];
    return [1, 2]
      .map((n) => corners[(i + n) % 3])
      .map((b) => ({
        x: b.x + (apex.x - b.x) * t,
        y: b.y + (apex.y - b.y) * t,
      }));
  }
  return {
    height,
    side,
    center,
    axis,
    project,
    corners,
    point,
    weights,
    parallel,
  };
}
export function shares(p: ValuePoint) {
  return [p.y, Math.max(0, 1 - p.x - p.y), p.x];
}
export function percentages(p: ValuePoint) {
  const a = shares(p).map((n) => n * 100),
    out = a.map(Math.floor);
  const order = [0, 1, 2].sort((i, j) => a[j] - out[j] - (a[i] - out[i]));
  const remaining = 100 - out[0] - out[1] - out[2];
  for (let i = 0; i < remaining; i++) out[order[i]]++;
  return out;
}
type Box = { x: number; y: number; w: number; h: number };
export type LabelBox = Box & {
  key: MethodKey;
  value: string;
  title: string;
  font: number;
  color: string;
};
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
export function labelBoxes(
  w: number,
  h: number,
  plan: ValueSquare,
): LabelBox[] {
  const g = valueLayout(w, h),
    f = Math.max(8, Math.min(w, h) * 0.034);
  const boxes: LabelBox[] = [];
  function add(
    key: MethodKey,
    value: string,
    title: string,
    x: number,
    y: number,
    width: number,
    font = f,
    color = "#252821",
  ) {
    const st = plan.styles?.[key],
      size = st?.size ?? font;
    const long =
      value.length > 13 &&
      (key === "x" || key === "y" || key === "left" || key === "right");
    const bh = Math.min(
        h * 0.26,
        Math.max(f * (long ? 3.25 : 1.95), size * 1.35 + 6),
      ),
      bw = Math.min(w, Math.max(width, Math.min(w * 0.42, size * 3)));
    boxes.push({
      key,
      value,
      title,
      x: clamp(x + (st?.dx ?? 0) * w, bw / 2, w - bw / 2),
      y: clamp(y + (st?.dy ?? 0) * h, bh / 2, h - bh / 2),
      w: bw,
      h: bh,
      font,
      color,
    });
  }
  if (plan.triangle) {
    const t = plan.triangle,
      { corners } = triangleLayout(w, h);
    triangleKeys.forEach((key, i) => {
      const j = i % 3,
        scale = i > 2;
      const y = j === 0 ? (scale ? 0.107 : 0.04) : scale ? 0.933 : 0.866;
      add(
        key,
        scale ? t.scales[j] : t.dimensions[j],
        (scale ? "Skala " : "Dimension ") + ["oben", "links", "rechts"][j],
        j === 0 ? w / 2 : clamp(corners[j].x, w * 0.23, w * 0.77),
        h * y,
        j === 0 ? w * 0.6 : w * 0.44,
        scale ? f * 0.8 : f,
        scale ? "#4a5750" : t.colors[j],
      );
    });
  } else {
    const margin = g.left;
    add(
      "left",
      plan.axes.left,
      "Linkes Achsenende",
      margin / 2,
      g.cy,
      margin - 10,
    );
    add(
      "right",
      plan.axes.right,
      "Rechtes Achsenende",
      w - margin / 2,
      g.cy,
      margin - 10,
    );
    add(
      "top",
      plan.axes.top,
      "Oberes Achsenende",
      g.cx,
      g.top - f * 1.44,
      w * 0.45,
    );
    add(
      "bottom",
      plan.axes.bottom,
      "Unteres Achsenende",
      g.cx,
      g.bottom + f * 1.28,
      w * 0.45,
    );
    add(
      "y",
      plan.titles?.y ?? "",
      "Y-Achse",
      w * 0.132,
      h * 0.13,
      w * 0.25,
      f,
      "#265541",
    );
    add(
      "x",
      plan.titles?.x ?? "",
      "X-Achse",
      w * 0.868,
      h * 0.87,
      w * 0.25,
      f,
      "#265541",
    );
  }
  return boxes;
}
export function tagName(p: ValuePosition) {
  return p.mode === "none"
    ? ""
    : p.mode === "name"
      ? p.name
      : p.mode === "both"
        ? p.id + " · " + p.name
        : String(p.id);
}
export function cssText(
  st: MethodStyle | undefined,
  font: string | undefined,
  size: number,
  color: string,
  align: "left" | "center" = "center",
) {
  return {
    fontFamily: st?.font ?? font ?? "DM Sans",
    fontSize: st?.size ?? size,
    fontWeight: (st?.bold ?? align === "center") ? 700 : 400,
    fontStyle: st?.italic ? "italic" : "normal",
    textDecoration: st?.underline ? "underline" : "none",
    textAlign: st?.align ?? align,
    color: st?.color ?? color,
  };
}
export function tagBoxes(
  w: number,
  h: number,
  plan: ValueSquare,
  size: number,
) {
  const result = new Map<number, Box>(),
    g = valueLayout(w, h),
    t = triangleLayout(w, h);
  const square = plan.triangle
    ? null
    : valueControlPositions(w, h, plan.positions, size);
  const corners = plan.positions.map((p) =>
    plan.triangle ? t.point(p) : valueGeometry(w, h, p),
  );
  const occupied: Box[] = [
    ...labelBoxes(w, h, plan),
    ...corners.map((p) => ({ ...p, w: size * 0.85, h: size * 0.85 })),
    ...(plan.triangle
      ? t.corners.map((p) => ({ ...p, w: size, h: size }))
      : []),
  ];
  if (plan.triangle?.assessment) {
    for (let i = 0; i < 3; i++)
      for (let n = 0; n < 12; n++)
        occupied.push({ ...t.axis(i, n / 12), w: size * 0.8, h: size * 0.8 });
  }
  if (!plan.triangle)
    occupied.push(
      { x: g.cx, y: g.cy, w: g.span * 2 + size, h: size },
      { x: g.cx, y: g.cy, w: size, h: g.span * 2 + size },
    );
  function overlap(a: Box, b: Box) {
    return (
      Math.max(0, (a.w + b.w) / 2 + 2 - Math.abs(a.x - b.x)) *
      Math.max(0, (a.h + b.h) / 2 + 2 - Math.abs(a.y - b.y))
    );
  }
  plan.positions.forEach((p, i) => {
    const st = plan.styles?.["tag" + p.id],
      f = st?.size ?? size * 0.3,
      name = tagName(p);
    const wide = p.mode === "name" || p.mode === "both" || !!st?.size;
    const width = wide
      ? Math.max(
          size,
          Math.min(w * 0.35, Array.from(name).length * f * 0.7 + size * 0.53),
        )
      : size;
    const height = wide
      ? Math.max(
          size,
          Math.min(
            h * 0.18,
            Math.ceil(
              (name.length * f * 0.62) / Math.max(1, width - size * 0.4),
            ) *
              f *
              1.15 +
              8,
          ),
        )
      : size;
    const c = corners[i],
      origin = square?.get(p.id) ?? c;
    const box = (x: number, y: number) => ({
      x: clamp(x, width / 2, w - width / 2),
      y: clamp(y, height / 2, h * 0.963 - height / 2),
      w: width,
      h: height,
    });
    let best = box(origin.x, origin.y);
    if (st?.dx !== undefined || st?.dy !== undefined)
      best = box(c.x + (st.dx ?? 0) * w, c.y + (st.dy ?? 0) * h);
    else if (
      !square ||
      wide ||
      occupied.some((q) => overlap(q, best) > size * 2)
    ) {
      let cost = Infinity;
      for (let ring = 1; ring <= 12; ring++)
        for (let n = 0; n < 24; n++) {
          const angle = (n * Math.PI) / 12,
            b = box(
              c.x + Math.cos(angle) * (width / 2 + size * ring * 0.53),
              c.y + Math.sin(angle) * (height / 2 + size * ring * 0.53),
            );
          const d = Math.hypot(c.x - b.x, c.y - b.y);
          if (d >= cost) continue;
          // Prefer keeping the colored evaluation segments visible.
          const segmentCost = square
            ? corners.reduce(
                (sum, p) =>
                  sum +
                  overlap(b, {
                    x: (p.x + g.cx) / 2,
                    y: p.y,
                    w: Math.abs(p.x - g.cx),
                    h: 4,
                  }) +
                  overlap(b, {
                    x: p.x,
                    y: (p.y + g.cy) / 2,
                    w: 4,
                    h: Math.abs(p.y - g.cy),
                  }),
                0,
              )
            : 0;
          const score = occupied.reduce(
            (s, q) => s + overlap(b, q) * 50,
            d + segmentCost * 0.35,
          );
          if (score < cost) {
            best = b;
            cost = score;
          }
        }
    }
    result.set(p.id, best);
    occupied.push(best);
  });
  return result;
}
